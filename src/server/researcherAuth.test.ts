import test from 'node:test';
import assert from 'node:assert/strict';
import { ResearcherAuthService } from './researcherAuth';

test('ResearcherAuthService verifies env password and preserves HMAC tokens across serverless cold starts', () => {
  const instanceA = new ResearcherAuthService({
    getEnvPassword: () => 'demo-secret-pass',
  });
  const instanceB = new ResearcherAuthService({
    getEnvPassword: () => 'demo-secret-pass',
  });

  assert.equal(instanceA.getStatus().configured, true);
  assert.equal(instanceA.getStatus().source, 'env');

  const wrong = instanceA.verifyPassword('wrong-pass', '127.0.0.1', 1000);
  assert.equal(wrong.ok, false);
  if (!wrong.ok) assert.equal(wrong.status, 401);

  const verified = instanceA.verifyPassword('demo-secret-pass', '127.0.0.1', 1000);
  assert.equal(verified.ok, true);
  if (verified.ok) {
    assert.ok(verified.token.includes('.'));
    // Simulated cold start on another serverless instance with the same env password
    assert.equal(instanceB.verifySessionToken(`Bearer ${verified.token}`, 2000), true);
    // Tampered token must fail
    assert.equal(instanceB.verifySessionToken(`Bearer ${verified.token}x`, 2000), false);
  }
});

test('ResearcherAuthService returns SETUP_REQUIRED when password is unset and allows initial claim when no env password exists', () => {
  const service = new ResearcherAuthService({
    getEnvPassword: () => '',
  });
  assert.equal(service.getStatus().configured, false);

  const missing = service.verifyPassword('anything', '127.0.0.1', 1000);
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.status, 412);
    assert.equal(missing.code, 'SETUP_REQUIRED');
  }

  const setup = service.setupInitialPassword('local-claim-pass');
  assert.equal(setup.ok, true);
  if (setup.ok) {
    assert.equal(service.verifySessionToken(setup.token), true);
  }
});
