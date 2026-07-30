import { NextRequest, NextResponse } from 'next/server';
import dataStore from '@/store/dataStore';
import { resolvePolicyInheritance } from '@/engine/inheritance';
import { serializePolicy, parsePolicyDSL } from '@/engine/dslParser';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const policy = dataStore.getPolicy(id);

    if (!policy) {
      return NextResponse.json({ error: `Policy "${id}" not found` }, { status: 404 });
    }

    const allPolicies = dataStore.getPoliciesMap();
    const inherited = resolvePolicyInheritance(policy, allPolicies);

    return NextResponse.json({
      policy,
      inherited,
      yaml: serializePolicy(policy, 'yaml'),
      json: serializePolicy(policy, 'json'),
      isActive: dataStore.getActivePolicyId() === id,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    if (body.action === 'activate') {
      dataStore.setActivePolicyId(id);
      return NextResponse.json({
        message: `Policy "${id}" is now set as the active policy`,
        activePolicyId: id,
      });
    }

    let policyToUpdate;
    if (body.dslContent) {
      policyToUpdate = parsePolicyDSL(body.dslContent, body.format || 'auto');
      policyToUpdate.id = id; // Ensure ID matches URL parameter
    } else if (body.policy) {
      policyToUpdate = { ...body.policy, id };
    } else {
      return NextResponse.json(
        { error: 'Missing "dslContent" or "policy" object in payload' },
        { status: 400 }
      );
    }

    const saved = dataStore.savePolicy(policyToUpdate);
    return NextResponse.json({
      message: `Policy "${id}" updated successfully`,
      policy: saved,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (id === dataStore.getActivePolicyId()) {
      return NextResponse.json(
        { error: 'Cannot delete the currently active policy' },
        { status: 400 }
      );
    }

    const deleted = dataStore.deletePolicy(id);
    if (!deleted) {
      return NextResponse.json({ error: `Policy "${id}" not found` }, { status: 404 });
    }

    return NextResponse.json({ message: `Policy "${id}" deleted successfully` });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
