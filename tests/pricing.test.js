import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateMonthlyCost, validateInput, formatUsd } from '../src/pricing.js';

const base = { requestsPerMonth: 1_000_000, avgDurationMs: 100, memoryMb: 128 };

const close = (actual, expected, msg) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${msg}: expected ${expected}, got ${actual}`);

test('charges $0.20 per million requests', () => {
  const result = estimateMonthlyCost(base);
  close(result.requestCost, 0.2, 'request cost');
});

test('computes GB-seconds from duration and memory', () => {
  const result = estimateMonthlyCost(base);
  // 1,000,000 invocations * 0.1 s * 0.125 GB (128 MB)
  close(result.computeGbSeconds, 12_500, 'GB-seconds');
});

// Expected values below come from the worked examples on
// https://aws.amazon.com/lambda/pricing/ (us-east-1, x86_64, free tier applied).

test('matches the AWS mobile backend pricing example', () => {
  // 1536 MB, 3M requests, 120 ms: 140,000 billable GB-s ($2.33) + 2M requests ($0.40)
  const r = estimateMonthlyCost({
    requestsPerMonth: 3_000_000,
    avgDurationMs: 120,
    memoryMb: 1536,
    includeFreeTier: true,
  });
  close(r.billableGbSeconds, 140_000, 'billable GB-seconds');
  assert.equal(r.computeCost.toFixed(2), '2.33');
  assert.equal(r.requestCost.toFixed(2), '0.40');
  assert.equal(r.totalCost.toFixed(2), '2.73');
});

test('matches the AWS ephemeral storage pricing example', () => {
  // 4096 MB memory, 2048 MB ephemeral storage, 6M requests, 280 ms:
  // 2,520,000 storage GB-s ($0.08), compute $105.33, requests $1.00, total $106.41
  const r = estimateMonthlyCost({
    requestsPerMonth: 6_000_000,
    avgDurationMs: 280,
    memoryMb: 4096,
    ephemeralStorageMb: 2048,
    includeFreeTier: true,
  });
  close(r.storageGbSeconds, 2_520_000, 'storage GB-seconds');
  assert.equal(r.storageCost.toFixed(2), '0.08');
  assert.equal(r.computeCost.toFixed(2), '105.33');
  assert.equal(r.requestCost.toFixed(2), '1.00');
  assert.equal(r.totalCost.toFixed(2), '106.41');
});

test('treats memory in binary units (1 GB = 1024 MB)', () => {
  const r = estimateMonthlyCost({ ...base, requestsPerMonth: 1, avgDurationMs: 1000, memoryMb: 1024 });
  close(r.computeGbSeconds, 1, 'one invocation of 1024 MB for 1 s');
});

test('rounds duration up to the nearest millisecond', () => {
  const rounded = estimateMonthlyCost({ ...base, avgDurationMs: 99.2 });
  const exact = estimateMonthlyCost({ ...base, avgDurationMs: 100 });
  close(rounded.computeGbSeconds, exact.computeGbSeconds, 'rounded GB-seconds');
});

test('total is the sum of request, compute and storage cost', () => {
  const r = estimateMonthlyCost({ ...base, memoryMb: 1024, ephemeralStorageMb: 4096 });
  close(r.totalCost, r.requestCost + r.computeCost + r.storageCost, 'total');
});

test('default 512 MB ephemeral storage is free', () => {
  const r = estimateMonthlyCost(base);
  assert.equal(r.storageGbSeconds, 0);
  assert.equal(r.storageCost, 0);
});

test('charges ephemeral storage above 512 MB', () => {
  const r = estimateMonthlyCost({ ...base, ephemeralStorageMb: 1536 });
  // 1,000,000 invocations * 0.1 s * 1 GB above the included 512 MB
  close(r.storageGbSeconds, 100_000, 'storage GB-seconds');
  close(r.storageCost, 100_000 * 0.0000000309, 'storage cost');
});

test('free tier does not cover ephemeral storage', () => {
  const r = estimateMonthlyCost({ ...base, ephemeralStorageMb: 10240, includeFreeTier: true });
  assert.equal(r.computeCost, 0);
  assert.ok(r.storageCost > 0);
});

test('rejects ephemeral storage outside 512–10240 MB', () => {
  assert.equal(validateInput({ ...base, ephemeralStorageMb: 256 }).length, 1);
  assert.equal(validateInput({ ...base, ephemeralStorageMb: 10241 }).length, 1);
});

test('arm64 compute is cheaper than x86_64 for the same workload', () => {
  const x86 = estimateMonthlyCost({ ...base, architecture: 'x86_64' });
  const arm = estimateMonthlyCost({ ...base, architecture: 'arm64' });
  close(arm.computeGbSeconds, x86.computeGbSeconds, 'GB-seconds are architecture-independent');
  close(arm.computeCost, arm.computeGbSeconds * 0.0000133334, 'arm64 compute cost');
  assert.ok(arm.computeCost < x86.computeCost);
  close(arm.requestCost, x86.requestCost, 'request cost is architecture-independent');
});

test('defaults to x86_64 when no architecture is given', () => {
  const implicit = estimateMonthlyCost(base);
  const explicit = estimateMonthlyCost({ ...base, architecture: 'x86_64' });
  close(implicit.totalCost, explicit.totalCost, 'total');
});

test('rejects unknown architectures', () => {
  assert.equal(validateInput({ ...base, architecture: 'mips' }).length, 1);
});

test('free tier is off by default', () => {
  const r = estimateMonthlyCost(base);
  assert.equal(r.billableRequests, base.requestsPerMonth);
  close(r.billableGbSeconds, r.computeGbSeconds, 'billable GB-seconds');
});

test('free tier covers a small workload entirely', () => {
  const r = estimateMonthlyCost({ ...base, includeFreeTier: true });
  assert.equal(r.billableRequests, 0);
  assert.equal(r.billableGbSeconds, 0);
  assert.equal(r.totalCost, 0);
});

test('free tier is deducted before charging', () => {
  const input = {
    requestsPerMonth: 3_000_000,
    avgDurationMs: 200,
    memoryMb: 2048,
    includeFreeTier: true,
  };
  const withFree = estimateMonthlyCost(input);
  const withoutFree = estimateMonthlyCost({ ...input, includeFreeTier: false });

  assert.equal(withFree.billableRequests, 2_000_000);
  close(withFree.requestCost, 0.4, 'request cost after free tier');
  close(withFree.billableGbSeconds, withoutFree.computeGbSeconds - 400_000, 'billable GB-s');
  assert.ok(withFree.totalCost < withoutFree.totalCost);
});

test('zero requests costs nothing', () => {
  const r = estimateMonthlyCost({ ...base, requestsPerMonth: 0 });
  assert.equal(r.totalCost, 0);
});

test('rejects memory outside the Lambda range', () => {
  assert.equal(validateInput({ ...base, memoryMb: 64 }).length, 1);
  assert.equal(validateInput({ ...base, memoryMb: 20480 }).length, 1);
  assert.throws(() => estimateMonthlyCost({ ...base, memoryMb: 64 }), RangeError);
});

test('rejects durations longer than the 15 minute timeout', () => {
  assert.equal(validateInput({ ...base, avgDurationMs: 900001 }).length, 1);
});

test('formats small amounts with extra precision', () => {
  assert.equal(formatUsd(12.5), '$12.50');
  assert.equal(formatUsd(0.0021), '$0.0021');
  assert.equal(formatUsd(0), '$0.00');
});
