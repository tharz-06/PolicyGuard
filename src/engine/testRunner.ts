import { buildRuntimeContext, getContextFieldValue } from './context';
import { parsePolicyDSL, serializePolicy } from './dslParser';
import { resolvePolicyInheritance, buildInheritanceTree } from './inheritance';
import { evaluatePolicy } from './evaluator';
import { PRESET_SIMULATION_SCENARIOS, runSimulationScenario } from './simulator';
import { replayHistoricalSessions } from './replayEngine';
import { SEED_POLICIES } from '../store/dataStore';
import { Policy } from '../types/engine';

export function runAllEngineTests() {
  console.log('=============== STARTING POLICY ENGINE UNIT TESTS ===============\n');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  const policiesMap = new Map<string, Policy>(SEED_POLICIES.map((p) => [p.id, p]));

  // 1. Context Engine Tests
  console.log('--- 1. Testing Context Engine ---');
  const localDate2230 = new Date(2026, 6, 29, 22, 30);
  const ctx = buildRuntimeContext({
    timestamp: localDate2230.toISOString(),
    user_role: 'developer',
    session_data_classification: 'INTERNAL',
    agent_id: 'agent-007',
    action_type: 'write',
    data_scope_size: 50,
    previous_violations_in_session: 1,
  });

  assert(ctx.user_role === 'developer', 'Context preserves user_role');
  assert(getContextFieldValue(ctx, 'timestamp.hour') === 22, 'Extracts timestamp.hour correctly (22)');
  assert(getContextFieldValue(ctx, 'previous_violations_in_session') === 1, 'Extracts violations count correctly');

  // 2. DSL Parser Tests
  console.log('\n--- 2. Testing DSL Parser & Serializer ---');
  const yamlString = serializePolicy(SEED_POLICIES[0], 'yaml');
  const parsedYaml = parsePolicyDSL(yamlString, 'yaml');
  assert(parsedYaml.id === SEED_POLICIES[0].id, 'YAML serialization and deserialization roundtrip');
  assert(parsedYaml.rules.length === SEED_POLICIES[0].rules.length, 'Rule count preserved in DSL parse');

  // 3. Inheritance Tests
  console.log('\n--- 3. Testing Policy Composition & Inheritance ---');
  const childPolicy = SEED_POLICIES[1]; // child-ai-agent-policy
  const inherited = resolvePolicyInheritance(childPolicy, policiesMap);
  assert(inherited.inheritedChain.length === 2, 'Inheritance chain has 2 policies (root + child)');
  assert(inherited.inheritedChain[0] === 'base-corporate-policy', 'Base policy is root in chain');
  const overriddenRule = inherited.resolvedRules.find((r) => r.id === 'rule-hitl-delete-base');
  assert(overriddenRule?.isOverride === true, 'Child policy correctly overrides base policy rule');

  // 4. Rule Evaluator Mandatory Scenarios
  console.log('\n--- 4. Testing Rule Evaluator Governance Scenarios ---');

  // Scenario 1: Business Hours -> ALLOW
  const evalBusinessHours = evaluatePolicy(
    {
      timestamp: new Date(2026, 6, 29, 14, 0).toISOString(), // 14:00 (2:00 PM) local time
      action_type: 'write',
      user_role: 'developer',
      session_data_classification: 'INTERNAL',
      data_scope_size: 10,
      previous_violations_in_session: 0,
    },
    { activePolicy: SEED_POLICIES[1], allPolicies: policiesMap }
  );
  assert(
    evalBusinessHours.decision === 'allow',
    'Scenario 1: Business Hours -> ALLOW',
    `got ${evalBusinessHours.decision}`
  );

  // Scenario 2: After Hours -> REQUIRE HITL
  const evalAfterHours = evaluatePolicy(
    {
      timestamp: new Date(2026, 6, 29, 22, 30).toISOString(), // 22:30 local time is outside 6 AM - 9 PM
      action_type: 'write',
      user_role: 'developer',
    },
    { activePolicy: SEED_POLICIES[1], allPolicies: policiesMap }
  );
  assert(
    evalAfterHours.decision === 'require_hitl',
    'Scenario 2: After Hours -> REQUIRE HITL',
    `got ${evalAfterHours.decision}`
  );

  // Scenario 3: PHI -> Apply HIPAA policy
  const evalPHI = evaluatePolicy(
    {
      session_data_classification: 'PHI',
      user_role: 'guest',
      action_type: 'read',
    },
    { activePolicy: SEED_POLICIES[1], allPolicies: policiesMap }
  );
  assert(
    evalPHI.applied_policies_chain.includes('hipaa-strict'),
    'Scenario 3: PHI -> Apply HIPAA policy (Chain escalation)'
  );
  assert(
    evalPHI.decision === 'block',
    'Scenario 3: PHI -> Apply HIPAA policy (Blocks unauthorized guest access)',
    `got ${evalPHI.decision}`
  );

  // Scenario 4: Previous Violations > 2 -> SUSPEND
  const evalSuspend = evaluatePolicy(
    {
      previous_violations_in_session: 3,
      action_type: 'read',
      user_role: 'admin',
    },
    { activePolicy: SEED_POLICIES[1], allPolicies: policiesMap }
  );
  assert(
    evalSuspend.decision === 'suspend',
    'Scenario 4: Previous Violations > 2 -> SUSPEND',
    `got ${evalSuspend.decision}`
  );

  // Scenario 5: Delete Override -> REQUIRE HITL
  const evalDeleteOverride = evaluatePolicy(
    {
      action_type: 'delete',
      user_role: 'admin',
      timestamp: new Date(2026, 6, 29, 14, 0).toISOString(),
    },
    { activePolicy: SEED_POLICIES[1], allPolicies: policiesMap }
  );
  assert(
    evalDeleteOverride.decision === 'require_hitl',
    'Scenario 5: Delete Override -> REQUIRE HITL',
    `got ${evalDeleteOverride.decision}`
  );

  // Scenario 6: Large Data Scope -> BLOCK
  const evalLargeScope = evaluatePolicy(
    {
      data_scope_size: 15000, // > 10,000 threshold
      action_type: 'read',
      user_role: 'admin',
    },
    { activePolicy: SEED_POLICIES[1], allPolicies: policiesMap }
  );
  assert(
    evalLargeScope.decision === 'block',
    'Scenario 6: Large Data Scope -> BLOCK (data_scope_size > 10000)',
    `got ${evalLargeScope.decision}`
  );

  // 5. Replay Engine Test
  console.log('\n--- 5. Testing Historical Replay & Policy Diff Engine ---');
  const replay = replayHistoricalSessions(SEED_POLICIES[2], SEED_POLICIES[1].id);
  assert(replay.totalSessions > 0, 'Replayed historical sessions');
  assert(typeof replay.changedPercentage === 'number', 'Calculated decision diff percentage');

  console.log(`\n================ SUMMARY: ${passed} PASSED, ${failed} FAILED ================`);
  return { passed, failed };
}

// Allow direct CLI execution if run with node
if (typeof require !== 'undefined' && require.main === module) {
  runAllEngineTests();
}
