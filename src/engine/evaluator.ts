import {
  Condition,
  EvaluationDecision,
  Policy,
  PolicyRule,
  RuntimeContext,
  SimpleCondition,
  RuleMatchDetail,
} from '../types/engine';
import { getContextFieldValue, buildRuntimeContext } from './context';
import { resolvePolicyInheritance } from './inheritance';

export function evaluateCondition(condition: Condition, context: RuntimeContext): boolean {
  if (!condition) return true;

  // Compound condition: AND
  if ('and' in condition && Array.isArray(condition.and)) {
    return condition.and.every((cond) => evaluateCondition(cond, context));
  }

  // Compound condition: OR
  if ('or' in condition && Array.isArray(condition.or)) {
    return condition.or.some((cond) => evaluateCondition(cond, context));
  }

  // Compound condition: NOT
  if ('not' in condition && condition.not) {
    return !evaluateCondition(condition.not, context);
  }

  // Simple condition
  if ('field' in condition && 'operator' in condition) {
    const simple = condition as SimpleCondition;
    const fieldValue = getContextFieldValue(context, simple.field);

    return evaluateOperator(fieldValue, simple.operator, simple.value);
  }

  return false;
}

export function evaluateOperator(fieldValue: any, operator: string, targetValue: any): boolean {
  if (fieldValue === undefined || fieldValue === null) {
    // Handling null/undefined
    if (operator === 'not_equals') return targetValue !== null && targetValue !== undefined;
    return false;
  }

  switch (operator) {
    case 'equals':
      return String(fieldValue).toLowerCase() === String(targetValue).toLowerCase();

    case 'not_equals':
      return String(fieldValue).toLowerCase() !== String(targetValue).toLowerCase();

    case 'greater_than':
      return Number(fieldValue) > Number(targetValue);

    case 'greater_than_or_equal':
      return Number(fieldValue) >= Number(targetValue);

    case 'less_than':
      return Number(fieldValue) < Number(targetValue);

    case 'less_than_or_equal':
      return Number(fieldValue) <= Number(targetValue);

    case 'in':
      if (Array.isArray(targetValue)) {
        return targetValue.map((v) => String(v).toLowerCase()).includes(String(fieldValue).toLowerCase());
      }
      return false;

    case 'not_in':
      if (Array.isArray(targetValue)) {
        return !targetValue.map((v) => String(v).toLowerCase()).includes(String(fieldValue).toLowerCase());
      }
      return true;

    case 'contains':
      return String(fieldValue).toLowerCase().includes(String(targetValue).toLowerCase());

    case 'outside_range': {
      // Expect targetValue to be [min, max], e.g. [6, 21] for business hours (6 AM to 9 PM)
      // Outside range [6, 21] means hour < 6 || hour >= 21 (9 PM to 6 AM)
      if (Array.isArray(targetValue) && targetValue.length === 2) {
        const val = Number(fieldValue);
        const min = Number(targetValue[0]);
        const max = Number(targetValue[1]);
        if (min <= max) {
          return val < min || val >= max;
        } else {
          // Wrapped range e.g. [21, 6]
          return val >= max && val < min;
        }
      }
      return false;
    }

    case 'inside_range': {
      if (Array.isArray(targetValue) && targetValue.length === 2) {
        const val = Number(fieldValue);
        const min = Number(targetValue[0]);
        const max = Number(targetValue[1]);
        return val >= min && val <= max;
      }
      return false;
    }

    default:
      console.warn(`Unsupported operator: ${operator}`);
      return false;
  }
}

export interface EvaluateOptions {
  activePolicy: Policy;
  allPolicies?: Map<string, Policy> | Record<string, Policy>;
  maxDelegationDepth?: number;
}

