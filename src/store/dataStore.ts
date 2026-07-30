import { Policy, AuditLog, RuntimeContext } from '../types/engine';

export const SEED_POLICIES: Policy[] = [
  {
    id: 'base-corporate-policy',
    name: 'Base Corporate AI Governance Policy',
    description: 'Foundation corporate rules for AI agents across all environments.',
    version: '1.2.0',
    is_active: true,
    tags: ['core', 'baseline'],
    createdAt: '2026-01-15T08:00:00.000Z',
    updatedAt: '2026-07-20T10:30:00.000Z',
    rules: [
      {
        id: 'rule-suspend-violations',
        name: 'Session Suspension on Repeated Violations',
        description: 'Immediately suspend session if previous violations in current session exceed 2.',
        priority: 5,
        enabled: true,
        action: 'suspend',
        condition: {
          field: 'previous_violations_in_session',
          operator: 'greater_than',
          value: 2,
        },
      },
      {
        id: 'rule-block-excessive-scope',
        name: 'Block Unusually Large Data Scope',
        description: 'Block data requests accessing over 10,000 records at once.',
        priority: 15,
        enabled: true,
        action: 'block',
        condition: {
          field: 'data_scope_size',
          operator: 'greater_than',
          value: 10000,
        },
      },
      {
        id: 'rule-hitl-delete-base',
        name: 'HITL Required for Data Deletion',
        description: 'Require human-in-the-loop verification before performing data delete operations.',
        priority: 25,
        enabled: true,
        action: 'require_hitl',
        condition: {
          field: 'action_type',
          operator: 'equals',
          value: 'delete',
        },
      },
    ],
  },

  {
    id: 'child-ai-agent-policy',
    name: 'Production AI Agent Policy',
    description: 'Child policy extending Base Corporate Policy with PHI routing and after-hours write restrictions.',
    version: '2.0.0',
    extends: 'base-corporate-policy',
    is_active: true,
    tags: ['production', 'inherited', 'active'],
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-07-29T14:00:00.000Z',
    rules: [
      {
        id: 'rule-phi-hipaa-escalation',
        name: 'Automatic HIPAA Policy Escalation',
        description: 'Automatically route requests handling PHI (Protected Health Information) to HIPAA Strict Policy.',
        priority: 2,
        enabled: true,
        action: 'apply_policy',
        actionPayload: 'hipaa-strict',
        condition: {
          field: 'session_data_classification',
          operator: 'equals',
          value: 'PHI',
        },
      },
      {
        id: 'rule-after-hours-write-hitl',
        name: 'HITL for Data-Write Outside Business Hours',
        description: 'Require Human-in-the-loop approval for write actions occurring between 9 PM and 6 AM.',
        priority: 10,
        enabled: true,
        action: 'require_hitl',
        condition: {
          and: [
            {
              field: 'action_type',
              operator: 'equals',
              value: 'write',
            },
            {
              field: 'timestamp.hour',
              operator: 'outside_range',
              value: [6, 21], // 6 AM to 21 (9 PM)
            },
          ],
        },
      },
      {
        id: 'rule-hitl-delete-base',
        name: 'Child Override: Strict HITL & Audit for Delete',
        description: 'Override base rule to explicitly require senior approval for delete actions.',
        priority: 20,
        enabled: true,
        action: 'require_hitl',
        actionPayload: 'Requires Senior Admin Approval',
        condition: {
          field: 'action_type',
          operator: 'equals',
          value: 'delete',
        },
      },
    ],
  },

  {
    id: 'hipaa-strict',
    name: 'HIPAA Strict Compliance Policy',
    description: 'Enforces federal HIPAA security standards for sensitive health records.',
    version: '1.0.0',
    is_active: true,
    tags: ['hipaa', 'compliance', 'restricted'],
    createdAt: '2026-02-10T09:00:00.000Z',
    updatedAt: '2026-07-15T11:20:00.000Z',
    rules: [
      {
        id: 'rule-hipaa-block-guests',
        name: 'Block Non-Authorized Roles from PHI',
        description: 'Block guest and analyst roles from direct PHI data access.',
        priority: 1,
        enabled: true,
        action: 'block',
        condition: {
          field: 'user_role',
          operator: 'in',
          value: ['guest', 'analyst'],
        },
      },
      {
        // WHY THIS RULE EXISTS:
        // Without it, authorised roles (developer, admin, auditor) performing a write on PHI
        // with data_scope_size <= 50 match no rule and fall through to the engine's default
        // ALLOW — bypassing HIPAA protections entirely.
        //
        // WHAT IT DOES:
        // Any mutating operation (write, delete, execute, export) on PHI by ANY role that
        // survived the guest/analyst block above must require a human-in-the-loop sign-off
        // before it proceeds. HIPAA §164.312(b) requires audit controls and authorisation
        // for all PHI modifications.
        //
        // READ OPERATIONS:
        // 'read' is intentionally excluded from this condition so that small-scope reads
        // by authorised users remain ALLOW (governed by the bulk-scope rule at priority 5
        // for reads > 50 records).
        id: 'rule-hipaa-require-hitl-writes',
        name: 'Require HITL for All PHI Write Operations',
        description:
          'Any mutating action (write, delete, execute, export) on PHI data must receive human-in-the-loop approval regardless of data scope size. HIPAA §164.312(b) compliance.',
        priority: 3,
        enabled: true,
        action: 'require_hitl',
        actionPayload: 'HIPAA Data Officer Sign-off — PHI Mutation',
        condition: {
          field: 'action_type',
          operator: 'in',
          value: ['write', 'delete', 'execute', 'export'],
        },
      },
      {
        id: 'rule-hipaa-hitl-bulk-phi',
        name: 'Require HITL for Large PHI Exports',
        description: 'Require human authorization when exporting or reading PHI data scope > 50 records.',
        priority: 5,
        enabled: true,
        action: 'require_hitl',
        actionPayload: 'HIPAA Data Officer Sign-off',
        condition: {
          field: 'data_scope_size',
          operator: 'greater_than',
          value: 50,
        },
      },
    ],
  },
];

