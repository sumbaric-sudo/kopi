import test from 'node:test';
import assert from 'node:assert/strict';
import { ResearcherAuthService } from './researcherAuth';

test('ResearcherAuthService requires one-time setup when env secret is unset, then locks setup and verifies with scrypt', () => {
  const service = new ResearcherAuthService({ getEnvPassword: () => '' });
  assert.deepEqual(service.getStatus(), { configured: false, source: 'unset' });

  const preSetup = service.verifyPassword('some-test-pass', 'client-1');
  assert.equal(preSetup.ok, false);
  if (!preSetup.ok) {
    assert.equal(preSetup.status, 412);
    assert.equal(preSetup.code, 'SETUP_REQUIRED');
  }

  const shortSetup = service.setupInitialPassword('123');
  assert.equal(shortSetup.ok, false);

  const setupRes = service.setupInitialPassword('test-secret-pass');
  assert.equal(setupRes.ok, true);
  assert.deepEqual(service.getStatus(), { configured: true, source: 'claimed' });
  if (setupRes.ok) {
    assert.equal(service.verifySessionToken(`Bearer ${setupRes.token}`), true);
  }

  // One-time claim must reject subsequent setup attempts
  const secondSetup = service.setupInitialPassword('another-pass');
  assert.equal(secondSetup.ok, false);
  if (!secondSetup.ok) {
    assert.equal(secondSetup.status, 409);
  }

  const wrong = service.verifyPassword('wrong-pass', 'client-1');
  assert.equal(wrong.ok, false);
  if (!wrong.ok) assert.equal(wrong.status, 401);

  const right = service.verifyPassword('test-secret-pass', 'client-1');
  assert.equal(right.ok, true);
  if (right.ok) {
    assert.equal(service.verifySessionToken(right.token), true);
  }
});

test('env password always overrides claimed fallback credential and rejects wrong tokens', () => {
  let envSecret = '';
  const service = new ResearcherAuthService({ getEnvPassword: () => envSecret });
  const claimed = service.setupInitialPassword('claimed-first-pass');
  assert.equal(claimed.ok, true);

  envSecret = 'env-override-pass';
  assert.deepEqual(service.getStatus(), { configured: true, source: 'env' });

  const oldPassResult = service.verifyPassword('claimed-first-pass', 'client-2');
  assert.equal(oldPassResult.ok, false);

  const envPassResult = service.verifyPassword('env-override-pass', 'client-2');
  assert.equal(envPassResult.ok, true);
  if (envPassResult.ok) {
    assert.equal(service.verifySessionToken(`Bearer ${envPassResult.token}`), true);
    assert.equal(service.verifySessionToken(`Bearer ${envPassResult.token}tampered`), false);
  }
});

test('rate limits repeated failed password attempts', () => {
  const service = new ResearcherAuthService({ getEnvPassword: () => 'rate-limit-pass' });
  const now = 1_700_000_000_000;
  for (let i = 0; i < 10; i++) {
    const attempt = service.verifyPassword('bad', 'ip-brute', now + i);
    assert.equal(attempt.ok, false);
    if (!attempt.ok) assert.equal(attempt.status, 401);
  }
  const locked = service.verifyPassword('rate-limit-pass', 'ip-brute', now + 100);
  assert.equal(locked.ok, false);
  if (!locked.ok) assert.equal(locked.status, 429);
});
