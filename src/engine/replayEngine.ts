import { Policy, ReplayDiffItem, RuntimeContext, DecisionAction } from '../types/engine';
import { evaluatePolicy } from './evaluator';
import dataStore from '../store/dataStore';

export interface ReplaySummary {
  totalSessions: number;
  changedDecisionsCount: number;
  unchangedDecisionsCount: number;
  changedPercentage: number;
  severityCounts: {
    CRITICAL: number;
    HIGH: number;
    MEDIUM: number;
    LOW: number;
    NONE: number;
  };
  baselinePolicyId: string;
  proposedPolicyId: string;
  items: ReplayDiffItem[];
}

export function replayHistoricalSessions(
  proposedPolicy: Policy,
  baselinePolicyId?: string,
  customSessions?: RuntimeContext[]
): ReplaySummary {
  const allPoliciesMap = dataStore.getPoliciesMap();

  // Temporary add proposed policy to map so extends/inheritance resolution works if needed
  const tempMap = new Map<string, Policy>(allPoliciesMap);
  tempMap.set(proposedPolicy.id, proposedPolicy);

  const basePolicy = baselinePolicyId
    ? dataStore.getPolicy(baselinePolicyId) || dataStore.getActivePolicy()
    : dataStore.getActivePolicy();

  const sessionsToReplay = customSessions || dataStore.getHistoricalSessions();

  const items: ReplayDiffItem[] = [];
  const severityCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, NONE: 0 };
  let changedCount = 0;

  for (const session of sessionsToReplay) {
    const oldEval = evaluatePolicy(session, {
      activePolicy: basePolicy,
      allPolicies: tempMap,
    });

    const newEval = evaluatePolicy(session, {
      activePolicy: proposedPolicy,
      allPolicies: tempMap,
    });

    const decisionChanged = oldEval.decision !== newEval.decision;
    const severity = calculateDiffSeverity(oldEval.decision, newEval.decision);

    if (decisionChanged) {
      changedCount++;
    }
    severityCounts[severity]++;

    items.push({
      session_id: session.session_id || `sess_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: session.timestamp,
      agent_id: session.agent_id,
      action_type: session.action_type,
      user_role: session.user_role,
      data_classification: session.session_data_classification,
      context: session,
      old_decision: oldEval.decision,
      new_decision: newEval.decision,
      old_policy_id: basePolicy.id,
      new_policy_id: proposedPolicy.id,
      decision_changed: decisionChanged,
      diff_severity: severity,
      old_reason: oldEval.reason,
      new_reason: newEval.reason,
    });
  }

  const total = sessionsToReplay.length;

  return {
    totalSessions: total,
    changedDecisionsCount: changedCount,
    unchangedDecisionsCount: total - changedCount,
    changedPercentage: total > 0 ? Math.round((changedCount / total) * 10000) / 100 : 0,
    severityCounts,
    baselinePolicyId: basePolicy.id,
    proposedPolicyId: proposedPolicy.id,
    items,
  };
}

function calculateDiffSeverity(
  oldDec: DecisionAction,
  newDec: DecisionAction
): 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  if (oldDec === newDec) return 'NONE';

  // ALLOW -> BLOCK or SUSPEND (Breaking restriction for existing workflows)
  if (oldDec === 'allow' && (newDec === 'block' || newDec === 'suspend')) {
    return 'CRITICAL';
  }

  // BLOCK -> ALLOW (Security loosening)
  if (oldDec === 'block' && newDec === 'allow') {
    return 'HIGH';
  }

  // ALLOW -> REQUIRE_HITL or REQUIRE_HITL -> BLOCK
  if (
    (oldDec === 'allow' && newDec === 'require_hitl') ||
    (oldDec === 'require_hitl' && newDec === 'block')
  ) {
    return 'MEDIUM';
  }

  return 'LOW';
}
