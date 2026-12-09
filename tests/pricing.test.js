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
  // 1,000,000 invocations * 0.1 s * 0.128 GB
  close(result.computeGbSeconds, 12_800, 'GB-seconds');
});

test('rounds duration up to the nearest millisecond', () => {
  const rounded = estimateMonthlyCost({ ...base, avgDurationMs: 99.2 });
  const exact = estimateMonthlyCost({ ...base, avgDurationMs: 100 });
  close(rounded.computeGbSeconds, exact.computeGbSeconds, 'rounded GB-seconds');
});

test('total is the sum of request and compute cost', () => {
  const r = estimateMonthlyCost({ ...base, memoryMb: 1024 });
  close(r.totalCost, r.requestCost + r.computeCost, 'total');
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
