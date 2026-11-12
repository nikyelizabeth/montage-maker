import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { test } from 'node:test'
import { join } from 'node:path'
import os from 'node:os'
import { createUpdateChecker, readBuildSha, resolveBuildSha, type UpdaterLike } from '../src/main/updateCheck'
import { autoCheckDefault, belongsTo, checkDue, cleanPrefs, compareVersions, defaultSettings, installBlockers, isSnoozed, nextDelayMs, notesSummary, notesText, prereleaseTag, resolveSettings, retryAfterMs, SNOOZE_MS, statusFromDownloadError, statusFromError, statusFromResult, updateChannel, type UpdatePrefs } from '../src/shared/updates'

// Live feed helpers import electron + electron-updater; stub electron before loading them.
const liveUserData = mkdtempSync(join(os.tmpdir(), 'mm-updates-live-'))
process.env.MM_STUB_USERDATA = liveUserData
const { applyUpdaterFeed, attachLiveFeed, fetchGitHubPreviousBuilds, invokeInstallPrevious } = await import('../src/main/updates')
type FeedConfigurable = import('../src/main/updates').FeedConfigurable

// Spec §31 part 1: channels, version filtering, state mapping, and the checker with a mocked updater.

test('channels: stable follows latest, dev follows preview; auto check default only for stable', () => {
  assert.equal(updateChannel('stable'), 'latest')
  assert.equal(updateChannel('dev'), 'preview')
  assert.equal(autoCheckDefault('stable'), true)
  assert.equal(autoCheckDefault('dev'), false)
})

