import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toQueryString, fromQueryString } from '../src/url-state.js';

const input = {
  requestsPerMonth: 2_500_000,
  avgDurationMs: 250,
  memoryMb: 1024,
  ephemeralStorageMb: 2048,
  architecture: 'arm64',
  includeFreeTier: true,
};

test('round-trips a full input through the query string', () => {
  assert.deepEqual(fromQueryString(toQueryString(input)), input);
});

test('uses short, readable parameter names', () => {
  assert.equal(
    toQueryString(input),
    'requests=2500000&duration=250&memory=1024&storage=2048&arch=arm64&free=1',
  );
});

test('omits the free tier flag when it is off', () => {
  const qs = toQueryString({ ...input, includeFreeTier: false });
  assert.ok(!qs.includes('free='));
});

test('accepts a leading "?"', () => {
  assert.deepEqual(fromQueryString('?memory=256'), { memoryMb: 256 });
});

test('returns only parameters that are present', () => {
  assert.deepEqual(fromQueryString(''), {});
  assert.deepEqual(fromQueryString('arch=x86_64'), { architecture: 'x86_64' });
});

test('ignores empty numeric values', () => {
  assert.deepEqual(fromQueryString('memory=&duration=%20'), {});
});

test('passes invalid numbers through for validation to reject', () => {
  assert.ok(Number.isNaN(fromQueryString('memory=lots').memoryMb));
});

test('treats any value other than "1" as free tier off', () => {
  assert.equal(fromQueryString('free=0').includeFreeTier, false);
  assert.equal(fromQueryString('free=yes').includeFreeTier, false);
});
