import { NextResponse } from 'next/server';
import dataStore from '@/store/dataStore';

export async function GET() {
  try {
    const logs = dataStore.getAuditLogs();
    const historicalSessions = dataStore.getHistoricalSessions();

    const stats = {
      totalEvaluations: logs.length,
      violationsCount: logs.filter((l) => l.is_violation).length,
      hitlCount: logs.filter((l) => l.decision === 'require_hitl').length,
      blocksCount: logs.filter((l) => l.decision === 'block').length,
      suspensionsCount: logs.filter((l) => l.decision === 'suspend').length,
      allowsCount: logs.filter((l) => l.decision === 'allow').length,
    };

    return NextResponse.json({
      logs,
      historicalSessions,
      stats,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