export function evaluatePolicy(
  rawContext: Partial<RuntimeContext>,
  options: EvaluateOptions
): EvaluationDecision {
  const startTime = performance.now();
  const context = buildRuntimeContext(rawContext);
  const { activePolicy, allPolicies = {}, maxDelegationDepth = 5 } = options;

  const appliedChain: string[] = [activePolicy.id];
  let currentPolicy = activePolicy;
  let currentDepth = 0;
  let finalDecision: EvaluationDecision | null = null;
  const ruleEvaluations: RuleMatchDetail[] = [];
  let totalEvaluatedRules = 0;

  while (currentPolicy && currentDepth < maxDelegationDepth) {
    // Resolve inheritance first if extends is defined
    const inherited = resolvePolicyInheritance(currentPolicy, allPolicies);
    const rulesToEvaluate = inherited.resolvedRules.filter((r) => r.enabled !== false);

    let policyMatchedRule: PolicyRule | null = null;

    for (const rule of rulesToEvaluate) {
      totalEvaluatedRules++;
      const passed = evaluateCondition(rule.condition, context);

      ruleEvaluations.push({
        ruleId: rule.id,
        ruleName: rule.name,
        action: rule.action,
        passed,
        reason: passed
          ? `Rule "${rule.name}" (${rule.id}) condition satisfied in policy "${currentPolicy.name}"`
          : `Rule "${rule.name}" (${rule.id}) condition failed`,
      });

      if (passed) {
        policyMatchedRule = rule;
        break; // First matching rule wins (or based on priority order)
      }
    }

    if (policyMatchedRule) {
      // If action is apply_policy, delegate evaluation to target policy!
      if (policyMatchedRule.action === 'apply_policy' && policyMatchedRule.actionPayload) {
        const targetPolicyId = policyMatchedRule.actionPayload;
        const targetPolicy =
          allPolicies instanceof Map ? allPolicies.get(targetPolicyId) : allPolicies[targetPolicyId];

        if (targetPolicy && !appliedChain.includes(targetPolicyId)) {
          appliedChain.push(targetPolicyId);
          currentPolicy = targetPolicy;
          currentDepth++;
          continue; // Evaluate target policy in next iteration
        } else {
          // Target policy not found or cycle detected, treat as apply_policy escalation match
          finalDecision = {
            decision: 'apply_policy',
            policy_id: currentPolicy.id,
            policy_name: currentPolicy.name,
            matched_rule_id: policyMatchedRule.id,
            matched_rule_name: policyMatchedRule.name,
            action_payload: targetPolicyId,
            reason: `Triggered policy escalation to "${targetPolicyId}" via rule "${policyMatchedRule.name}"`,
            applied_policies_chain: appliedChain,
            evaluated_rules_count: totalEvaluatedRules,
            execution_time_ms: Math.round((performance.now() - startTime) * 100) / 100,
            timestamp: new Date().toISOString(),
            context,
            rule_evaluations: ruleEvaluations,
          };
          break;
        }
      }

      // Standard decision reached (allow, block, require_hitl, suspend)
      finalDecision = {
        decision: policyMatchedRule.action,
        policy_id: currentPolicy.id,
        policy_name: currentPolicy.name,
        matched_rule_id: policyMatchedRule.id,
        matched_rule_name: policyMatchedRule.name,
        action_payload: policyMatchedRule.actionPayload,
        reason: `Matched rule "${policyMatchedRule.name}" (${policyMatchedRule.id}) with action [${policyMatchedRule.action.toUpperCase()}] in policy "${currentPolicy.name}"`,
        applied_policies_chain: appliedChain,
        evaluated_rules_count: totalEvaluatedRules,
        execution_time_ms: Math.round((performance.now() - startTime) * 100) / 100,
        timestamp: new Date().toISOString(),
        context,
        rule_evaluations: ruleEvaluations,
      };
      break;
    } else {
      // No rules matched in this policy, default to ALLOW
      finalDecision = {
        decision: 'allow',
        policy_id: currentPolicy.id,
        policy_name: currentPolicy.name,
        reason: `No matching rules triggered in policy "${currentPolicy.name}". Defaulting to ALLOW.`,
        applied_policies_chain: appliedChain,
        evaluated_rules_count: totalEvaluatedRules,
        execution_time_ms: Math.round((performance.now() - startTime) * 100) / 100,
        timestamp: new Date().toISOString(),
        context,
        rule_evaluations: ruleEvaluations,
      };
      break;
    }
  }

  return (
    finalDecision || {
      decision: 'allow',
      policy_id: activePolicy.id,
      policy_name: activePolicy.name,
      reason: 'Evaluation finished without explicit rule match. Defaulting to ALLOW.',
      applied_policies_chain: appliedChain,
      evaluated_rules_count: totalEvaluatedRules,
      execution_time_ms: Math.round((performance.now() - startTime) * 100) / 100,
      timestamp: new Date().toISOString(),
      context,
      rule_evaluations: ruleEvaluations,
    }
  );
}
