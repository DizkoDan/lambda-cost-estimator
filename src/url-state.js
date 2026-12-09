// Serialise estimator input to and from URL query parameters so an estimate
// can be shared or bookmarked. Pure functions: no DOM or window access.

const NUMERIC_KEYS = ['requestsPerMonth', 'avgDurationMs', 'memoryMb', 'ephemeralStorageMb'];

const PARAM_NAMES = Object.freeze({
  requestsPerMonth: 'requests',
  avgDurationMs: 'duration',
  memoryMb: 'memory',
  ephemeralStorageMb: 'storage',
  architecture: 'arch',
  includeFreeTier: 'free',
});

/** Convert an input object to a query string (without the leading "?"). */
export function toQueryString(input) {
  const params = new URLSearchParams();
  for (const [key, param] of Object.entries(PARAM_NAMES)) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    if (key === 'includeFreeTier') {
      if (value) params.set(param, '1');
      continue;
    }
    params.set(param, String(value));
  }
  return params.toString();
}

/**
 * Read input values from a query string. Only parameters that are present are
 * returned, so callers can merge the result over their defaults. Values are
 * not range-checked here; pass the merged input through validateInput().
 */
export function fromQueryString(search) {
  const params = new URLSearchParams(search);
  const input = {};

  for (const key of NUMERIC_KEYS) {
    const raw = params.get(PARAM_NAMES[key]);
    if (raw !== null && raw.trim() !== '') input[key] = Number(raw);
  }

  const arch = params.get(PARAM_NAMES.architecture);
  if (arch !== null) input.architecture = arch;

  if (params.has(PARAM_NAMES.includeFreeTier)) {
    input.includeFreeTier = params.get(PARAM_NAMES.includeFreeTier) === '1';
  }

  return input;
}
