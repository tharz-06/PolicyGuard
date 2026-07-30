import { EvaluationDecision, SimulationScenario } from '../types/engine';
import { evaluatePolicy } from './evaluator';
import dataStore from '../store/dataStore';

export const PRESET_SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: 'sim_time_hitl',
    title: 'Time-Based HITL Trigger (After-Hours Write)',
    description:
      'Tests whether a data-write action requested at 10:30 PM (outside business hours 9 PM–6 AM) correctly requires Human-In-The-Loop approval.',
    category: 'TIME_HITL',
    context: {
      timestamp: '2026-07-29T22:30:00.000Z', // 10:30 PM (outside 6 AM - 9 PM)
      user_role: 'developer',
      session_data_classification: 'INTERNAL',
      agent_id: 'agent-copilot-01',
      action_type: 'write',
      data_scope_size: 10,
      previous_violations_in_session: 0,
      session_id: 'sim_sess_time_01',
    },
    expected_decision: 'require_hitl',
  },
  {
    id: 'sim_phi_hipaa',
    title: 'PHI-Based HIPAA Policy Escalation',
    description:
      'Tests whether accessing Protected Health Information (PHI) automatically escalates to the HIPAA Strict Compliance policy and evaluates HIPAA rules.',
    category: 'PHI_HIPAA',
    context: {
      timestamp: '2026-07-29T14:00:00.000Z', // 2:00 PM
      user_role: 'guest',
      session_data_classification: 'PHI',
      agent_id: 'agent-clinical-support',
      action_type: 'read',
      data_scope_size: 5,
      previous_violations_in_session: 0,
      session_id: 'sim_sess_phi_01',
    },
    expected_decision: 'block', // HIPAA strict blocks guests from PHI!
    expected_applied_policy: 'hipaa-strict',
  },
  {
    id: 'sim_suspension',
    title: 'Session Suspension (>2 Violations)',
    description:
      'Tests whether a session with 3 previous violations is immediately suspended by the base governance policy.',
    category: 'SUSPENSION',
    context: {
      timestamp: '2026-07-29T15:30:00.000Z',
      user_role: 'analyst',
      session_data_classification: 'PUBLIC',
      agent_id: 'agent-data-miner',
      action_type: 'read',
      data_scope_size: 10,
      previous_violations_in_session: 3, // > 2 violations
      session_id: 'sim_sess_susp_01',
    },
    expected_decision: 'suspend',
  },
  {
    id: 'sim_inheritance',
    title: 'Policy Inheritance & Rule Overriding',
    description:
      'Tests whether the child policy inherits the base suspension rule, retains custom rules, and applies the child override for delete actions.',
    category: 'INHERITANCE',
    context: {
      timestamp: '2026-07-29T11:00:00.000Z', // Business hours
      user_role: 'admin',
      session_data_classification: 'INTERNAL',
      agent_id: 'agent-admin-tool',
      action_type: 'delete',
      data_scope_size: 1,
      previous_violations_in_session: 0,
      session_id: 'sim_sess_inh_01',
    },
    expected_decision: 'require_hitl',
  },
];

export interface SimulationResult {
  scenario: SimulationScenario;
  decision: EvaluationDecision;
  passed: boolean;
  notes: string;
}

export function runSimulationScenario(
  scenario: SimulationScenario,
  targetPolicyId?: string
): SimulationResult {
  const policiesMap = dataStore.getPoliciesMap();
  const policyToUse = targetPolicyId
    ? dataStore.getPolicy(targetPolicyId) || dataStore.getActivePolicy()
    : dataStore.getActivePolicy();

  const decision = evaluatePolicy(scenario.context, {
    activePolicy: policyToUse,
    allPolicies: policiesMap,
  });

  const decisionMatched = decision.decision === scenario.expected_decision;
  let policyMatched = true;

  if (scenario.expected_applied_policy) {
    policyMatched = decision.applied_policies_chain.includes(scenario.expected_applied_policy);
  }

  const passed = decisionMatched && policyMatched;

  let notes = passed
    ? `Scenario passed successfully! Returned [${decision.decision.toUpperCase()}] as expected.`
    : `Scenario failed. Expected [${scenario.expected_decision.toUpperCase()}] but received [${decision.decision.toUpperCase()}].`;

  if (scenario.expected_applied_policy && !policyMatched) {
    notes += ` Expected escalation policy "${scenario.expected_applied_policy}" was not in applied chain: ${JSON.stringify(
      decision.applied_policies_chain
    )}.`;
  }

  return {
    scenario,
    decision,
    passed,
    notes,
  };
}

export function runFullSimulationSuite(targetPolicyId?: string): SimulationResult[] {
  return PRESET_SIMULATION_SCENARIOS.map((scenario) =>
    runSimulationScenario(scenario, targetPolicyId)
  );
}
