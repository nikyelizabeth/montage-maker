import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SAFE_BROWSING_NOTICE,
  clearSitePermission,
  dangerousDownloadName,
  normalizeSitePermissions,
  originOfUrl,
  rememberedDecision,
  setSitePermission
} from '../src/shared/browserPermissions'
import { checkSitePermission } from '../src/shared/browserPermissionCheck'
import { normalizePrefs } from '../src/shared/browser'

test('originOfUrl normalizes https origins', () => {
  assert.equal(originOfUrl('https://Example.COM/path'), 'https://example.com')
  assert.equal(originOfUrl('file:///x'), null)
})

test('site permissions: deny by default, remember allow/deny, revoke', () => {
  let map = normalizeSitePermissions({})
  assert.equal(rememberedDecision(map, 'https://a.test', 'media'), null)
  map = setSitePermission(map, 'https://a.test', 'media', 'allow')
  assert.equal(rememberedDecision(map, 'https://a.test', 'media'), 'allow')
  map = setSitePermission(map, 'https://a.test', 'geolocation', 'deny')
  map = clearSitePermission(map, 'https://a.test', 'media')
  assert.equal(rememberedDecision(map, 'https://a.test', 'media'), null)
  assert.equal(rememberedDecision(map, 'https://a.test', 'geolocation'), 'deny')
  map = clearSitePermission(map, 'https://a.test')
  assert.deepEqual(map, {})
})

test('dangerous download extensions include exe and scripts', () => {
  assert.equal(dangerousDownloadName('setup.EXE'), true)
  assert.equal(dangerousDownloadName('payload.ps1'), true)
  assert.equal(dangerousDownloadName('clip.mp4'), false)
  assert.ok(SAFE_BROWSING_NOTICE.includes('Safe Browsing'))
})

test('permission check handler: only a remembered allow, never when locked/private/unpromptable/bad origin', () => {
  const map = { 'https://a.test': { media: 'allow', 'not-promptable': 'allow', geolocation: 'deny' } } as const
  const base = { locked: false, priv: false, permission: 'media', requestingOrigin: 'https://a.test/', map }
  assert.equal(checkSitePermission(base), true)
  assert.equal(checkSitePermission({ ...base, locked: true }), false)
  assert.equal(checkSitePermission({ ...base, priv: true }), false)
  assert.equal(checkSitePermission({ ...base, permission: 'not-promptable' }), false)
  assert.equal(checkSitePermission({ ...base, permission: 'geolocation' }), false)
  assert.equal(checkSitePermission({ ...base, requestingOrigin: 'not a url' }), false)
  assert.equal(checkSitePermission({ ...base, requestingOrigin: 'file:///x' }), false)
  assert.equal(checkSitePermission({ ...base, requestingOrigin: 'https://b.test' }), false)
  assert.equal(checkSitePermission({ ...base, map: undefined }), false)
})

test('BrowserPrefs persists sitePermissions and safeBrowsingNotice', () => {
  const p = normalizePrefs({
    sitePermissions: { 'https://x.test': { media: 'allow' } },
    safeBrowsingNotice: true
  })
  assert.equal(p.safeBrowsingNotice, true)
  assert.equal(p.sitePermissions?.['https://x.test']?.media, 'allow')
})
