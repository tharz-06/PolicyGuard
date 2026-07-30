import { Policy, PolicyRule } from '../types/engine';

export interface InheritedPolicy extends Policy {
  inheritedChain: string[];
  resolvedRules: (PolicyRule & { inheritedFrom?: string; isOverride?: boolean })[];
}

export function resolvePolicyInheritance(
  targetPolicy: Policy,
  allPoliciesMap: Map<string, Policy> | Record<string, Policy>
): InheritedPolicy {
  const getPolicy = (id: string): Policy | undefined => {
    if (allPoliciesMap instanceof Map) {
      return allPoliciesMap.get(id);
    }
    return allPoliciesMap[id];
  };

  const chain: Policy[] = [];
  const visited = new Set<string>();
  let current: Policy | undefined = targetPolicy;

  // Build inheritance chain from child up to root
  while (current) {
    if (visited.has(current.id)) {
      throw new Error(`Circular inheritance detected involving policy "${current.id}"`);
    }
    visited.add(current.id);
    chain.push(current);

    if (current.extends) {
      const parent = getPolicy(current.extends);
      if (!parent) {
        // Parent policy not found, log warning and stop chain
        console.warn(`Parent policy "${current.extends}" for policy "${current.id}" not found.`);
        break;
      }
      current = parent;
    } else {
      current = undefined;
    }
  }

  // Root policy is at the end of the chain, child policy is at index 0.
  // We resolve rules starting from Root down to Child.
  const rootToChildChain = [...chain].reverse();
  const ruleMap = new Map<string, PolicyRule & { inheritedFrom?: string; isOverride?: boolean }>();

  for (const pol of rootToChildChain) {
    for (const rule of pol.rules) {
      const existing = ruleMap.get(rule.id);
      if (existing) {
        // Rule override by child
        ruleMap.set(rule.id, {
          ...rule,
          inheritedFrom: pol.id !== targetPolicy.id ? pol.id : undefined,
          isOverride: true,
        });
      } else {
        // New rule added at this level
        ruleMap.set(rule.id, {
          ...rule,
          inheritedFrom: pol.id !== targetPolicy.id ? pol.id : undefined,
          isOverride: false,
        });
      }
    }
  }

  // Sort rules by priority (ascending)
  const resolvedRules = Array.from(ruleMap.values()).sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));

  return {
    ...targetPolicy,
    inheritedChain: rootToChildChain.map((p) => p.id),
    resolvedRules,
  };
}

export function buildInheritanceTree(policies: Policy[]) {
  const map = new Map<string, Policy>(policies.map((p) => [p.id, p]));
  const nodes: Record<string, { policy: Policy; children: string[] }> = {};

  policies.forEach((p) => {
    nodes[p.id] = { policy: p, children: [] };
  });

  const roots: string[] = [];

  policies.forEach((p) => {
    if (p.extends && nodes[p.extends]) {
      nodes[p.extends].children.push(p.id);
    } else {
      roots.push(p.id);
    }
  });

  return { roots, nodes, map };
}
