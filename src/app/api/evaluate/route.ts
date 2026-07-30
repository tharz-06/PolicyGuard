import { NextRequest, NextResponse } from 'next/server';
import { evaluatePolicy } from '@/engine/evaluator';
import dataStore from '@/store/dataStore';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { context, policyId, recordLog = true } = body;

    if (!context) {
      return NextResponse.json(
        { error: 'Missing required "context" object in request body' },
        { status: 400 }
      );
    }

    const allPolicies = dataStore.getPoliciesMap();
    const targetPolicy = policyId
      ? dataStore.getPolicy(policyId)
      : dataStore.getActivePolicy();

    if (!targetPolicy) {
      return NextResponse.json(
        { error: `Policy "${policyId || 'active'}" not found` },
        { status: 404 }
      );
    }

    const result = evaluatePolicy(context, {
      activePolicy: targetPolicy,
      allPolicies,
    });

    if (recordLog) {
      dataStore.addAuditLog({
        timestamp: result.timestamp,
        session_id: result.context.session_id || 'sess_api',
        agent_id: result.context.agent_id,
        user_role: result.context.user_role,
        action_type: result.context.action_type,
        data_classification: result.context.session_data_classification,
        decision: result.decision,
        policy_id: result.policy_id,
        matched_rule_id: result.matched_rule_id,
        matched_rule_name: result.matched_rule_name || (result.matched_rule_id ? result.matched_rule_id : 'Default Allow'),
        reason: result.reason,
        is_violation: ['block', 'suspend'].includes(result.decision),
        data_scope_size: result.context.data_scope_size,
        previous_violations: result.context.previous_violations_in_session,
      });
    }

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal Server Error during policy evaluation' },
      { status: 500 }
    );
  }
}
