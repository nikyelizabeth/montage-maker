import {
  autoCheckDefault,
  checkDue,
  RELEASES_URL,
  statusFromError,
  statusFromResult,
  updateChannel,
  type BuildChannel,
  type CheckResultLike,
  type UpdatePrefs,
  type UpdatesView,
  type UpdateStatus
} from '../shared/updates'

/** The part of electron-updater's `autoUpdater` used for checking (install comes later, spec 31 part 2). */
export interface UpdaterLike {
  checkForUpdates(): Promise<CheckResultLike | null>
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
}

export interface UpdateChecker {
  view(): UpdatesView
  /** Reads the saved preference and last check (call after unlocking). */
  load(): Promise<UpdatesView>
  check(): Promise<UpdatesView>
  setAuto(on: boolean): Promise<UpdatesView>
  /** Runs an automatic check when the preference is on and one is due; never throws. */
  autoTick(): Promise<void>
}

/** Update checking for the About / Updates area. Checks run in the main process and never block the editor. */
export function createUpdateChecker(d: CheckerDeps): UpdateChecker {
  const channel = updateChannel(d.build)
  let prefs: UpdatePrefs = {}
  let status: UpdateStatus = { state: 'idle' }
  let running: Promise<UpdatesView> | null = null
  let lastAttempt: number | undefined

  const view = (): UpdatesView => ({
    version: d.version,
    build: d.build,
    channel,
    packaged: d.packaged,
    signed: false,
    auto: prefs.auto ?? autoCheckDefault(d.build),
    lastCheck: prefs.lastCheck ?? null,
    status,
    releasesUrl: RELEASES_URL
  })
  const changed = (): UpdatesView => {
    const v = view()
    d.onChange(v)
    return v
  }

  const load = async (): Promise<UpdatesView> => {
    const saved = await d.loadPrefs().catch(() => null)
    if (saved) prefs = saved
    return view()
  }

  const run = async (): Promise<UpdatesView> => {
    lastAttempt = d.now()
    status = { state: 'checking' }
    changed()
    let answered = false
    try {
      const result = await d.updater().checkForUpdates()
      status = statusFromResult(channel, result)
      answered = result !== null
    } catch (err) {
      status = statusFromError(err)
      // "No releases yet" is still an answer from the release source.
      answered = status.state === 'unable' && status.reason === 'noReleases'
    }
    if (answered) await persist({ lastCheck: d.now() })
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

  return {
    view,
    load,
    check,
    async setAuto(on) {
      await persist({ auto: on })
      return changed()
    },
    async autoTick() {
      try {
        const saved = await d.loadPrefs().catch(() => null)
        if (!saved) return
        prefs = saved
        if (!view().auto || running || !checkDue(lastAttempt, d.now())) return
        await check()
      } catch {
        // Automatic checks fail quietly; the state shows in About / Updates.
      }
    }
  }
}
