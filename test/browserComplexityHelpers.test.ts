import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyPrefsPatch,
  bookmarkEditFields,
  isAddHomeMenuId,
  isBookmarkMenuId,
  isHistoryClearRange,
  isHomeMenuId,
  isMediaFetchMenuId,
  isNavChromeAction,
  isSignOutSiteHost,
  mediaFetchMode,
  mediaPickMode,
  pwDismissKey,
  resolveTypedOpen
} from '../src/main/browserComplexityHelpers'
import { defaultPrefs } from '../src/shared/browser'

test('resolveTypedOpen: empty → homepage; typed URL; search', () => {
  const prefs = { ...defaultPrefs(), homepage: 'https://home.example/' }
  assert.deepEqual(resolveTypedOpen('', prefs), { ok: true, url: 'https://home.example/' })
  const url = resolveTypedOpen('https://a.example/x', prefs)
  assert.equal(url.ok, true)
  if (url.ok) assert.equal(url.url, 'https://a.example/x')
  const bad = resolveTypedOpen('javascript:alert(1)', prefs)
  assert.equal(bad.ok, false)
})

test('isHistoryClearRange / isNavChromeAction / mediaPickMode', () => {
  assert.equal(isHistoryClearRange('hour'), true)
  assert.equal(isHistoryClearRange('nope'), false)
  assert.equal(isNavChromeAction('back'), true)
  assert.equal(isNavChromeAction('go'), false)
  assert.equal(mediaPickMode('convert'), 'convert')
  assert.equal(mediaPickMode('download'), 'download')
  assert.equal(mediaPickMode('other'), 'download')
})

test('isSignOutSiteHost / pwDismissKey', () => {
  assert.equal(isSignOutSiteHost('example.com'), true)
  assert.equal(isSignOutSiteHost('Evil Host'), false)
  assert.equal(pwDismissKey('https://a', 'u', 'p'), 'https://a\nu\np')
})

test('applyPrefsPatch: homepage, protect guard, search custom', () => {
  const before = defaultPrefs()
  const blank = applyPrefsPatch(before, { homepageBlank: true }, true)
  assert.equal(blank.ok, true)
  if (blank.ok) assert.equal(blank.prefs.homepage, '')

  const badHome = applyPrefsPatch(before, { homepage: 'javascript:x' }, true)
  assert.equal(badHome.ok, false)

  const protect = applyPrefsPatch(before, { protect: true }, false)
  assert.equal(protect.ok, false)
  if (!protect.ok) assert.match(protect.error, /PIN or password/)

  const okProtect = applyPrefsPatch(before, { protect: true }, true)
  assert.equal(okProtect.ok, true)
})

test('bookmarkEditFields sanitizes lengths and nulls', () => {
  const f = bookmarkEditFields({
    title: 't'.repeat(300),
    url: 'https://x/',
    folder: null,
    showOnBar: true,
    customImageKey: null
  })
  assert.equal(f.title?.length, 200)
  assert.equal(f.url, 'https://x/')
  assert.equal(f.folder, null)
  assert.equal(f.showOnBar, true)
  assert.equal(f.customImageKey, null)
})

test('choose-menu id classifiers and mediaFetchMode', () => {
  assert.equal(isHomeMenuId('link:home'), true)
  assert.equal(isHomeMenuId('back'), false)
  assert.equal(isBookmarkMenuId('page:bm-list'), true)
  assert.equal(isAddHomeMenuId('page:add-home'), true)
  assert.equal(isMediaFetchMenuId('media:library'), true)
  assert.equal(isMediaFetchMenuId('media:project'), true)
  assert.equal(mediaFetchMode('media:convert'), 'convert')
  assert.equal(mediaFetchMode('media:library'), 'library')
  assert.equal(mediaFetchMode('media:project'), 'project')
  assert.equal(mediaFetchMode('media:download'), 'download')
})
