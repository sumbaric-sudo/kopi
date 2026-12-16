export function sanitizeFirestoreValue(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : undefined;
  }
  if (Array.isArray(val)) {
    return val.map(sanitizeFirestoreValue).filter((v) => v !== undefined);
  }
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      const cleaned = sanitizeFirestoreValue(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return val;
}

export function sanitizeFirestorePayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return (sanitizeFirestoreValue(obj) as Record<string, unknown>) || {};
}
