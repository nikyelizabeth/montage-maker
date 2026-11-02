import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUpdateChecker, type UpdaterLike } from '../src/main/updateCheck'
import { autoCheckDefault, belongsTo, checkDue, cleanPrefs, notesText, prereleaseTag, statusFromError, statusFromResult, updateChannel, type UpdatePrefs } from '../src/shared/updates'

// Spec §31 part 1: channels, version filtering, state mapping, and the checker with a mocked updater.

test('channels: stable follows latest, dev follows preview; auto check default only for stable', () => {
  assert.equal(updateChannel('stable'), 'latest')
  assert.equal(updateChannel('dev'), 'preview')
  assert.equal(autoCheckDefault('stable'), true)
  assert.equal(autoCheckDefault('dev'), false)
})

test('versions belong to one channel only', () => {
  assert.equal(prereleaseTag('1.3.0'), null)
  assert.equal(prereleaseTag('1.3.0-preview.2'), 'preview')
  assert.equal(prereleaseTag('nope'), undefined)
  assert.equal(belongsTo('latest', '1.3.0'), true)
  assert.equal(belongsTo('latest', '1.3.0-preview.1'), false)
  assert.equal(belongsTo('preview', '1.3.0-preview.1'), true)
  assert.equal(belongsTo('preview', '1.3.0'), false)
  assert.equal(belongsTo('latest', 'garbage'), false)
})

test('result mapping', () => {
  assert.equal(statusFromResult('latest', null).state, 'unable')
  assert.equal(statusFromResult('latest', { isUpdateAvailable: false, updateInfo: { version: '1.2.0' } }).state, 'upToDate')
  const a = statusFromResult('latest', { isUpdateAvailable: true, updateInfo: { version: '1.3.0', releaseNotes: '<p>Fixes &amp; more</p><ul><li>One</li></ul>' } })
  assert.equal(a.state, 'available')
  if (a.state === 'available') {
    assert.equal(a.version, '1.3.0')
    assert.match(a.notes, /Fixes & more/)
    assert.doesNotMatch(a.notes, /</)
  }
  // A preview release is never offered to stable, and an invalid version is malformed.
  assert.equal(statusFromResult('latest', { isUpdateAvailable: true, updateInfo: { version: '1.4.0-preview.1' } }).state, 'upToDate')
  const m = statusFromResult('latest', { isUpdateAvailable: true, updateInfo: { version: 'x' } })
  assert.ok(m.state === 'unable' && m.reason === 'malformed')
  const p = statusFromResult('preview', { isUpdateAvailable: true, updateInfo: { version: '1.3.0' } })
  assert.ok(p.state === 'unable' && p.reason === 'noReleases')
})

test('error mapping is honest', () => {
  const reason = (e: unknown): string => {
    const s = statusFromError(e)
    return s.state === 'unable' ? s.reason : s.state
  }
  assert.equal(reason(new Error('net::ERR_INTERNET_DISCONNECTED')), 'offline')
  assert.equal(reason(new Error('getaddrinfo ENOTFOUND github.com')), 'offline')
  assert.equal(reason({ statusCode: 429, message: 'x' }), 'rateLimit')
  assert.equal(reason(new Error('HttpError: 403 API rate limit exceeded')), 'rateLimit')
  assert.equal(reason({ code: 'ERR_UPDATER_NO_PUBLISHED_VERSIONS', message: 'x' }), 'noReleases')
  assert.equal(reason(new Error('HttpError: 404 Not Found')), 'noReleases')
  assert.equal(reason({ code: 'ERR_UPDATER_INVALID_RELEASE_FEED', message: 'x' }), 'malformed')
  assert.equal(reason(new Error('something odd')), 'error')
})

test('notes are plain text and prefs are cleaned', () => {
  assert.equal(notesText(undefined), '')
  assert.equal(notesText([{ version: '1.3.0', note: '<b>Hi</b>' }]), '1.3.0\nHi')
  assert.deepEqual(cleanPrefs({ auto: 'yes', lastCheck: -3, extra: 1 }), {})
  assert.deepEqual(cleanPrefs({ auto: false, lastCheck: 5 }), { auto: false, lastCheck: 5 })
})

test('automatic check is due at start and daily', () => {
  assert.equal(checkDue(undefined, 1000), true)
  assert.equal(checkDue(1000, 1000 + 3600_000), false)
  assert.equal(checkDue(1000, 1000 + 25 * 3600_000), true)
})

function make(updater: UpdaterLike, saved: UpdatePrefs | null, build: 'stable' | 'dev' = 'stable') {
  let store = saved
  let t = 1_000_000
  const views: string[] = []
  const c = createUpdateChecker({
    build,
    version: '1.2.0',
    packaged: true,
    updater: () => updater,
    loadPrefs: async () => store,
    savePrefs: async (p) => void (store = p),
    now: () => t,
    onChange: (v) => views.push(v.status.state)
  })
  return { c, views, store: () => store, tick: (ms: number) => (t += ms) }
}

test('checker: up to date saves the last check; offline does not', async () => {
  const ok = make({ checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.2.0' } }) }, {})
  await ok.c.load()
  const v = await ok.c.check()
  assert.equal(v.status.state, 'upToDate')
  assert.equal(v.lastCheck, 1_000_000)
  assert.deepEqual(ok.views, ['checking', 'upToDate'])

  const off = make({ checkForUpdates: async () => { throw new Error('net::ERR_INTERNET_DISCONNECTED') } }, {})
  const w = await off.c.check()
  assert.ok(w.status.state === 'unable' && w.status.reason === 'offline')
  assert.equal(w.lastCheck, null)

  const none = make({ checkForUpdates: async () => { throw { code: 'ERR_UPDATER_NO_PUBLISHED_VERSIONS', message: 'x' } } }, {})
  const n = await none.c.check()
  assert.ok(n.status.state === 'unable' && n.status.reason === 'noReleases')
  assert.equal(n.lastCheck, 1_000_000)
})

test('checker: auto defaults, preference, and no checking while locked', async () => {
  let calls = 0
  const u: UpdaterLike = { checkForUpdates: async () => (calls++, { isUpdateAvailable: false, updateInfo: { version: '1.2.0' } }) }
  const dev = make(u, {}, 'dev')
  assert.equal(dev.c.view().auto, false)
  await dev.c.autoTick()
  assert.equal(calls, 0)

  const st = make(u, {})
  assert.equal(st.c.view().auto, true)
  await st.c.autoTick()
  assert.equal(calls, 1)
  st.tick(3600_000)
  await st.c.autoTick()
  assert.equal(calls, 1)
  st.tick(24 * 3600_000)
  await st.c.autoTick()
  assert.equal(calls, 2)
  await st.c.setAuto(false)
  assert.equal(st.store()?.auto, false)
  st.tick(48 * 3600_000)
  await st.c.autoTick()
  assert.equal(calls, 2)

  const locked = make(u, null)
  await locked.c.autoTick()
  assert.equal(calls, 2)
})
