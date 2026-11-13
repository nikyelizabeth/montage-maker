import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addressLockGlyph,
  blockedPopupsHeading,
  browserKeyAction,
  browserPageReady,
  browserPageVisible,
  captureStillDataUrl,
  deniedPermissionsNote,
  navReloadAction,
  parseDroppedTabId,
  parkHides,
  savePasswordConfirmLabel,
  savePasswordHeading,
  shortPopupUrl,
  shouldTearOffTab,
  tabAlreadyHere,
  tabIsBlank,
  tabTitleBody,
  togglePanelValue
} from '../src/renderer/src/components/browserViewComplexityHelpers'

test('browserKeyAction: Ctrl+H / Ctrl+Shift+N / Ctrl+N; ignores alt/meta', () => {
  assert.equal(browserKeyAction({ ctrlKey: true, altKey: false, metaKey: false, shiftKey: false, key: 'h' }), 'toggle-history')
  assert.equal(browserKeyAction({ ctrlKey: true, altKey: false, metaKey: false, shiftKey: true, key: 'N' }), 'new-private-window')
  assert.equal(browserKeyAction({ ctrlKey: true, altKey: false, metaKey: false, shiftKey: false, key: 'n' }), 'new-window')
  assert.equal(browserKeyAction({ ctrlKey: true, altKey: true, metaKey: false, shiftKey: false, key: 'h' }), null)
  assert.equal(browserKeyAction({ ctrlKey: true, altKey: false, metaKey: true, shiftKey: false, key: 'n' }), null)
  assert.equal(browserKeyAction({ ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, key: 'h' }), null)
})

test('page ready / visible / parkHides / blank tab', () => {
  assert.equal(tabIsBlank({ url: '', error: '' }), true)
  assert.equal(tabIsBlank({ url: 'https://a.test/', error: '' }), false)
  assert.equal(tabIsBlank({ url: '', error: 'fail' }), false)
  assert.equal(browserPageReady({ hasSnap: true, locked: false, tab: { url: 'https://a.test/', error: '' } }), true)
  assert.equal(browserPageReady({ hasSnap: true, locked: true, tab: { url: 'https://a.test/', error: '' } }), false)
  assert.equal(browserPageReady({ hasSnap: true, locked: false, tab: { url: '', error: '' } }), false)
  assert.equal(browserPageReady({ hasSnap: true, locked: false, tab: { url: 'https://a.test/', error: 'x' } }), false)
  assert.equal(parkHides(true, true), true)
  assert.equal(parkHides(true, false), false)
  assert.equal(browserPageVisible(true, true, true), false)
  assert.equal(browserPageVisible(true, false, false), true)
})

test('tab title / address lock / popup / password copy', () => {
  assert.equal(tabTitleBody({ title: 'Hi', url: 'https://a.test/' }, false), 'Hi')
  assert.equal(tabTitleBody({ title: '', url: 'https://example.org/path' }, false), 'example.org')
  assert.equal(tabTitleBody({ title: '', url: '' }, true), 'New Private tab')
  assert.equal(tabTitleBody({ title: '', url: '' }, false), 'New tab')
  assert.equal(addressLockGlyph('https://x.test/'), '🔒')
  assert.equal(addressLockGlyph('http://x.test/'), '○')
  assert.equal(addressLockGlyph(undefined), '○')
  assert.equal(blockedPopupsHeading(1), '1 popup blocked')
  assert.equal(blockedPopupsHeading(2), '2 popups blocked')
  assert.equal(shortPopupUrl('abcdefghij', 5), 'abcde…')
  assert.equal(shortPopupUrl('abc', 5), 'abc')
  assert.equal(
    savePasswordHeading({ update: true, site: 'https://login.test/', username: 'u' }),
    'Update password for login.test/ (u)?'
  )
  assert.equal(savePasswordHeading({ site: 'login.test' }), 'Save password for login.test?')
  assert.equal(savePasswordConfirmLabel(true), 'Update')
  assert.equal(savePasswordConfirmLabel(false), 'Save')
  assert.match(deniedPermissionsNote(['camera', 'mic']), /camera, mic/)
})

test('drop / tear-off / panel toggle / reload / captureStill', () => {
  assert.equal(parseDroppedTabId(''), null)
  assert.equal(parseDroppedTabId('0'), null)
  assert.equal(parseDroppedTabId('12'), 12)
  assert.equal(tabAlreadyHere(12, [1, 12]), true)
  assert.equal(tabAlreadyHere(12, [1, 2]), false)
  assert.equal(shouldTearOffTab('none', 10, 20), true)
  assert.equal(shouldTearOffTab('none', 0, 0), false)
  assert.equal(shouldTearOffTab('move', 10, 20), false)
  assert.equal(togglePanelValue('media', 'media'), null)
  assert.equal(togglePanelValue(null, 'media'), 'media')
  assert.equal(togglePanelValue('history', 'media'), 'media')
  assert.equal(navReloadAction(true), 'stop')
  assert.equal(navReloadAction(false), 'reload')
  assert.equal(captureStillDataUrl({ ok: true, dataUrl: 'data:image/png;base64,xx' }), 'data:image/png;base64,xx')
  assert.equal(captureStillDataUrl({ ok: true, dataUrl: 'https://x' }), null)
  assert.equal(captureStillDataUrl({ ok: false, dataUrl: 'data:image/png;base64,xx' }), null)
})