test('versions belong to the matching update feeds', () => {
  assert.equal(prereleaseTag('1.3.0'), null)
  assert.equal(prereleaseTag('1.3.0-preview.2'), 'preview')
  assert.equal(prereleaseTag('nope'), undefined)
  assert.equal(belongsTo('latest', '1.3.0'), true)
  assert.equal(belongsTo('latest', '1.3.0-preview.1'), false)
  assert.equal(belongsTo('preview', '1.3.0-preview.1'), true)
  assert.equal(belongsTo('preview', '1.3.0'), false)
  assert.equal(belongsTo('latest', 'garbage'), false)
  // Development feed shares milestones with Stable private, and also accepts -dev.N.
  assert.equal(belongsTo('development', '1.3.0'), true)
  assert.equal(belongsTo('development', '1.3.0-dev.1'), true)
  assert.equal(belongsTo('development', '1.3.0-preview.1'), false)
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

test('automatic check is due when the saved next-check time has passed', () => {
  assert.equal(checkDue(undefined, 1000), true)
  assert.equal(checkDue(1000 + 30 * 60_000, 1000 + 29 * 60_000), false)
  assert.equal(checkDue(1000 + 30 * 60_000, 1000 + 30 * 60_000), true)
  // A clock moved far back does not stall checks for days.
  assert.equal(checkDue(1000 + 30 * 24 * 3600_000, 1000), true)
})

test('settings: defaults, and old preference files migrate unchanged', () => {
  assert.deepEqual(defaultSettings('stable'), {
    auto: true,
    intervalMin: 30,
    autoDownload: false,
    autoSave: false,
    installOnClose: false,
    notify: true,
    whatsNew: true,
    feed: 'stablePrivate',
    isolatedDevProfile: false
  })
  assert.equal(defaultSettings('dev').auto, false)
  // The file written by 1.5.0 held only `auto` and `lastCheck`.
  const old = cleanPrefs({ auto: false, lastCheck: 5 })
  assert.deepEqual(resolveSettings('stable', old), { ...defaultSettings('stable'), auto: false })
  assert.equal(resolveSettings('stable', cleanPrefs({})).intervalMin, 30)
  // Invalid values are dropped.
  assert.deepEqual(cleanPrefs({ intervalMin: 7, autoDownload: 'yes', notify: false }), { notify: false })
  assert.equal(cleanPrefs({ intervalMin: 60 }).intervalMin, 60)
})

test('backoff: doubles up to 6 hours, resets by interval, honours rate-limit headers', () => {
  const min = 60_000
  assert.equal(nextDelayMs(30, 0), 30 * min)
  assert.equal(nextDelayMs(30, 1), 60 * min)
  assert.equal(nextDelayMs(30, 2), 120 * min)
  assert.equal(nextDelayMs(30, 3), 240 * min)
  assert.equal(nextDelayMs(30, 4), 360 * min)
  assert.equal(nextDelayMs(30, 40), 360 * min)
  assert.equal(nextDelayMs(30, 1, 5 * 3600_000), 5 * 3600_000)
  assert.equal(nextDelayMs(30, 1, 99 * 3600_000), 360 * min)
  assert.equal(retryAfterMs({ headers: { 'retry-after': '120' } }, 0), 120_000)
  assert.equal(retryAfterMs({ headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1000' } }, 400_000), 600_000)
  assert.equal(retryAfterMs({ headers: { 'x-ratelimit-remaining': '5', 'x-ratelimit-reset': '1000' } }, 0), 0)
  assert.equal(retryAfterMs(new Error('x'), 0), 0)
})

test('stable-only filtering: prerelease, draft, unstable names, older and equal versions are never offered', () => {
  const offer = (info: Record<string, unknown>, current = '1.2.0') => statusFromResult('latest', { isUpdateAvailable: true, updateInfo: info }, current).state
  assert.equal(offer({ version: '1.3.0' }), 'available')
  for (const v of ['1.3.0-alpha.1', '1.3.0-beta.2', '1.3.0-preview.1', '1.3.0-rc.1', '1.3.0-dev.4', '1.3.0-nightly']) assert.equal(offer({ version: v }), 'upToDate', v)
  assert.equal(offer({ version: '1.3.0', prerelease: true }), 'upToDate')
  assert.equal(offer({ version: '1.3.0', draft: true }), 'upToDate')
  assert.equal(offer({ version: '1.3.0', releaseName: 'Montage Maker 1.3.0 Beta' }), 'upToDate')
  assert.equal(offer({ version: '1.3.0', releaseName: 'Montage Maker 1.3.0' }), 'available')
  // Older or equal, even if the updater claims an update.
  assert.equal(offer({ version: '1.2.0' }), 'upToDate')
  assert.equal(offer({ version: '1.1.9' }), 'upToDate')
  assert.equal(offer({ version: '1.10.0' }, '1.9.0'), 'available')
  // The development build's preview channel still gets its own releases.
  const p = statusFromResult('preview', { isUpdateAvailable: true, updateInfo: { version: '1.6.0-preview.2' } }, '1.6.0-preview.1')
  assert.equal(p.state, 'available')
  assert.ok(compareVersions('1.2.0', '1.2.0-rc.1') > 0)
  assert.ok(compareVersions('1.2.1', '1.2.0') > 0)
})

test('snooze: hides the notice for that version for 24 hours only', () => {
  const p = { snoozeVersion: '1.3.0', snoozeUntil: 1_000_000 + SNOOZE_MS }
  assert.equal(isSnoozed(p, '1.3.0', 1_000_000), true)
  assert.equal(isSnoozed(p, '1.3.1', 1_000_000), false)
  assert.equal(isSnoozed(p, '1.3.0', 1_000_000 + SNOOZE_MS), false)
  assert.equal(isSnoozed({}, '1.3.0', 1), false)
})

test('notes summary keeps the first lines and cuts long text', () => {
  assert.equal(notesSummary('One\nTwo'), 'One\nTwo')
  assert.equal(notesSummary('a\nb\nc\nd\ne\nf').split('\n').length, 5)
  assert.ok(notesSummary('word '.repeat(200)).length <= 290)
})

type Mock = Pick<UpdaterLike, 'checkForUpdates'> & Partial<UpdaterLike>

interface Env {
  jobsRunning?: boolean
  libraryBusy?: boolean
}

function make(
  updater: Mock,
  saved: UpdatePrefs | null,
  build: 'stable' | 'dev' = 'stable',
  env: Env = {},
  flushed: string[] = [],
  extra: {
    version?: string
    buildSha?: string | null
    buildInfoPaths?: string[]
    loadPreviousBuilds?: () => { version: string; name?: string }[]
  } = {}
) {
  let store = saved
  let t = 1_000_000
  const views: string[] = []
  const full: UpdaterLike = {
    downloadUpdate: async () => undefined,
    quitAndInstall: () => undefined,
    autoInstallOnAppQuit: false,
    on: () => undefined,
    ...updater
  }
  const c = createUpdateChecker({
    build,
    version: extra.version ?? '1.2.0',
    packaged: true,
    updater: () => full,
    newCancel: () => ({ cancel: () => undefined }),
    work: () => ({ jobsRunning: !!env.jobsRunning, libraryBusy: !!env.libraryBusy }),
    beforeInstall: async () => void flushed.push('flush'),
    loadPrefs: async () => store,
    savePrefs: async (p) => void (store = p),
    now: () => t,
    onChange: (v) => views.push(v.status.state),
    // Default null so leftover out/build-info.json does not leak into unit tests.
    ...(extra.buildSha !== undefined
      ? { buildSha: extra.buildSha }
      : extra.buildInfoPaths
        ? { buildInfoPaths: extra.buildInfoPaths }
        : { buildSha: null }),
    loadPreviousBuilds: extra.loadPreviousBuilds
  })
  return { c, full, views, store: () => store, tick: (ms: number) => (t += ms) }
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
  const u: Mock = { checkForUpdates: async () => (calls++, { isUpdateAvailable: false, updateInfo: { version: '1.2.0' } }) }
  const dev = make(u, {}, 'dev')
  assert.equal(dev.c.view().settings.auto, false)
  await dev.c.autoTick()
  assert.equal(calls, 0)

  const st = make(u, {})
  assert.equal(st.c.view().settings.auto, true)
  await st.c.autoTick()
  assert.equal(calls, 1)
  st.tick(29 * 60_000)
  await st.c.autoTick()
  assert.equal(calls, 1)
  st.tick(60_000) // 30 minutes after the first check
  await st.c.autoTick()
  assert.equal(calls, 2)
  await st.c.setSettings({ auto: false })
  assert.equal(st.store()?.auto, false)
  st.tick(48 * 3600_000)
  await st.c.autoTick()
  assert.equal(calls, 2)

  const locked = make(u, null)
  await locked.c.autoTick()
  assert.equal(calls, 2)
})

// Spec §31 part 2: safe download and install.

test('install rules: jobs, Library work and unsaved changes each block', () => {
  assert.deepEqual(installBlockers({ jobsRunning: false, libraryBusy: false, unsavedWork: false }), [])
  assert.deepEqual(installBlockers({ jobsRunning: true, libraryBusy: false, unsavedWork: false }), ['jobs'])
  assert.deepEqual(installBlockers({ jobsRunning: false, libraryBusy: true, unsavedWork: false }), ['library'])
  assert.deepEqual(installBlockers({ jobsRunning: false, libraryBusy: false, unsavedWork: true }), ['unsaved'])
  assert.deepEqual(installBlockers({ jobsRunning: true, libraryBusy: true, unsavedWork: true }), ['jobs', 'library', 'unsaved'])
})

test('download errors: checksum mismatch is named, network loss is offline, the rest is a plain failure', () => {
  const r = (e: unknown): string => {
    const s = statusFromDownloadError(e)
    return s.state === 'unable' ? s.reason : s.state
  }
  assert.equal(r({ code: 'ERR_CHECKSUM', message: 'sha512 checksum mismatch, expected a, got b' }), 'checksum')
  assert.equal(r(new Error('net::ERR_INTERNET_DISCONNECTED')), 'offline')
  assert.equal(r(new Error('disk full')), 'downloadFailed')
})

const AVAILABLE = { isUpdateAvailable: true, updateInfo: { version: '1.3.0', releaseNotes: 'Notes' } }

function downloadable(extra: Partial<UpdaterLike> = {}, env: Env = {}) {
  const calls: string[] = []
  const flushed: string[] = []
  const made = make(
    {
      checkForUpdates: async () => AVAILABLE,
      downloadUpdate: async () => void calls.push('download'),
      quitAndInstall: () => void calls.push('install'),
      ...extra
    },
    {},
    'stable',
    env,
    flushed
  )
  return { ...made, calls, flushed }
}

test('download: only an available update downloads; progress, then downloaded; nothing installs by itself', async () => {
  const t = downloadable()
  assert.equal((await t.c.download()).status.state, 'idle')
  assert.deepEqual(t.calls, [])
  await t.c.check()
  const v = await t.c.download()
  assert.deepEqual(v.status, { state: 'downloaded', version: '1.3.0' })
  assert.deepEqual(t.calls, ['download'])
  assert.deepEqual(t.views.slice(-2), ['downloading', 'downloaded'])
  // Checking again keeps the downloaded update.
  assert.equal((await t.c.check()).status.state, 'downloaded')
})

test('download: progress is reported and cancel returns to available', async () => {
  let report: (p: { percent?: number }) => void = () => undefined
  let rejectDownload: (e: unknown) => void = () => undefined
  let cancelled = 0
  const t = downloadable({
    on: (_e, cb) => void (report = cb),
    downloadUpdate: () => new Promise((_res, rej) => void (rejectDownload = rej))
  })
  await t.c.check()
  const running = t.c.download()
  report({ percent: 42.7 })
  const s = t.c.view().status
  assert.ok(s.state === 'downloading' && s.percent === 42)
  t.c.cancelDownload()
  cancelled++
  rejectDownload(new Error('cancelled'))
  const v = await running
  assert.equal(cancelled, 1)
  assert.ok(v.status.state === 'available' && v.status.version === '1.3.0')
})

test('download: a checksum failure is reported and nothing can be installed', async () => {
  const t = downloadable({ downloadUpdate: async () => { throw { code: 'ERR_CHECKSUM', message: 'sha512 checksum mismatch' } } })
  await t.c.check()
  const v = await t.c.download()
  assert.ok(v.status.state === 'unable' && v.status.reason === 'checksum')
  const r = await t.c.install(false)
  assert.equal(r.ok, false)
  assert.deepEqual(t.calls, [])
})

test('install: waits for jobs, Library work and unsaved changes; installs when clear, after the autosave', async () => {
  const env: Env = { jobsRunning: true }
  const t = downloadable({}, env)
  await t.c.check()
  assert.equal((await t.c.install(false)).ok, false) // not downloaded yet
  await t.c.download()

  let r = await t.c.install(false)
  assert.deepEqual([r.ok, r.blockers], [false, ['jobs']])
  env.jobsRunning = false
  env.libraryBusy = true
  r = await t.c.install(true)
  assert.deepEqual([r.ok, r.blockers], [false, ['library', 'unsaved']])
  assert.deepEqual(t.flushed, [])
  assert.ok(!t.calls.includes('install'))

  env.libraryBusy = false
  r = await t.c.install(false)
  assert.equal(r.ok, true)
  assert.deepEqual(t.flushed, ['flush'])
  assert.deepEqual(t.calls, ['download', 'install'])
})

test('install: a job that starts during the autosave stops the restart', async () => {
  const env: Env = {}
  const t = downloadable({}, env)
  const c2 = make(
    { checkForUpdates: async () => AVAILABLE, quitAndInstall: () => void t.calls.push('install') },
    {},
    'stable',
    env,
    t.flushed
  )
  await c2.c.check()
  await c2.c.download()
  // The flush hook flips the job flag, as a job starting while the window writes its autosave would.
  const original = t.flushed.push.bind(t.flushed)
  t.flushed.push = (...items: string[]): number => {
    env.jobsRunning = true
    return original(...items)
  }
  const r = await c2.c.install(false)
  assert.deepEqual([r.ok, r.blockers], [false, ['jobs']])
  assert.ok(!t.calls.includes('install'))
})

test('checker: failures back off, success resets, a manual check does not bypass dedupe', async () => {
  let calls = 0
  let fail = true
  let gate: () => void = () => undefined
  const t = make(
    {
      checkForUpdates: async () => {
        calls++
        await new Promise<void>((r) => (gate = r))
        if (fail) throw new Error('net::ERR_INTERNET_DISCONNECTED')
        return { isUpdateAvailable: false, updateInfo: { version: '1.2.0' } }
      }
    },
    {}
  )
  // Timer, menu and another window all ask at once: one request.
  const a = t.c.autoTick()
  await new Promise((r) => setTimeout(r, 5))
  const b = t.c.check()
  const c = t.c.check()
  gate()
  await Promise.all([a, b, c])
  assert.equal(calls, 1)
  const wait = async (): Promise<void> => {
    const p = t.c.autoTick()
    await new Promise((r) => setTimeout(r, 5))
    gate()
    await p
  }
  // 1st failure: next check in 60 min; ticks before that do nothing.
  t.tick(59 * 60_000)
  await t.c.autoTick()
  assert.equal(calls, 1)
  t.tick(60_000)
  await wait()
  assert.equal(calls, 2)
  // 2nd failure: next in 120 min.
  t.tick(119 * 60_000)
  await t.c.autoTick()
  assert.equal(calls, 2)
  fail = false
  t.tick(60_000)
  await wait()
  assert.equal(calls, 3)
  // Success resets to the plain interval; the last check is recorded.
  assert.equal(t.c.view().lastCheck, t.store()?.lastCheck)
  t.tick(30 * 60_000)
  await wait()
  assert.equal(calls, 4)
})

test('checker: shared next-check time keeps a second profile from checking again', async () => {
  let calls = 0
  const u: Mock = { checkForUpdates: async () => (calls++, { isUpdateAvailable: false, updateInfo: { version: '1.2.0' } }) }
  const shared: UpdatePrefs = { nextCheckAt: 1_000_000 + 10 * 60_000 }
  const other = make(u, shared)
  await other.c.autoTick()
  assert.equal(calls, 0)
  other.tick(10 * 60_000)
  await other.c.autoTick()
  assert.equal(calls, 1)
})

test('checker: snooze, settings changes and automatic download', async () => {
  const t = make({ checkForUpdates: async () => AVAILABLE }, {})
  await t.c.check()
  assert.equal(t.c.view().snoozed, false)
  const v = await t.c.snooze()
  assert.equal(v.snoozed, true)
  assert.equal(t.store()?.snoozeVersion, '1.3.0')
  t.tick(SNOOZE_MS + 1)
  assert.equal(t.c.view().snoozed, false)
  // Only known settings are accepted; bookkeeping fields cannot be set from outside.
  await t.c.setSettings({ intervalMin: 60, notify: false, ...({ nextCheckAt: 5, intervalMin2: 1 } as object) })
  assert.equal(t.c.view().settings.intervalMin, 60)
  assert.equal(t.c.view().settings.notify, false)
  assert.notEqual(t.store()?.nextCheckAt, 5)

  const auto = downloadable()
  await auto.c.setSettings({ autoDownload: true })
  await auto.c.autoTick()
  await new Promise((r) => setTimeout(r, 5))
  assert.deepEqual(auto.calls, ['download'])
  assert.equal(auto.c.view().status.state, 'downloaded')
  // Off by default: no background download.
  const manual = downloadable()
  await manual.c.autoTick()
  assert.deepEqual(manual.calls, [])
})

test('install on quit is off by default, is saved, and applies only once downloaded', async () => {
  const t = make({ checkForUpdates: async () => AVAILABLE }, {})
  assert.equal(t.c.view().settings.installOnClose, false)
  await t.c.check()
  assert.equal((await t.c.setInstallOnQuit(true)).settings.installOnClose, true)
  assert.equal(t.store()?.installOnClose, true)
  assert.equal(t.full.autoInstallOnAppQuit, false) // nothing downloaded yet, so nothing can install
  await t.c.download()
  assert.equal(t.full.autoInstallOnAppQuit, true)
  await t.c.setInstallOnQuit(false)
  assert.equal(t.full.autoInstallOnAppQuit, false)
})

test('checker: settings.feed selects updateChannel; previousBuilds and buildSha populate', async () => {
  const dir = mkdtempSync(join(os.tmpdir(), 'mm-buildinfo-'))
  try {
    const info = join(dir, 'build-info.json')
    writeFileSync(info, JSON.stringify({ sha: 'abcdef1234567', version: '1.6.9-dev.2' }))
    assert.equal(readBuildSha(info), 'abcdef1234567')
    assert.equal(resolveBuildSha({ packaged: true, paths: [info] }), 'abcdef1234567')

    const t = make(
      { checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.6.9-dev.2', prerelease: true } }) },
      { feed: 'stablePrivate' },
      'stable',
      {},
      [],
      {
        version: '1.6.9-dev.3',
        buildInfoPaths: [info],
        loadPreviousBuilds: () => [
          { version: '1.6.9-dev.1' },
          { version: '1.6.9-dev.2' },
          { version: '1.6.9-preview.1' },
          { version: '1.6.8' }
        ]
      }
    )
    assert.equal(t.c.view().channel, 'latest')
    assert.equal(t.c.view().buildSha, 'abcdef1234567')
    assert.deepEqual(t.c.view().previousBuilds, [])

    const switched = await t.c.setSettings({ feed: 'development' })
    assert.equal(switched.channel, 'development')
    assert.deepEqual(
      switched.previousBuilds?.map((b) => b.version),
      ['1.6.9-dev.2', '1.6.9-dev.1', '1.6.8']
    )

    await t.c.check()
    assert.equal(t.c.view().status.state, 'upToDate')
    assert.equal(t.c.view().channel, 'development')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('checker: installPrevious downloads then installs only on Development feed', async () => {
  const calls: string[] = []
  const flushed: string[] = []
  const t = make(
    {
      checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.6.9-dev.3', prerelease: true } }),
      downloadUpdate: async () => void calls.push('download'),
      quitAndInstall: () => void calls.push('install')
    },
    { feed: 'development' },
    'stable',
    {},
    flushed,
    {
      version: '1.6.9-dev.3',
      loadPreviousBuilds: () => [{ version: '1.6.9-dev.1' }, { version: '1.6.9-dev.2' }]
    }
  )
  await t.c.load()
  assert.equal((await t.c.installPrevious('1.6.9-dev.9', false)).ok, false) // not in list
  assert.deepEqual(calls, [])
  assert.equal((await t.c.installPrevious('1.6.9-dev.2', false)).ok, true)
  assert.deepEqual(calls, ['download', 'install'])
  assert.deepEqual(flushed, ['flush'])

  const stableCalls: string[] = []
  const stable = make(
    {
      checkForUpdates: async () => AVAILABLE,
      downloadUpdate: async () => void stableCalls.push('download'),
      quitAndInstall: () => void stableCalls.push('install')
    },
    { feed: 'stablePrivate' },
    'stable',
    {},
    [],
    { loadPreviousBuilds: () => [{ version: '1.6.9-dev.1' }] }
  )
  await stable.c.load()
  assert.equal((await stable.c.installPrevious('1.6.9-dev.1', false)).ok, false)
  assert.deepEqual(stableCalls, [])
})

test('checker: installPrevious refuses when the previous-builds list is empty; offer comes from the listed build', async () => {
  const calls: string[] = []
  const empty = make(
    {
      checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.6.9-dev.3', prerelease: true } }),
      downloadUpdate: async () => void calls.push('download'),
      quitAndInstall: () => void calls.push('install')
    },
    { feed: 'development' },
    'stable',
    {},
    [],
    { version: '1.6.9-dev.3', loadPreviousBuilds: () => [] }
  )
  await empty.c.load()
  assert.equal((await empty.c.installPrevious('1.6.9-dev.2', false)).ok, false)
  assert.deepEqual(calls, [])

  const seen: string[] = []
  const listed = make(
    {
      checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.6.9-dev.3', prerelease: true } }),
      downloadUpdate: async () => void seen.push('download'),
      quitAndInstall: () => void seen.push('install')
    },
    { feed: 'development' },
    'stable',
    {},
    [],
    { version: '1.6.9-dev.3', loadPreviousBuilds: () => [{ version: 'v1.6.9-dev.2', name: 'Dev build 2', publishedAt: '2026-11-09' }] }
  )
  await listed.c.load()
  const r = await listed.c.installPrevious(' 1.6.9-dev.2', false)
  assert.equal(r.ok, true)
  const s = listed.c.view().status
  assert.ok('version' in s)
  assert.equal(s.version, '1.6.9-dev.2')
  assert.deepEqual(seen, ['download', 'install'])
})

function mockFeedUpdater(): FeedConfigurable & { feeds: Record<string, unknown>[] } {
  const feeds: Record<string, unknown>[] = []
  return {
    feeds,
    channel: 'latest',
    allowPrerelease: false,
    allowDowngrade: false,
    setFeedURL(cfg) {
      feeds.push({ ...cfg })
      if (typeof cfg.channel === 'string') this.channel = cfg.channel
    }
  }
}

test('live feed: applyUpdaterFeed switches channel / allowPrerelease with settings.feed', () => {
  const u = mockFeedUpdater()
  assert.equal(applyUpdaterFeed(u, { build: 'stable', feed: 'stablePrivate' }), 'latest')
  assert.equal(u.channel, 'latest')
  assert.equal(u.allowPrerelease, false)
  assert.equal(u.allowDowngrade, false)
  assert.deepEqual(u.feeds.at(-1), { provider: 'github', owner: 'nikyelizabeth', repo: 'montage-maker-releases', channel: 'latest' })

  assert.equal(applyUpdaterFeed(u, { build: 'stable', feed: 'development' }), 'development')
  assert.equal(u.channel, 'development')
  assert.equal(u.allowPrerelease, true)
  assert.equal(u.allowDowngrade, false) // not armed
  assert.equal((u.feeds.at(-1) as { channel: string }).channel, 'development')

  assert.equal(applyUpdaterFeed(u, { build: 'stable', feed: 'development', allowDowngrade: true }), 'development')
  assert.equal(u.allowDowngrade, true)

  // Downgrade flag ignored on Stable private even if requested.
  assert.equal(applyUpdaterFeed(u, { build: 'stable', feed: 'stablePrivate', allowDowngrade: true }), 'latest')
  assert.equal(u.allowDowngrade, false)

  // Separate Dev identity stays preview.
  assert.equal(applyUpdaterFeed(u, { build: 'dev', feed: 'development', allowDowngrade: true }), 'preview')
  assert.equal(u.allowPrerelease, true)
  assert.equal(u.allowDowngrade, false)
})

test('live feed: attachLiveFeed refreshes on feed change and arms downgrade only for installPrevious', async () => {
  const feeds: string[] = []
  const syncLog: boolean[] = []
  const t = make(
    {
      checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.6.9-dev.3', prerelease: true } }),
      downloadUpdate: async () => undefined,
      quitAndInstall: () => undefined
    },
    { feed: 'stablePrivate' },
    'stable',
    {},
    [],
    {
      version: '1.6.9-dev.3',
      loadPreviousBuilds: () => [{ version: '1.6.9-dev.1' }, { version: '1.6.9-dev.2' }]
    }
  )
  const live = attachLiveFeed(t.c, {
    sync: (allowDowngrade) => {
      syncLog.push(allowDowngrade)
      feeds.push(applyUpdaterFeed(mockFeedUpdater(), { build: 'stable', feed: t.c.view().settings.feed, allowDowngrade }))
    }
  })
  await live.load()
  assert.deepEqual(syncLog, [false])
  assert.equal(feeds.at(-1), 'latest')

  await live.setSettings({ feed: 'development' })
  assert.equal(live.view().channel, 'development')
  assert.equal(feeds.at(-1), 'development')
  assert.equal(syncLog.at(-1), false)

  await live.installPrevious('1.6.9-dev.2', false)
  // Armed true then restored false around the call.
  assert.ok(syncLog.includes(true))
  assert.equal(syncLog.at(-1), false)
})

test('IPC: invokeInstallPrevious reaches checker.installPrevious', async () => {
  let lastVersion = ''
  let lastUnsaved = true
  let lastConfirm = false
  const r = await invokeInstallPrevious(
    {
      installPrevious: async (version, unsavedWork, confirmOthers) => {
        lastVersion = version
        lastUnsaved = unsavedWork
        lastConfirm = confirmOthers ?? false
        return { ok: true, blockers: [], view: { version: 'x' } as never }
      }
    },
    '1.6.9-dev.1',
    false,
    true
  )
  assert.equal(r.ok, true)
  assert.equal(lastVersion, '1.6.9-dev.1')
  assert.equal(lastUnsaved, false)
  assert.equal(lastConfirm, true)
  // Non-string version becomes ''.
  await invokeInstallPrevious(
    {
      installPrevious: async (version) => {
        lastVersion = version
        return { ok: false, blockers: [], view: null as never }
      }
    },
    12,
    true,
    false
  )
  assert.equal(lastVersion, '')
})

// NOTE: lane B's "IPC wiring: main handler, preload API, decoy default-deny for updates:installPrevious" test is NOT ported:
// it asserts on src/main/index.ts and src/preload/index.ts, which merge from lane-b with the batch (outside this task's Owns).

test('fetchGitHubPreviousBuilds: maps releases and returns [] on failure', async () => {
  const ok = await fetchGitHubPreviousBuilds({ owner: 'o', repo: 'r' }, async () =>
    new Response(
      JSON.stringify([
        { tag_name: 'v1.6.9-dev.2', name: 'Dev 2', published_at: '2026-11-01T00:00:00Z', html_url: 'https://example/2', draft: false },
        { tag_name: 'v1.6.9-dev.1', draft: true },
        { tag_name: 'bad' }
      ]),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  )
  assert.deepEqual(ok, [
    { version: '1.6.9-dev.2', name: 'Dev 2', publishedAt: '2026-11-01T00:00:00Z', url: 'https://example/2' },
    { version: 'bad' }
  ])

  const fail = await fetchGitHubPreviousBuilds({ owner: 'o', repo: 'r' }, async () => new Response('nope', { status: 404 }))
  assert.deepEqual(fail, [])

  const boom = await fetchGitHubPreviousBuilds({ owner: 'o', repo: 'r' }, async () => {
    throw new Error('offline')
  })
  assert.deepEqual(boom, [])
})

test('renderer model: store/updates wraps IPC; views have zero window.api', () => {
  const store = readFileSync(new URL('../src/renderer/src/store/updates.ts', import.meta.url), 'utf8')
  // NOTE: lane B also asserts LabsSettingsSection / UpdateSettingsSection use the store; those components merge from lane-b
  // (outside this task's Owns), so only the store and the dialog are checked here.
  const dialog = readFileSync(new URL('../src/renderer/src/components/UpdatesDialog.tsx', import.meta.url), 'utf8')

  assert.ok(store.includes('no JSX'), 'store documents no-JSX contract')
  assert.doesNotMatch(store, /\/>/, 'store must not contain JSX self-closing tags')
  assert.match(store, /window\.api\.updates\.get/)
  assert.match(store, /window\.api\.updates\.onChanged/)
  assert.match(store, /window\.api\.updates\.setSettings/)
  assert.match(store, /window\.api\.updates\.setInstallOnQuit/)
  assert.match(store, /window\.api\.updates\.check/)
  assert.match(store, /installPrevious/)
  assert.match(store, /labsVisibleFromView|labsVisibleFor/)

  assert.doesNotMatch(dialog, /window\.api\./, 'UpdatesDialog must not call window.api')
  assert.match(dialog, /from ['"]\.\.\/store\/updates['"]/)
})

test('renderer model: labsVisibleFromView matches shared labsVisible', async () => {
  const { labsVisible } = await import('../src/shared/flags')
  const { labsVisibleFromView } = await import('../src/renderer/src/store/updates')
  assert.equal(labsVisibleFromView(null), false)
  const base = {
    version: '1.6.9',
    packaged: true,
    build: 'stable' as const,
    channel: 'latest' as const,
    signed: false as const,
    settings: {
      auto: true,
      intervalMin: 30,
      autoDownload: false,
      autoSave: false,
      installOnClose: false,
      notify: true,
      whatsNew: true,
      feed: 'stablePrivate' as const,
      isolatedDevProfile: false
    },
    stableOnly: true,
    snoozed: false,
    closeInstall: false,
    closeSkipped: false,
    lastCheck: null,
    nextCheck: null,
    status: { state: 'idle' as const },
    releasesUrl: 'https://example'
  }
  assert.equal(labsVisibleFromView({ ...base, version: '1.6.9-dev.1', packaged: true }), labsVisible('1.6.9-dev.1', true))
  assert.equal(labsVisibleFromView({ ...base, version: '1.6.9', packaged: true }), labsVisible('1.6.9', true))
  assert.equal(labsVisibleFromView({ ...base, version: '1.6.9', packaged: false }), labsVisible('1.6.9', false))
})
