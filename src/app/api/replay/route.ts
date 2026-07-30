import { NextRequest, NextResponse } from 'next/server';
import { replayHistoricalSessions } from '@/engine/replayEngine';
import { parsePolicyDSL } from '@/engine/dslParser';
import dataStore from '@/store/dataStore';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { proposedPolicy, dslContent, baselinePolicyId, customSessions } = body;

    let targetProposedPolicy;

    if (dslContent) {
      targetProposedPolicy = parsePolicyDSL(dslContent);
    } else if (proposedPolicy) {
      targetProposedPolicy = proposedPolicy;
    } else if (body.proposedPolicyId) {
      targetProposedPolicy = dataStore.getPolicy(body.proposedPolicyId);
    } else {
      targetProposedPolicy = dataStore.getActivePolicy();
    }

    if (!targetProposedPolicy) {
      return NextResponse.json(
        { error: 'Proposed policy could not be resolved' },
        { status: 400 }
      );
    }

    const replaySummary = replayHistoricalSessions(
      targetProposedPolicy,
      baselinePolicyId,
      customSessions
    );

    return NextResponse.json(replaySummary);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
