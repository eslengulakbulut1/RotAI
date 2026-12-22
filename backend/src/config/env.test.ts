import { test } from 'node:test';
import assert from 'node:assert/strict';

test('backend configuration rejects a missing JWT secret without exposing secret values', async () => {
  // Provide a test-only value so importing env.ts does not depend on the local .env.
  process.env.JWT_SECRET = 'test-only-jwt-secret';
  const { requireJwtSecret } = require('./env') as typeof import('./env.js');
  assert.throws(() => requireJwtSecret(undefined), /JWT_SECRET is required/);
  assert.throws(() => requireJwtSecret('   '), /JWT_SECRET is required/);
  assert.equal(requireJwtSecret('test-only-jwt-secret'), 'test-only-jwt-secret');
});
