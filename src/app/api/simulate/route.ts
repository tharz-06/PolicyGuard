import { NextRequest, NextResponse } from 'next/server';
import { runFullSimulationSuite, runSimulationScenario, PRESET_SIMULATION_SCENARIOS } from '@/engine/simulator';

export async function GET() {
  return NextResponse.json({
    scenarios: PRESET_SIMULATION_SCENARIOS,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { targetPolicyId, scenarioId, customScenario } = body;

    if (scenarioId) {
      const found = PRESET_SIMULATION_SCENARIOS.find((s) => s.id === scenarioId);
      if (!found) {
        return NextResponse.json(
          { error: `Scenario "${scenarioId}" not found` },
          { status: 404 }
        );
      }
      const result = runSimulationScenario(found, targetPolicyId);
      return NextResponse.json(result);
    }

    if (customScenario) {
      const result = runSimulationScenario(customScenario, targetPolicyId);
      return NextResponse.json(result);
    }

    // Run full preset suite by default
    const results = runFullSimulationSuite(targetPolicyId);
    const passedCount = results.filter((r) => r.passed).length;

    return NextResponse.json({
      summary: {
        total: results.length,
        passed: passedCount,
        failed: results.length - passedCount,
        successRate: Math.round((passedCount / results.length) * 100),
      },
      results,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