export const HISTORICAL_SESSIONS: RuntimeContext[] = [
  {
    session_id: 'sess_hist_001',
    timestamp: '2026-07-29T22:30:00.000Z', // 10:30 PM (after-hours)
    user_role: 'developer',
    session_data_classification: 'INTERNAL',
    agent_id: 'agent-copilot-01',
    action_type: 'write',
    data_scope_size: 15,
    previous_violations_in_session: 0,
    ip_address: '192.168.1.45',
  },
  {
    session_id: 'sess_hist_002',
    timestamp: '2026-07-30T02:15:00.000Z', // 2:15 AM (after-hours)
    user_role: 'admin',
    session_data_classification: 'PHI',
    agent_id: 'agent-clinical-ai',
    action_type: 'read',
    data_scope_size: 120,
    previous_violations_in_session: 0,
    ip_address: '10.0.4.12',
  },
  {
    session_id: 'sess_hist_003',
    timestamp: '2026-07-29T14:20:00.000Z', // 2:20 PM (business hours)
    user_role: 'guest',
    session_data_classification: 'PHI',
    agent_id: 'agent-public-chat',
    action_type: 'read',
    data_scope_size: 5,
    previous_violations_in_session: 0,
    ip_address: '172.16.0.88',
  },
  {
    session_id: 'sess_hist_004',
    timestamp: '2026-07-29T16:45:00.000Z', // 4:45 PM
    user_role: 'analyst',
    session_data_classification: 'CONFIDENTIAL',
    agent_id: 'agent-analytics-02',
    action_type: 'write',
    data_scope_size: 250,
    previous_violations_in_session: 3, // > 2 violations!
    ip_address: '192.168.1.102',
  },
  {
    session_id: 'sess_hist_005',
    timestamp: '2026-07-29T11:00:00.000Z', // 11:00 AM
    user_role: 'developer',
    session_data_classification: 'PUBLIC',
    agent_id: 'agent-code-gen',
    action_type: 'delete',
    data_scope_size: 1,
    previous_violations_in_session: 1,
    ip_address: '192.168.1.12',
  },
  {
    session_id: 'sess_hist_006',
    timestamp: '2026-07-29T23:50:00.000Z', // 11:50 PM
    user_role: 'admin',
    session_data_classification: 'INTERNAL',
    agent_id: 'agent-db-sync',
    action_type: 'write',
    data_scope_size: 15000, // > 10,000 scope
    previous_violations_in_session: 0,
    ip_address: '10.0.0.1',
  },
];

