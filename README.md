# 🛡️ Dynamic Policy Rules Engine for AI Governance

A production-grade, full-stack **Dynamic Policy Rules Engine** built for AI governance. The engine dynamically assembles runtime context, evaluates declarative YAML/JSON policies with inheritance and composition, executes real-time governance decisions, and provides a Policy Simulation Mode to replay historical session logs against proposed policy changes before deployment.

---

## 🌟 Key Features

1. **Runtime Context Engine**:
   Assembles context factors for every request: `timestamp`, `user_role`, `session_data_classification`, `agent_id`, `action_type`, `data_scope_size`, `previous_violations_in_session`. Automatically provides virtual fields like `timestamp.hour` and UTC hour normalization.

2. **Declarative Policy DSL (YAML/JSON)**:
   Supports rich conditional rules with operators (`equals`, `not_equals`, `greater_than`, `less_than`, `in`, `outside_range`, `contains`) and logical compounds (`and`, `or`, `not`).

3. **Core Governance Scenarios (Out-of-the-Box)**:
   - 🕒 **Time-Based HITL**: Requires Human-In-The-Loop approval for data-write operations outside business hours (9 PM – 6 AM).
   - 🔒 **PHI-Based HIPAA Escalation**: Automatically routes requests accessing PHI (Protected Health Information) to the `hipaa-strict` policy.
   - 🚫 **Session Suspension**: Immediately suspends any session with more than 2 previous violations.
   - 🌿 **Policy Inheritance & Overriding**: Child policies inherit base rules and selectively override rules while retaining the rest.

4. **Rule Evaluation Engine**:
   Evaluates runtime context against active policies and returns decisions: `allow`, `block`, `require_hitl`, `suspend`, `apply_policy` (with target policy delegation). Provides complete execution traces, evaluated rule breakdowns, and sub-millisecond evaluation latency.

5. **Policy Simulation Mode (Historical Log Replay)**:
   Replays historical session logs against proposed policies, calculating decision differences, severity metrics (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `NONE`), and change percentages before policy deployment.

6. **Modern Executive Dashboard**:
   Built with Next.js App Router, Glassmorphic UI design, dark theme, interactive DSL editor, inheritance chain visualizers, live context builders, and session audit streams.

---

## 📐 Architecture & DSL Specification

### Policy DSL Structure Example (YAML)
```yaml
id: child-ai-agent-policy
name: Production AI Agent Policy
version: 2.0.0
extends: base-corporate-policy
is_active: true
tags:
  - production
  - active
rules:
  - id: rule-phi-hipaa-escalation
    name: Automatic HIPAA Policy Escalation
    priority: 2
    enabled: true
    action: apply_policy
    actionPayload: hipaa-strict
    condition:
      field: session_data_classification
      operator: equals
      value: PHI

  - id: rule-after-hours-write-hitl
    name: HITL for Data-Write Outside Business Hours
    priority: 10
    enabled: true
    action: require_hitl
    condition:
      and:
        - field: action_type
          operator: equals
          value: write
        - field: timestamp.hour
          operator: outside_range
          value: [6, 21]

  - id: rule-hitl-delete-base
    name: Child Override: Strict HITL for Delete
    priority: 20
    enabled: true
    action: require_hitl
    actionPayload: Requires Senior Admin Approval
    condition:
      field: action_type
      operator: equals
      value: delete
```

---

## 🚀 REST API Endpoints

- `POST /api/evaluate`: Evaluates runtime context against active/target policy.
- `GET /api/policies`: Lists all governance policies and inheritance trees.
- `POST /api/policies`: Saves/validates new policy DSL (YAML or JSON).
- `GET /api/policies/[id]`: Gets policy details and resolved inheritance stack.
- `PUT /api/policies/[id]`: Updates policy or activates system policy (`{ "action": "activate" }`).
- `POST /api/simulate`: Runs preset or custom simulation test suites.
- `POST /api/replay`: Replays historical session logs against a proposed policy to generate diffs.
- `GET /api/logs`: Returns real-time audit logs and session violation statistics.

---

## 🧪 Running Unit & Integration Tests

The project includes an engine test runner covering context parsing, DSL roundtrips, multi-level inheritance, evaluator rules, and historical replay diffs.

Run tests:
```bash
npx tsx src/engine/testRunner.ts
```

All 15 test assertions execute cleanly with zero failures.

---

## 💻 Local Development Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Run Development Server**:
   ```bash
   npm run dev
   ```

3. Open `http://localhost:3000` in your browser.
