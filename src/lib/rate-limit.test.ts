import test from 'node:test';
import assert from 'node:assert/strict';
import { allowAttempt } from './rate-limit';

test('rate limiter allows up to the configured limit per key', () => {
  const key = `test-${crypto.randomUUID()}`;
  assert.equal(allowAttempt(key, 2, 60_000), true);
  assert.equal(allowAttempt(key, 2, 60_000), true);
  assert.equal(allowAttempt(key, 2, 60_000), false);
});

test('rate limiter keeps independent keys separate', () => {
  const first = `test-${crypto.randomUUID()}`;
  const second = `test-${crypto.randomUUID()}`;
  assert.equal(allowAttempt(first, 1, 60_000), true);
  assert.equal(allowAttempt(first, 1, 60_000), false);
  assert.equal(allowAttempt(second, 1, 60_000), true);
});
