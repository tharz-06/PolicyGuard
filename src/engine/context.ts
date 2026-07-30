import { RuntimeContext } from '../types/engine';

export function buildRuntimeContext(input: Partial<RuntimeContext>): RuntimeContext {
  const now = input.timestamp ? new Date(input.timestamp) : new Date();
  const validDate = isNaN(now.getTime()) ? new Date() : now;

  const dateObj = {
    iso: validDate.toISOString(),
    hour: validDate.getHours(), // Use local hour so business hours (9 PM-6 AM) evaluate against local time
    local_hour: validDate.getHours(),
    minute: validDate.getMinutes(),
    day_of_week: validDate.getDay(),
    is_weekend: validDate.getDay() === 0 || validDate.getDay() === 6,
  };

  return {
    timestamp: validDate.toISOString(),
    user_role: input.user_role || 'guest',
    session_data_classification: input.session_data_classification || 'PUBLIC',
    agent_id: input.agent_id || 'agent-default',
    action_type: input.action_type || 'read',
    data_scope_size: typeof input.data_scope_size === 'number' ? input.data_scope_size : 1,
    previous_violations_in_session:
      typeof input.previous_violations_in_session === 'number' ? input.previous_violations_in_session : 0,
    session_id: input.session_id || `sess_${Math.random().toString(36).substring(2, 9)}`,
    ip_address: input.ip_address || '127.0.0.1',
    additional_metadata: {
      timestamp: dateObj,
      ...(input.additional_metadata || {}),
    },
  };
}

/**
 * Extracts nested property value from context given a dot-separated path (e.g. "timestamp.hour", "user_role", "previous_violations_in_session")
 */
export function getContextFieldValue(context: RuntimeContext, path: string): any {
  if (!path) return undefined;

  // Virtual property shortcuts using local hours for correct business hours evaluation
  if (path === 'timestamp.hour') {
    const d = new Date(context.timestamp);
    return d.getHours();
  }
  if (path === 'timestamp.local_hour') {
    const d = new Date(context.timestamp);
    return d.getHours();
  }
  if (path === 'timestamp.day_of_week') {
    const d = new Date(context.timestamp);
    return d.getDay();
  }

  const parts = path.split('.');
  let current: any = context;

  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }

  return current;
}
