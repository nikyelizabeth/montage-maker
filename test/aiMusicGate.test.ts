import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateAiMusicLicence, aiMusicFeatureVisible, canStartAiMusicNetwork, AI_MUSIC_PROVIDERS,
  type AiMusicLicenceManifest,
} from '../src/shared/aiMusic';

const good: AiMusicLicenceManifest = {
  id: 'fixture-ok', source: 'local-model', licence: 'Apache-2.0', evidenceUrl: 'https://example.test/terms',
  verifiedOn: '2026-11-20', outputCommercialUse: true, permissive: true, requiresPurchase: false,
};
const T = '2026-11-23';

test('allows a verified permissive commercial-output provider', () => {
  assert.deepEqual(evaluateAiMusicLicence(good, T), { providerId: 'fixture-ok', verdict: 'allow', reason: 'ok' });
});

test('deny by default: no provider / missing evidence', () => {
  assert.equal(evaluateAiMusicLicence(null, T).reason, 'no-provider');
  assert.equal(evaluateAiMusicLicence({ ...good, evidenceUrl: '' }, T).reason, 'missing-evidence');
  assert.equal(evaluateAiMusicLicence({ ...good, verifiedOn: 'yesterday' }, T).reason, 'missing-evidence');
  assert.equal(evaluateAiMusicLicence({ ...good, licence: '' }, T).reason, 'missing-evidence');
});

test('hides expired, copyleft, non-permissive, non-commercial output, paid', () => {
  assert.equal(evaluateAiMusicLicence({ ...good, expiresOn: '2026-11-01' }, T).reason, 'expired');
  assert.equal(evaluateAiMusicLicence({ ...good, licence: 'AGPL-3.0' }, T).reason, 'copyleft');
  assert.equal(evaluateAiMusicLicence({ ...good, licence: 'CC-BY-NC-4.0' }, T).reason, 'copyleft');
  assert.equal(evaluateAiMusicLicence({ ...good, permissive: false }, T).reason, 'not-permissive');
  assert.equal(evaluateAiMusicLicence({ ...good, outputCommercialUse: false }, T).reason, 'output-not-commercial');
  assert.equal(evaluateAiMusicLicence({ ...good, requiresPurchase: true }, T).reason, 'requires-purchase');
});

test('no shipped provider: feature hidden', () => {
  assert.equal(AI_MUSIC_PROVIDERS.length, 0);
  assert.equal(aiMusicFeatureVisible(T), false);
  assert.equal(aiMusicFeatureVisible(T, [good]), true);
  assert.equal(aiMusicFeatureVisible(T, [{ ...good, licence: 'GPL-3.0' }]), false);
});

test('network requires opt-in; protected media requires per-use consent', () => {
  assert.equal(canStartAiMusicNetwork({ optedIn: false, usesProtectedMedia: false, perUseConsent: true }), false);
  assert.equal(canStartAiMusicNetwork({ optedIn: true, usesProtectedMedia: true, perUseConsent: false }), false);
  assert.equal(canStartAiMusicNetwork({ optedIn: true, usesProtectedMedia: true, perUseConsent: true }), true);
  assert.equal(canStartAiMusicNetwork({ optedIn: true, usesProtectedMedia: false, perUseConsent: false }), true);
});
