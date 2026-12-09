import { PRICING } from './pricing-data.js';

export const LIMITS = Object.freeze({
  minMemoryMb: 128,
  maxMemoryMb: 10240,
  maxDurationMs: 900000, // 15 minute Lambda timeout
});

/**
 * Validate raw estimator input. Returns a list of human-readable problems;
 * an empty list means the input is usable.
 */
export function validateInput({ requestsPerMonth, avgDurationMs, memoryMb }) {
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

  return errors;
}

/**
 * Estimate the monthly cost of a single Lambda function.
 *
 * Lambda bills duration rounded up to the nearest millisecond, multiplied by
 * the configured memory, giving a GB-second figure.
 */
export function estimateMonthlyCost(input) {
  const errors = validateInput(input);
  if (errors.length > 0) {
    throw new RangeError(errors.join(' '));
  }

  const { requestsPerMonth, avgDurationMs, memoryMb } = input;

  const billedDurationSeconds = Math.ceil(avgDurationMs) / 1000;
  const memoryGb = memoryMb / 1000;
  const computeGbSeconds = requestsPerMonth * billedDurationSeconds * memoryGb;

  const requestCost = (requestsPerMonth / 1_000_000) * PRICING.requestsPerMillion;
  const computeCost = computeGbSeconds * PRICING.gbSecond;

  return {
    computeGbSeconds,
    requestCost,
    computeCost,
    totalCost: requestCost + computeCost,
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
