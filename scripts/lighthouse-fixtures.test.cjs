const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./lighthouse-fixtures.cjs');

test('restoration uses a synthetic, expiring session for one clinic', () => {
  const session = fixture('/api/session/restaurar', 'POST');
  assert.equal(session.email, 'audit@example.invalid');
  const claims = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url'));
  assert.equal(claims.sid, 'audit-only');
  assert.equal(claims.clinicaId, session.clinicaId);
  assert.ok(claims.exp > Date.now() / 1000);
});

test('legal documents are accepted at the versions the app currently requires', () => {
  const { readFileSync } = require('node:fs');
  const read = file => readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');
  const terms = read('src/features/legal/legalVersions.ts').match(/TERMS_VERSION = '([^']+)'/)[1];
  const privacy = read('src/shared/privacy/consentStorage.ts').match(/PRIVACY_POLICY_VERSION = '([^']+)'/)[1];
  const legal = fixture('/api/legal-acceptances/current', 'GET');
  assert.equal(legal.requiresAcceptance, false);
  assert.equal(legal.termsOfUse.currentVersion, terms);
  assert.equal(legal.termsOfUse.acceptedVersion, terms);
  assert.equal(legal.privacyNotice.currentVersion, privacy);
  assert.equal(legal.privacyNotice.acceptedVersion, privacy);
  assert.equal(fixture('/api/privacy-preferences/current', 'GET').documentVersion, privacy);
});

test('unknown endpoints and writes are not silently accepted', () => {
  assert.equal(fixture('/api/unknown', 'GET'), undefined);
  assert.equal(fixture('/api/users', 'DELETE'), undefined);
  assert.equal(fixture('/api/pacientes', 'POST'), undefined);
});

test('representative lists have data and match the paginated contract', () => {
  for (const path of ['/api/users/', '/api/pacientes/']) {
    const page = fixture(path, 'GET');
    assert.equal(page.items.length, 10);
    assert.equal(page.totalItems, 10);
    assert.equal(page.page, 1);
  }
  assert.deepEqual(fixture('/api/events/notification-recipients', 'GET').groups, []);
});
