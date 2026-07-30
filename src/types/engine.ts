export type DataClassification = 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'PHI' | 'PII' | 'RESTRICTED' | string;
export type ActionType = 'read' | 'write' | 'delete' | 'execute' | 'export' | string;
export type UserRole = 'admin' | 'analyst' | 'developer' | 'guest' | 'auditor' | string;

export interface RuntimeContext {
  timestamp: string; // ISO 8601 string
  user_role: UserRole;
  session_data_classification: DataClassification;
  agent_id: string;
  action_type: ActionType;
  data_scope_size: number;
  previous_violations_in_session: number;
  session_id?: string;
  ip_address?: string;
  additional_metadata?: Record<string, any>;
}

export type Operator =
  | 'equals'
  | 'not_equals'
  | 'greater_than'
  | 'greater_than_or_equal'
  | 'less_than'
  | 'less_than_or_equal'
  | 'in'
  | 'not_in'
  | 'contains'
  | 'outside_range'
  | 'inside_range';

export interface SimpleCondition {
  field: string;
  operator: Operator;
  value: any;
}

export interface CompoundCondition {
  and?: Condition[];
  or?: Condition[];
  not?: Condition;
}

export type Condition = SimpleCondition | CompoundCondition;

export type DecisionAction = 'allow' | 'block' | 'require_hitl' | 'suspend' | 'apply_policy';

export interface PolicyRule {
  id: string;
  name: string;
  description?: string;
  condition: Condition;
  action: DecisionAction;
  actionPayload?: string; // Target policy ID for 'apply_policy' or custom message
  priority?: number; // Lower numbers indicate higher priority
  enabled?: boolean;
}

export interface Policy {
  id: string;
  name: string;
  description: string;
  version: string;
  extends?: string; // ID of parent policy
  is_active: boolean;
  tags?: string[];
  rules: PolicyRule[];
  createdAt?: string;
  updatedAt?: string;
}

export interface RuleMatchDetail {
  ruleId: string;
  ruleName: string;
  action: DecisionAction;
  passed: boolean;
  reason: string;
}

export interface EvaluationDecision {
  decision: DecisionAction;
  policy_id: string;
  policy_name: string;
  matched_rule_id?: string;
  matched_rule_name?: string;
  action_payload?: string;
  reason: string;
  applied_policies_chain: string[];
  evaluated_rules_count: number;
  execution_time_ms: number;
  timestamp: string;
  context: RuntimeContext;
  rule_evaluations: RuleMatchDetail[];
}

export interface AuditLog {
  id: string;
  timestamp: string;
  session_id: string;
  agent_id: string;
  user_role: string;
  action_type: string;
  data_classification: string;
  decision: DecisionAction;
  policy_id: string;
  matched_rule_id?: string;
  matched_rule_name?: string;
  reason: string;
  is_violation: boolean;
  data_scope_size: number;
  previous_violations: number;
}

export interface ReplayDiffItem {
  session_id: string;
  timestamp: string;
  agent_id: string;
  action_type: string;
  user_role: string;
  data_classification: string;
  context: RuntimeContext;
  old_decision: DecisionAction;
  new_decision: DecisionAction;
  old_policy_id: string;
  new_policy_id: string;
  decision_changed: boolean;
  diff_severity: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  old_reason?: string;
  new_reason?: string;
}

export interface SimulationScenario {
  id: string;
  title: string;
  description: string;
  category: 'TIME_HITL' | 'PHI_HIPAA' | 'SUSPENSION' | 'INHERITANCE' | 'CUSTOM';
  context: RuntimeContext;
  expected_decision: DecisionAction;
  expected_applied_policy?: string;
}
