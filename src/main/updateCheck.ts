import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import {
  belongsTo,
  checkDue,
  cleanPrefs,
  installBlockers,
  isSnoozed,
  listPreviousBuilds,
  nextDelayMs,
  RELEASES_URL,
  resolveSettings,
  retryAfterMs,
  rollbackAllowed,
  SNOOZE_MS,
  type UpdateSettings,
  statusFromDownloadError,
  statusFromError,
  statusFromResult,
  updateChannel,
  whatsNewPlan,
  type WhatsNew,
  type BuildChannel,
  type AvailableUpdate,
  type CheckResultLike,
  type InstallResult,
  type PublishedBuild,
  type UpdatePrefs,
  type UpdatesView,
  type UpdateStatus
} from '../shared/updates'

/** Read git sha from a build-info.json written by dist.mjs private-dev (out/ or packaged resources). */
export function readBuildSha(infoPath: string): string | null {
  try {
    if (!existsSync(infoPath)) return null
    const raw = JSON.parse(readFileSync(infoPath, 'utf8')) as { sha?: unknown }
    return typeof raw.sha === 'string' && raw.sha.trim() ? raw.sha.trim() : null
  } catch {
    return null
  }
}

/** Candidate paths for build-info.json (unpackaged out/, packaged app root / resources). */
export function buildInfoCandidates(opts: { packaged: boolean; cwd?: string; resourcesPath?: string; appPath?: string }): string[] {
  const cwd = opts.cwd ?? process.cwd()
  const out: string[] = []
  if (opts.appPath) {
    out.push(path.join(opts.appPath, 'build-info.json'))
    out.push(path.join(opts.appPath, 'out', 'build-info.json'))
  }
  if (opts.resourcesPath) out.push(path.join(opts.resourcesPath, 'build-info.json'))
  out.push(path.join(cwd, 'out', 'build-info.json'))
  out.push(path.join(cwd, 'build-info.json'))
  return out
}

export function resolveBuildSha(opts: {
  packaged: boolean
  cwd?: string
  resourcesPath?: string
  appPath?: string
  paths?: string[]
}): string | null {
  const paths = opts.paths ?? buildInfoCandidates(opts)
  for (const p of paths) {
    const sha = readBuildSha(p)
    if (sha) return sha
  }
  return null
}

export interface ProgressLike {
  percent?: number
  transferred?: number
  total?: number
}

/** The part of electron-updater's `autoUpdater` used here. */
export interface UpdaterLike {
  checkForUpdates(): Promise<CheckResultLike | null>
  /** Verifies the file against the sha512 in the release's yml; rejects (and discards the file) on a mismatch. */
  downloadUpdate(token: CancelLike): Promise<unknown>
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void
  autoInstallOnAppQuit: boolean
  on(event: 'download-progress', cb: (p: ProgressLike) => void): unknown
}

export interface CancelLike {
  cancel(): void
}

export interface CheckerDeps {
  build: BuildChannel
  version: string
  packaged: boolean
  /** Created on first use, so nothing touches the network until a check runs. */
  updater: () => UpdaterLike
  /** Null while the app's data is locked (nothing is checked or saved then). */
  loadPrefs: () => Promise<UpdatePrefs | null>
  savePrefs: (p: UpdatePrefs) => Promise<void>
  now: () => number
  onChange: (view: UpdatesView) => void
  /** A fresh cancellation token for one download. */
  newCancel: () => CancelLike
  /** What is running in the app right now (the unsaved-changes part comes from the window with the install request). */
  work: () => { jobsRunning: boolean; libraryBusy: boolean }
  /** Runs just before restarting to install (the window writes its autosave). */
  beforeInstall: () => Promise<void>
  /** Several profile processes: other live processes (count, and how many run jobs). Absent = this is the only process. */
  others?: () => Promise<{ count: number; jobsRunning: number; unsaved?: number }>
  /** Asks the other processes to close (each through its own pipe); resolves when done or after the wait. */
  closeOthers?: () => Promise<unknown>
  /**
   * Runs the app's whole shut-down (flush, key wipe, staging clean-up) BEFORE the installer is started: electron-updater
   * spawns the installer first and quits afterwards, so cleanup left to the quit could be cut off by the installer.
   */
  shutDown?: () => Promise<void>
  /** One updater owner per installation: null when another process holds it (then this one neither checks nor downloads). */
  acquireOwner?: () => Promise<{ release(): Promise<void> } | null>
  /** Linux .deb: updates are announced with a link only; download and install are refused here (PQ-5). */
  noticeOnly?: boolean
  /** Git sha from packaging; when omitted, resolved from build-info.json candidates. */
  buildSha?: string | null
  /** Override paths for build-info.json (tests). */
  buildInfoPaths?: string[]
  /**
   * Published Development-feed builds for the explicit rollback list (newest first before filtering).
   * Main wiring may fetch GitHub releases; tests inject a list.
   */
  loadPreviousBuilds?: () => Promise<readonly PublishedBuild[]> | readonly PublishedBuild[]
}

