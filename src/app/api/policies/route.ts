import { NextRequest, NextResponse } from 'next/server';
import dataStore from '@/store/dataStore';
import { parsePolicyDSL, serializePolicy } from '@/engine/dslParser';
import { buildInheritanceTree } from '@/engine/inheritance';

export async function GET() {
  try {
    const policies = dataStore.getPolicies();
    const activePolicyId = dataStore.getActivePolicyId();
    const tree = buildInheritanceTree(policies);

    return NextResponse.json({
      policies,
      activePolicyId,
      inheritanceTree: tree,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    let policyToSave;

    if (body.dslContent) {
      policyToSave = parsePolicyDSL(body.dslContent, body.format || 'auto');
    } else if (body.policy) {
      policyToSave = body.policy;
    } else {
      return NextResponse.json(
        { error: 'Missing "dslContent" or "policy" object in payload' },
        { status: 400 }
      );
    }

    const saved = dataStore.savePolicy(policyToSave);
    return NextResponse.json({
      message: 'Policy saved successfully',
      policy: saved,
      yaml: serializePolicy(saved, 'yaml'),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