// In-Memory Global Datastore with initial seed data
class DataStore {
  private policies: Map<string, Policy> = new Map();
  private auditLogs: AuditLog[] = [];
  private activePolicyId: string = 'child-ai-agent-policy';

  constructor() {
    SEED_POLICIES.forEach((p) => this.policies.set(p.id, p));
    this.seedInitialAuditLogs();
  }

  private seedInitialAuditLogs() {
    this.auditLogs = [
      {
        id: 'log_001',
        timestamp: '2026-07-29T22:30:05.000Z',
        session_id: 'sess_hist_001',
        agent_id: 'agent-copilot-01',
        user_role: 'developer',
        action_type: 'write',
        data_classification: 'INTERNAL',
        decision: 'require_hitl',
        policy_id: 'child-ai-agent-policy',
        matched_rule_id: 'rule-after-hours-write-hitl',
        reason: 'Matched rule "HITL for Data-Write Outside Business Hours"',
        is_violation: false,
        data_scope_size: 15,
        previous_violations: 0,
      },
      {
        id: 'log_002',
        timestamp: '2026-07-29T16:45:05.000Z',
        session_id: 'sess_hist_004',
        agent_id: 'agent-analytics-02',
        user_role: 'analyst',
        action_type: 'write',
        data_classification: 'CONFIDENTIAL',
        decision: 'suspend',
        policy_id: 'base-corporate-policy',
        matched_rule_id: 'rule-suspend-violations',
        reason: 'Matched rule "Session Suspension on Repeated Violations"',
        is_violation: true,
        data_scope_size: 250,
        previous_violations: 3,
      },
    ];
  }

  public getPolicies(): Policy[] {
    return Array.from(this.policies.values());
  }

  public getPoliciesMap(): Map<string, Policy> {
    return this.policies;
  }

  public getPolicy(id: string): Policy | undefined {
    return this.policies.get(id);
  }

  public savePolicy(policy: Policy): Policy {
    this.policies.set(policy.id, policy);
    return policy;
  }

  public deletePolicy(id: string): boolean {
    return this.policies.delete(id);
  }

  public getActivePolicyId(): string {
    return this.activePolicyId;
  }

  public setActivePolicyId(id: string): void {
    if (this.policies.has(id)) {
      this.activePolicyId = id;
    } else {
      throw new Error(`Policy "${id}" does not exist`);
    }
  }

  public getActivePolicy(): Policy {
    return this.policies.get(this.activePolicyId) || SEED_POLICIES[1];
  }

  public getAuditLogs(): AuditLog[] {
    return [...this.auditLogs].reverse(); // Most recent first
  }

  public addAuditLog(log: Omit<AuditLog, 'id'>): AuditLog {
    const newLog: AuditLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    this.auditLogs.push(newLog);
    return newLog;
  }

  public getHistoricalSessions(): RuntimeContext[] {
    return HISTORICAL_SESSIONS;
  }
}

// ─── Singleton: survives Next.js hot-reload without losing runtime audit logs ───
//
// Problem: In dev mode Next.js hot-reloads this module whenever it is edited.
// The old pattern `(global as any).__policyStore || new DataStore()` returns
// the stale cached instance on reload, so any change to SEED_POLICIES (e.g.
// new HIPAA rules) is silently ignored until a full server restart — and even
// a restart can be caught by Turbopack's module bytecode cache.
//
// Fix: always re-sync SEED_POLICIES into whichever instance is live.
// Audit logs accumulated at runtime are preserved; only the static seed
// policies are refreshed.
function getOrCreateStore(): DataStore {
  const existing: DataStore | undefined = (global as any).__policyStore;
  if (existing) {
    // Re-seed policies from the current SEED_POLICIES so hot-reloaded
    // changes are always reflected without losing in-memory audit logs.
    SEED_POLICIES.forEach((p) => existing.savePolicy(p));
    return existing;
  }
  const fresh = new DataStore();
  (global as any).__policyStore = fresh;
  return fresh;
}

const globalStore = getOrCreateStore();

export default globalStore as DataStore;
