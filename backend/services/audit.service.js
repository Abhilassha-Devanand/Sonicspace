import AuditLog from '../models/AuditLog.js';

const SENSITIVE_KEY_PATTERN = /password|token|secret|hash|authorization|cookie/i;

function sanitizeMetadata(input) {
  if (!input || typeof input !== 'object') return {};
  if (Array.isArray(input)) return input.slice(0, 20);
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = sanitizeMetadata(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Writes an immutable administrative audit entry in MongoDB Atlas.
 * Never throws so logging issues do not crash completed security actions.
 */
export async function recordAuditLog({
  actor,
  actorRole,
  action,
  targetResource,
  targetResourceId = '',
  status = 'success',
  reason = '',
  metadata = {},
}) {
  try {
    await AuditLog.create({
      actor,
      actorRole: actorRole || 'user',
      action,
      targetResource,
      targetResourceId: String(targetResourceId || ''),
      status,
      reason: String(reason || '').slice(0, 1000),
      metadata: sanitizeMetadata(metadata),
    });
  } catch (err) {
    console.error('[AuditLog] Failed to persist entry:', err.message);
  }
}
