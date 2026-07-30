import { load, dump } from 'js-yaml';
import { Policy, PolicyRule } from '../types/engine';

export function parsePolicyDSL(content: string, format: 'json' | 'yaml' | 'auto' = 'auto'): Policy {
  let parsed: any;
  const trimmed = content.trim();

  if (format === 'json' || (format === 'auto' && (trimmed.startsWith('{') || trimmed.startsWith('[')))) {
    try {
      parsed = JSON.parse(content);
    } catch (e: any) {
      // Fall back to YAML parse
      try {
        parsed = load(content);
      } catch (yErr: any) {
        throw new Error(`Failed to parse Policy DSL: Invalid JSON or YAML (${e.message})`);
      }
    }
  } else {
    try {
      parsed = load(content);
    } catch (e: any) {
      throw new Error(`Failed to parse Policy YAML: ${e.message}`);
    }
  }

  return validateAndSanitizePolicy(parsed);
}

export function serializePolicy(policy: Policy, format: 'json' | 'yaml' = 'yaml'): string {
  if (format === 'json') {
    return JSON.stringify(policy, null, 2);
  }
  return dump(policy, { indent: 2, lineWidth: -1 });
}

export function validateAndSanitizePolicy(data: any): Policy {
  if (!data || typeof data !== 'object') {
    throw new Error('Policy document must be an object');
  }

  if (!data.id || typeof data.id !== 'string') {
    throw new Error('Policy must have a valid string "id"');
  }
  if (!data.name || typeof data.name !== 'string') {
    throw new Error('Policy must have a valid string "name"');
  }
  if (!Array.isArray(data.rules)) {
    throw new Error('Policy must contain a "rules" array');
  }

  const validRules: PolicyRule[] = data.rules.map((rule: any, idx: number) => {
    if (!rule || typeof rule !== 'object') {
      throw new Error(`Rule at index ${idx} is invalid`);
    }
    if (!rule.id) {
      throw new Error(`Rule at index ${idx} missing "id"`);
    }
    if (!rule.condition) {
      throw new Error(`Rule "${rule.id}" missing "condition"`);
    }
    if (!rule.action) {
      throw new Error(`Rule "${rule.id}" missing "action"`);
    }

    const validActions = ['allow', 'block', 'require_hitl', 'suspend', 'apply_policy'];
    if (!validActions.includes(rule.action)) {
      throw new Error(`Rule "${rule.id}" action "${rule.action}" is invalid. Must be one of: ${validActions.join(', ')}`);
    }

    return {
      id: String(rule.id),
      name: rule.name || rule.id,
      description: rule.description,
      condition: rule.condition,
      action: rule.action,
      actionPayload: rule.actionPayload,
      priority: typeof rule.priority === 'number' ? rule.priority : (idx + 1) * 10,
      enabled: rule.enabled !== false,
    };
  });

  return {
    id: data.id,
    name: data.name,
    description: data.description || '',
    version: data.version || '1.0.0',
    extends: data.extends || undefined,
    is_active: data.is_active !== false,
    tags: Array.isArray(data.tags) ? data.tags : [],
    rules: validRules,
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