export interface UpdateChecker {
  view(): UpdatesView
  /** Reads the saved preference and last check (call after unlocking). */
  load(): Promise<UpdatesView>
  check(): Promise<UpdatesView>
  /** Changes Preferences → Updates values (unknown or invalid ones are ignored). */
  setSettings(patch: Partial<UpdateSettings>): Promise<UpdatesView>
  /** The What's New to show for a newly installed version, once (recorded as seen when handed out); null otherwise. */
  whatsNew(): Promise<WhatsNew | null>
  /** "Remind me later": hides the notice for the offered version for 24 hours. */
  snooze(): Promise<UpdatesView>
  /** Runs an automatic check when the preference is on and one is due; never throws. */
  autoTick(): Promise<void>
  /** Downloads the available update (progress is reported through `onChange`). */
  download(): Promise<UpdatesView>
  cancelDownload(): UpdatesView
  /**
   * Restarts to install the downloaded update, unless something must be resolved first (then nothing happens).
   * With other profile processes alive nothing is closed until `confirmOthers` is true.
   */
  install(unsavedWork: boolean, confirmOthers?: boolean): Promise<InstallResult>
  /** Saved setting: install a downloaded update when the app is closed normally. */
  setInstallOnQuit(on: boolean): Promise<UpdatesView>
  /** "Install When I Close Montage Maker" for the downloaded update (this update only; the saved preference is unchanged). */
  installWhenClosed(on: boolean): UpdatesView
  /** Keeps `autoInstallOnAppQuit` off while other processes are alive (call when the count changes and before quitting). */
  syncQuitInstall(othersLive: boolean): void
  /**
   * Call when the app is closing. If install-on-close is armed but a job, the Library, unsaved work (here or in another
   * profile) is still active, the install is disarmed and remembered for the next start. True when it was disarmed.
   */
  guardQuit(unsavedWork: boolean): Promise<boolean>
  /**
   * Explicit rollback: download then install a chosen previous Development-feed build (never automatic).
   * Refuses on Stable private / preview. Real electron-updater downgrade still needs main feed wiring.
   */
  installPrevious(version: string, unsavedWork: boolean, confirmOthers?: boolean): Promise<InstallResult>
}

