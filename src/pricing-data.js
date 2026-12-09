/**
 * Published AWS Lambda on-demand rates for US East (N. Virginia).
 *
 * Source: https://aws.amazon.com/lambda/pricing/
 * Rates are in USD. Update `lastReviewed` whenever these numbers are checked.
 */
export const PRICING = Object.freeze({
  region: 'us-east-1',
  lastReviewed: '2026-12',
  requestsPerMillion: 0.2,
  gbSecond: Object.freeze({
    x86_64: 0.0000166667,
    arm64: 0.0000133334,
  }),
  // Charged per GB-second for ephemeral storage configured above the included amount.
  ephemeralStorage: Object.freeze({
    includedMb: 512,
    gbSecond: 0.0000000309,
  }),
  // Monthly allowance, shared across all functions and both architectures.
  freeTier: Object.freeze({
    requests: 1_000_000,
    gbSeconds: 400_000,
  }),
});
