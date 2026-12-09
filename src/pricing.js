import { PRICING } from './pricing-data.js';

// AWS bills memory and storage in binary units: 1 GB = 1024 MB.
const MB_PER_GB = 1024;

export const LIMITS = Object.freeze({
  minMemoryMb: 128,
  maxMemoryMb: 10240,
  maxDurationMs: 900000, // 15 minute Lambda timeout
  minEphemeralMb: 512,
  maxEphemeralMb: 10240,
});

/**
 * Validate raw estimator input. Returns a list of human-readable problems;
 * an empty list means the input is usable.
 */
export const ARCHITECTURES = Object.freeze(Object.keys(PRICING.gbSecond));

export function validateInput({
  requestsPerMonth,
  avgDurationMs,
  memoryMb,
  architecture = 'x86_64',
  ephemeralStorageMb = LIMITS.minEphemeralMb,
}) {
  const errors = [];

  if (!Number.isFinite(requestsPerMonth) || requestsPerMonth < 0) {
    errors.push('Requests per month must be zero or more.');
  }
  if (!Number.isFinite(avgDurationMs) || avgDurationMs <= 0) {
    errors.push('Average duration must be greater than 0 ms.');
  } else if (avgDurationMs > LIMITS.maxDurationMs) {
    errors.push('Average duration cannot exceed the 15 minute Lambda timeout.');
  }
  if (
    !Number.isInteger(memoryMb) ||
    memoryMb < LIMITS.minMemoryMb ||
    memoryMb > LIMITS.maxMemoryMb
  ) {
    errors.push(
      `Memory must be a whole number between ${LIMITS.minMemoryMb} and ${LIMITS.maxMemoryMb} MB.`,
    );
  }

  if (
    !Number.isInteger(ephemeralStorageMb) ||
    ephemeralStorageMb < LIMITS.minEphemeralMb ||
    ephemeralStorageMb > LIMITS.maxEphemeralMb
  ) {
    errors.push(
      `Ephemeral storage must be a whole number between ${LIMITS.minEphemeralMb} and ${LIMITS.maxEphemeralMb} MB.`,
    );
  }
  if (!ARCHITECTURES.includes(architecture)) {
    errors.push(`Architecture must be one of: ${ARCHITECTURES.join(', ')}.`);
  }

  return errors;
}

/**
 * Estimate the monthly cost of a single Lambda function.
 *
 * Lambda bills duration rounded up to the nearest millisecond, multiplied by
 * the configured memory, giving a GB-second figure. arm64 (Graviton) functions
 * are billed at a lower GB-second rate than x86_64.
 *
 * Ephemeral storage (/tmp) above the included 512 MB is charged separately per
 * GB-second. The free tier does not apply to it.
 *
 * When `includeFreeTier` is true the monthly free allowance is deducted first.
 * The allowance is account-wide, so this assumes the function being estimated
 * is the only one using it.
 */
export function estimateMonthlyCost(input) {
  const errors = validateInput(input);
  if (errors.length > 0) {
    throw new RangeError(errors.join(' '));
  }

  const {
    requestsPerMonth,
    avgDurationMs,
    memoryMb,
    architecture = 'x86_64',
    ephemeralStorageMb = LIMITS.minEphemeralMb,
    includeFreeTier = false,
  } = input;

  const billedDurationSeconds = Math.ceil(avgDurationMs) / 1000;
  const memoryGb = memoryMb / MB_PER_GB;
  const computeGbSeconds = requestsPerMonth * billedDurationSeconds * memoryGb;

  const extraStorageGb =
    (ephemeralStorageMb - PRICING.ephemeralStorage.includedMb) / MB_PER_GB;
  const storageGbSeconds = requestsPerMonth * billedDurationSeconds * extraStorageGb;

  const free = includeFreeTier ? PRICING.freeTier : { requests: 0, gbSeconds: 0 };
  const billableRequests = Math.max(0, requestsPerMonth - free.requests);
  const billableGbSeconds = Math.max(0, computeGbSeconds - free.gbSeconds);

  const requestCost = (billableRequests / 1_000_000) * PRICING.requestsPerMillion;
  const computeCost = billableGbSeconds * PRICING.gbSecond[architecture];
  const storageCost = storageGbSeconds * PRICING.ephemeralStorage.gbSecond;

  return {
    computeGbSeconds,
    billableRequests,
    billableGbSeconds,
    requestCost,
    computeCost,
    storageGbSeconds,
    storageCost,
    totalCost: requestCost + computeCost + storageCost,
  };
}

/** Format a USD amount for display, keeping sub-cent values visible. */
export function formatUsd(amount) {
  const digits = amount !== 0 && Math.abs(amount) < 0.01 ? 4 : 2;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}
