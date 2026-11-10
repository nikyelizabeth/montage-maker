import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { autoUpdater, CancellationToken } from 'electron-updater'
import { CHANNEL } from './channel'
import { getDataKey, isEncrypted } from './security'
import { readAppJson, writeAppJson } from './storage'
import { createUpdateChecker, type UpdateChecker, type UpdaterLike } from './updateCheck'
import { cleanPrefs, installKind, isLocalTestFeed, RELEASE_SOURCE, updateChannel, updateNoticeOnly, type UpdatesView } from '../shared/updates'

/**
 * electron-updater set up so nothing downloads or installs by itself: the user chooses Download, then Restart to install.
 * electron-updater checks the download's sha512 against the release's latest.yml and discards a file that doesn't match.
 * The GitHub provider reads public release pages; no token, and nothing about the user's data is sent.
 */
function makeUpdater(): UpdaterLike {
  const channel = updateChannel(CHANNEL)
  const u = autoUpdater
  u.logger = null
  u.autoDownload = false
  u.autoInstallOnAppQuit = false
  u.setFeedURL({ ...RELEASE_SOURCE, channel })
  u.channel = channel
  // Setting a channel allows downgrades; an older or equal published version is never offered.
  u.allowDowngrade = false
  // The preview channel's releases are prereleases (1.3.0-preview.1); stable follows "latest" releases only.
  u.allowPrerelease = channel === 'preview'
  // A build run from a development folder doesn't check unless asked to (test runs of the update states).
  if (!app.isPackaged && process.env['MM_UPDATE_DEV_CHECK'] === '1') {
    u.forceDevUpdateConfig = true
    // Test runs only: a local feed on this machine instead of the release repository (never used by an installed build).
    const local = process.env['MM_UPDATE_FEED_URL']
    if (isLocalTestFeed(local, app.isPackaged)) {
      u.setFeedURL({ provider: 'generic', url: local, channel })
      u.channel = channel
      // An unpackaged app has no app-update.yml; the downloader needs one for its cache folder name (inside the test data folder).
      const cfg = path.join(app.getPath('userData'), 'dev-app-update.yml')
      writeFileSync(cfg, `provider: generic\nurl: ${local}\nupdaterCacheDirName: montage-maker-dev-updater-test\n`)
      ;(u as unknown as { updateConfigPath: string }).updateConfigPath = cfg
    }
  }
  return u as unknown as UpdaterLike
}

let checker: UpdateChecker | null = null
let timer: NodeJS.Timeout | null = null

export interface UpdateHooks {
  onChange: (v: UpdatesView) => void
  work: () => { jobsRunning: boolean; libraryBusy: boolean }
  beforeInstall: () => Promise<void>
  others?: () => Promise<{ count: number; jobsRunning: number }>
  closeOthers?: () => Promise<unknown>
  shutDown?: () => Promise<void>
  acquireOwner?: () => Promise<{ release(): Promise<void> } | null>
}

export function initUpdates(h: UpdateHooks): UpdateChecker {
  let updater: UpdaterLike | null = null
  checker = createUpdateChecker({
    build: CHANNEL,
    version: app.getVersion(),
    packaged: app.isPackaged,
    noticeOnly: app.isPackaged && updateNoticeOnly(installKind(process.platform, process.env, process.execPath)),
    updater: () => (updater ??= makeUpdater()),
    loadPrefs: async () => (isEncrypted() && !getDataKey() ? null : cleanPrefs(await readAppJson('updates').catch(() => null))),
    savePrefs: (p) => writeAppJson('updates', p),
    now: () => Date.now(),
    onChange: h.onChange,
    newCancel: () => new CancellationToken(),
    work: h.work,
    beforeInstall: h.beforeInstall,
    others: h.others,
    closeOthers: h.closeOthers,
    shutDown: h.shutDown,
    acquireOwner: h.acquireOwner
  })
  return checker
}

/**
 * Automatic checks: shortly after start-up (or unlocking), then a light once-a-minute tick. The tick itself does
 * nothing unless the saved "next check" time has passed (30 minutes by default, longer while checks fail), and that
 * time is shared by every profile, so one check serves them all. Only this single timer in the main process checks.
 */
export function startAutoChecks(): void {
  if (!checker || timer) return
  const c = checker
  setTimeout(() => void c.autoTick(), 15_000).unref()
  timer = setInterval(() => void c.autoTick(), 60 * 1000)
  timer.unref()
}