/** Update checking for the About / Updates area. Checks run in the main process and never block the editor. */
export function createUpdateChecker(d: CheckerDeps): UpdateChecker {
  let prefs: UpdatePrefs = {}
  let status: UpdateStatus = { state: 'idle' }
  // One check at a time for every caller (timer, menu, Preferences, other windows): they all share this promise.
  let running: Promise<UpdatesView> | null = null
  let failures = 0
  let offered: AvailableUpdate | null = null
  let downloading: { token: CancelLike; promise: Promise<UpdatesView>; cancelled: boolean } | null = null
  let othersLive = false
  let hooked = false
  // "Install When I Close" chosen for the downloaded update; lasts until the app closes, never saved.
  let closeOnce = false
  let previousBuilds: PublishedBuild[] = []
  const buildSha =
    d.buildSha !== undefined
      ? d.buildSha
      : resolveBuildSha({ packaged: d.packaged, paths: d.buildInfoPaths })

  const settings = (): UpdateSettings => resolveSettings(d.build, prefs)
  /** Feed preference selects latest vs development on shared-identity builds; Dev identity stays preview. */
  const channel = (): ReturnType<typeof updateChannel> => updateChannel(d.build, settings().feed)
  const wantsCloseInstall = (): boolean => settings().installOnClose || closeOnce
  const refreshPreviousBuilds = async (): Promise<void> => {
    if (!rollbackAllowed(channel()) || !d.loadPreviousBuilds) {
      previousBuilds = []
      return
    }
    try {
      const raw = await d.loadPreviousBuilds()
      previousBuilds = listPreviousBuilds(raw, 10)
    } catch {
      previousBuilds = []
    }
  }
  const view = (): UpdatesView => {
    const s = settings()
    const ch = channel()
    const shown = status.state === 'available' ? status.version : null
    return {
      version: d.version,
      build: d.build,
      channel: ch,
      packaged: d.packaged,
      ...(d.noticeOnly ? { noticeOnly: true } : {}),
      signed: false,
      settings: s,
      stableOnly: d.build === 'stable' && s.feed === 'stablePrivate',
      snoozed: shown !== null && isSnoozed(prefs, shown, d.now()),
      closeInstall: status.state === 'downloaded' && wantsCloseInstall(),
      closeSkipped: status.state === 'downloaded' && prefs.closeSkipped === status.version,
      lastCheck: prefs.lastCheck ?? null,
      nextCheck: s.auto ? prefs.nextCheckAt ?? null : null,
      status,
      releasesUrl: RELEASES_URL,
      buildSha: buildSha ?? null,
      previousBuilds: rollbackAllowed(ch) ? previousBuilds : []
    }
  }
  const changed = (): UpdatesView => {
    const v = view()
    d.onChange(v)
    return v
  }

  const load = async (): Promise<UpdatesView> => {
    const saved = await d.loadPrefs().catch(() => null)
    if (saved) prefs = saved
    await refreshPreviousBuilds()
    return view()
  }

  const run = async (): Promise<UpdatesView> => {
    // A downloaded or downloading update is kept as it is; checking again can't replace it.
    if (status.state === 'downloading' || status.state === 'downloaded') return view()
    const owner = d.acquireOwner ? await d.acquireOwner() : undefined
    // Another process is checking or downloading for the installation: this one stays quiet.
    if (owner === null) return view()
    try {
      return await runCheck()
    } finally {
      await owner?.release()
    }
  }

  const runCheck = async (): Promise<UpdatesView> => {
    status = { state: 'checking' }
    changed()
    let answered = false
    let retryAfter = 0
    const ch = channel()
    try {
      const result = await d.updater().checkForUpdates()
      status = statusFromResult(ch, result, d.version)
      offered = status.state === 'available' ? status : null
      answered = result !== null
    } catch (err) {
      status = statusFromError(err)
      retryAfter = retryAfterMs(err, d.now())
      // "No releases yet" is still an answer from the release source.
      answered = status.state === 'unable' && status.reason === 'noReleases'
    }
    failures = answered ? 0 : failures + 1
    // Whatever happened, the next automatic check waits: the interval, or longer (backoff) while checks keep failing.
    const next = d.now() + nextDelayMs(settings().intervalMin, failures, retryAfter)
    await persist(answered ? { lastCheck: d.now(), nextCheckAt: next } : { nextCheckAt: next })
    await refreshPreviousBuilds()
    return changed()
  }

  /** Saved values are authoritative while unlocked; while locked a change is kept for this run only. */
  const persist = async (patch: UpdatePrefs): Promise<void> => {
    const saved = await d.loadPrefs().catch(() => null)
    prefs = { ...(saved ?? prefs), ...patch }
    if (saved) await d.savePrefs(prefs).catch(() => {})
  }

  const check = (): Promise<UpdatesView> => {
    running ??= run().finally(() => (running = null))
    return running
  }

  const runDownload = async (target: AvailableUpdate, job: { token: CancelLike; cancelled: boolean }): Promise<UpdatesView> => {
    const u = d.updater()
    if (!hooked) {
      hooked = true
      u.on('download-progress', (p) => {
        if (status.state !== 'downloading') return
        const percent = Math.max(0, Math.min(100, Math.floor(typeof p.percent === 'number' && Number.isFinite(p.percent) ? p.percent : 0)))
        // Reported per whole percent, so the window isn't flooded with updates.
        if (percent === status.percent) return
        status = { ...status, percent, transferred: p.transferred ?? 0, total: p.total ?? 0 }
        changed()
      })
    }
    const owner = d.acquireOwner ? await d.acquireOwner() : undefined
    if (owner === null) return view()
    status = { state: 'downloading', version: target.version, percent: 0, transferred: 0, total: 0 }
    changed()
    try {
      await u.downloadUpdate(job.token)
      status = { state: 'downloaded', version: target.version }
      u.autoInstallOnAppQuit = wantsCloseInstall() && !othersLive
      // Kept so the first start of the new version can show its notes without a network request.
      await persist({ pendingNotes: { version: target.version, notes: target.notes.slice(0, 20_000) } })
    } catch (err) {
      if (job.cancelled) {
        status = { state: 'available', ...target }
      } else {
        status = statusFromDownloadError(err)
        offered = null
      }
    } finally {
      await owner?.release()
    }
    return changed()
  }

  return {
    view,
    load,
    check,
    download() {
      if (downloading) return downloading.promise
      if (d.noticeOnly) return Promise.resolve(view())
      if (status.state !== 'available' || !offered) return Promise.resolve(view())
      const job = { token: d.newCancel(), cancelled: false, promise: null as unknown as Promise<UpdatesView> }
      job.promise = runDownload(offered, job).finally(() => (downloading = null))
      downloading = job
      return job.promise
    },
    cancelDownload() {
      if (downloading && status.state === 'downloading') {
        downloading.cancelled = true
        downloading.token.cancel()
      }
      return view()
    },
    async setInstallOnQuit(on) {
      await persist(on ? { installOnClose: on, closeSkipped: undefined } : { installOnClose: on })
      if (status.state === 'downloaded') d.updater().autoInstallOnAppQuit = (on || closeOnce) && !othersLive
      return changed()
    },
    installWhenClosed(on) {
      closeOnce = on
      if (on && prefs.closeSkipped) {
        delete prefs.closeSkipped
        void persist({ closeSkipped: undefined })
      }
      if (status.state === 'downloaded') d.updater().autoInstallOnAppQuit = wantsCloseInstall() && !othersLive
      return changed()
    },
    syncQuitInstall(live) {
      othersLive = live
      if (status.state === 'downloaded') d.updater().autoInstallOnAppQuit = wantsCloseInstall() && !live
    },
    async guardQuit(unsavedWork) {
      if (status.state !== 'downloaded' || !wantsCloseInstall()) return false
      const none = { count: 0, jobsRunning: 0, unsaved: 0 }
      const others = d.others ? await d.others().catch(() => none) : none
      const blockers = installBlockers({ ...d.work(), unsavedWork, othersUnsaved: (others.unsaved ?? 0) > 0 })
      if (others.jobsRunning > 0 && !blockers.includes('jobs')) blockers.unshift('jobs')
      if (!blockers.length) return false
      d.updater().autoInstallOnAppQuit = false
      closeOnce = false
      await persist({ closeSkipped: status.version })
      changed()
      return true
    },
    async install(unsavedWork, confirmOthers = false) {
      if (status.state !== 'downloaded') return { ok: false, blockers: [], view: view() }
      const none = { count: 0, jobsRunning: 0, unsaved: 0 }
      let others = d.others ? await d.others().catch(() => none) : none
      const blockersNow = (): ReturnType<typeof installBlockers> => {
        const b = installBlockers({ ...d.work(), unsavedWork, othersUnsaved: (others.unsaved ?? 0) > 0 })
        // Another process running jobs blocks the restart the same way a local job does.
        if (others.jobsRunning > 0 && !b.includes('jobs')) b.unshift('jobs')
        return b
      }
      const blockers = blockersNow()
      if (blockers.length) return { ok: false, blockers, view: view(), ...(others.count ? { others } : {}) }
      if (others.count > 0 && !confirmOthers) return { ok: false, blockers: [], view: view(), others }
      await d.beforeInstall().catch(() => {})
      // Re-checked after the autosave: a job may have started while the window was writing.
      // Other profiles are looked at again too: one may have started a job or edited a project during the autosave.
      if (d.others) others = await d.others().catch(() => others)
      const again = blockersNow()
      if (again.length) return { ok: false, blockers: again, view: view() }
      // Closed through their own pipes; one that doesn't close in time is left to the installer's own prompt.
      if (others.count > 0) await d.closeOthers?.().catch(() => {})
      await d.shutDown?.().catch(() => {})
      // Silent: the NSIS installer is an assisted (not one-click) one, so a non-silent update would stop at its wizard and wait
      // for the user (found in the installed-build test) instead of restarting the app. isForceRunAfter only counts when silent.
      d.updater().quitAndInstall(true, true)
      return { ok: true, blockers: [], view: view() } satisfies InstallResult
    },
    async setSettings(patch) {
      const beforeFeed = settings().feed
      const clean = cleanPrefs(patch)
      // Only the Preferences → Updates values can be changed this way, not the check bookkeeping.
      const { lastCheck: _l, nextCheckAt: _n, snoozeUntil: _s, snoozeVersion: _v, seenVersion: _sv, pendingNotes: _pn, ...values } = clean
      await persist(values)
      // A shorter or longer interval applies from the last check, not from the next restart.
      if (values.intervalMin !== undefined && prefs.lastCheck) await persist({ nextCheckAt: prefs.lastCheck + values.intervalMin * 60_000 })
      if (values.feed !== undefined && values.feed !== beforeFeed) await refreshPreviousBuilds()
      return changed()
    },
    async installPrevious(version, unsavedWork, confirmOthers = false) {
      if (!rollbackAllowed(channel())) return { ok: false, blockers: [], view: view() }
      const ver = typeof version === 'string' ? version.replace(/^v/, '').trim() : ''
      if (!ver || !belongsTo('development', ver)) return { ok: false, blockers: [], view: view() }
      if (ver === d.version.replace(/^v/, '')) return { ok: false, blockers: [], view: view() }
      // FIX-REVIEW-1.6.9 cp3: only a build on the fetched Development list may be installed (an empty list refuses),
      // and what is offered/downloaded comes from that listed build, not from the renderer's string.
      const build = previousBuilds.find((b) => b.version.replace(/^v/, '').trim() === ver)
      if (!build) return { ok: false, blockers: [], view: view() }
      if (status.state === 'downloading') return { ok: false, blockers: [], view: view() }
      const resolved = build.version.replace(/^v/, '').trim()
      const target: AvailableUpdate = {
        version: resolved,
        ...(build.name ? { name: build.name } : {}),
        ...(build.publishedAt ? { date: build.publishedAt } : {}),
        notes: `Explicit rollback to ${resolved} (never automatic).`
      }
      offered = target
      status = { state: 'available', ...target }
      changed()
      const afterDownload = await this.download()
      if (afterDownload.status.state !== 'downloaded') return { ok: false, blockers: [], view: afterDownload }
      return this.install(unsavedWork, confirmOthers)
    },
    async whatsNew() {
      // Locked data: nothing is read or recorded (it appears after unlocking; protected content is never unlocked for this).
      const saved = await d.loadPrefs().catch(() => null)
      if (!saved) return null
      prefs = saved
      const plan = whatsNewPlan(prefs, d.version, settings().whatsNew)
      if (plan.record) await persist({ seenVersion: plan.record })
      return plan.show
    },
    async snooze() {
      if (status.state !== 'available') return view()
      await persist({ snoozeUntil: d.now() + SNOOZE_MS, snoozeVersion: status.version })
      return changed()
    },
    async autoTick() {
      try {
        const saved = await d.loadPrefs().catch(() => null)
        if (!saved) return
        prefs = saved
        if (!settings().auto || running || !checkDue(prefs.nextCheckAt, d.now())) return
        const after = await check()
        // Optional background download (off by default); a download already running or finished is left alone.
        if (after.status.state === 'available' && settings().autoDownload) void this.download()
      } catch {
        // Automatic checks fail quietly; the state shows in About / Updates.
      }
    }
  }
}
