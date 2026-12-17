import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Structural & Dirty-Dozen Invariant Verification
 * Verifies that firestore.rules enforces all Eight Pillars and blueprint constraints.
 */
test('firestore.rules includes default-deny, email_verified, and strict key gates', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rules.includes('allow read, write: if false;'), 'Global default deny required');
  assert.ok(rules.includes('request.auth.token.email_verified == true'), 'Email verification required');
  assert.ok(rules.includes('isValidId('), 'Path ID hardening required');
  assert.ok(rules.includes('affectedKeys().hasOnly('), 'Update key allowlisting required');
  assert.ok(rules.includes('incoming().createdAt == request.time'), 'Strict server timestamp on create');
  assert.ok(rules.includes('incoming().updatedAt == request.time'), 'Strict server timestamp on update');
  assert.ok(rules.includes("incoming().role == 'farmer_binaan'"), 'Self-promotion prevention required');
  assert.ok(rules.includes("incoming().approvalStatus == 'pending'"), 'Self-approval prevention required');
  assert.ok(rules.includes("'tidak_diketahui'"), 'Unknown coffee species option must be permitted in block rules');
  assert.ok(rules.includes('data.hotspotRows <= 100') && rules.includes('data.hotspotCols <= 100'), 'Hotspot map up to 100x100 must be permitted in rules');
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const paths = Object.keys(blueprint.firestore || {});
  assert.ok(paths.length >= 10);

  for (const colPath of paths) {
    const leaf = colPath.split('/').filter((seg) => !seg.startsWith('{')).pop();
    assert.ok(leaf && rules.includes(`match /${leaf}/`), `Missing match block for ${colPath}`);
  }
});
