import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
// electron-updater is CJS; default import keeps Node test runners and the Electron bundle happy.
import electronUpdater from 'electron-updater'
const { autoUpdater, CancellationToken } = electronUpdater
import { CHANNEL } from './channel'
import { getDataKeyHandle, isEncrypted } from './security'
import { readAppJson, writeAppJson } from './storage'
import {
  createUpdateChecker,
  resolveBuildSha,
  type UpdateChecker,
  type UpdaterLike
} from './updateCheck'
import {
  cleanPrefs,
  installKind,
  isLocalTestFeed,
  RELEASE_SOURCE,
  updateChannel,
  updateNoticeOnly,
  type BuildChannel,
  type FeedPreference,
  type InstallResult,
  type PublishedBuild,
  type UpdateChannel,
  type UpdatesView
} from '../shared/updates'

/** Mutable electron-updater fields refreshed when the feed preference changes. */
export interface FeedConfigurable {
  setFeedURL(cfg: Record<string, unknown>): void
  channel: string
  allowPrerelease: boolean
  allowDowngrade: boolean
}

/**
 * Apply feed → channel, feed URL, allowPrerelease, allowDowngrade.
 * Downgrade is armed only for Development feed + explicit installPrevious (never for normal checks).
 */
export function applyUpdaterFeed(
  u: FeedConfigurable,
  opts: {
    build: BuildChannel
    feed: FeedPreference
    /** True only while an explicit rollback installPrevious is running. */
    allowDowngrade?: boolean
    packaged?: boolean
    localFeedUrl?: string
  }
): UpdateChannel {
  const channel = updateChannel(opts.build, opts.feed)
  u.channel = channel
  u.allowPrerelease = channel === 'preview' || channel === 'development'
  // Never leave allowDowngrade on for ordinary checks — only Development + explicit rollback.
  u.allowDowngrade = opts.allowDowngrade === true && channel === 'development'
  if (isLocalTestFeed(opts.localFeedUrl, opts.packaged === true)) {
    u.setFeedURL({ provider: 'generic', url: opts.localFeedUrl, channel })
  } else {
    u.setFeedURL({ ...RELEASE_SOURCE, channel })
  }
  return channel
}

/**
 * List published releases from the releases repo (no token). Private-repo 404 / network errors → [].
 * Caller filters with listPreviousBuilds (≤10 development-feed entries).
 */
export async function fetchGitHubPreviousBuilds(
  source: { owner: string; repo: string } = RELEASE_SOURCE,
  fetchImpl: typeof fetch = fetch
): Promise<PublishedBuild[]> {
  const url = `https://api.github.com/repos/${source.owner}/${source.repo}/releases?per_page=30`
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Montage-Mirage'
      }
    })
    if (!res.ok) return []
    const data: unknown = await res.json()
    if (!Array.isArray(data)) return []
    const out: PublishedBuild[] = []
    for (const row of data) {
      if (!row || typeof row !== 'object') continue
      const r = row as Record<string, unknown>
      if (r.draft === true) continue
      const tag = typeof r.tag_name === 'string' ? r.tag_name.replace(/^v/, '').trim() : ''
      if (!tag) continue
      out.push({
        version: tag,
        ...(typeof r.name === 'string' && r.name ? { name: r.name.slice(0, 200) } : {}),
        ...(typeof r.published_at === 'string' ? { publishedAt: r.published_at } : {}),
        ...(typeof r.html_url === 'string' ? { url: r.html_url } : {})
      })
    }
    return out
  } catch {
    return []
  }
}

/** IPC argument shaping for updates:installPrevious (main handler + unit tests). */
export function invokeInstallPrevious(
  checker: Pick<UpdateChecker, 'installPrevious'>,
  version: unknown,
  unsaved: unknown,
  confirmOthers: unknown
): Promise<InstallResult> {
  return checker.installPrevious(typeof version === 'string' ? version : '', unsaved !== false, confirmOthers === true)
}

/**
 * Keep the live updater's channel / feed URL / allow* flags in sync with checker settings,
 * and arm allowDowngrade only around installPrevious.
 */
export function attachLiveFeed(
  checker: UpdateChecker,
  opts: {
    sync: (allowDowngrade: boolean) => void
  }
): UpdateChecker {
  return {
    ...checker,
    async load() {
      const v = await checker.load()
      opts.sync(false)
      return v
    },
    async setSettings(patch) {
      const before = checker.view().settings.feed
      const v = await checker.setSettings(patch)
      if (v.settings.feed !== before) opts.sync(false)
      return v
    },
    async installPrevious(version, unsavedWork, confirmOthers = false) {
      opts.sync(true)
      try {
        return await checker.installPrevious(version, unsavedWork, confirmOthers)
      } finally {
        opts.sync(false)
      }
    }
  }
}

/**
 * electron-updater set up so nothing downloads or installs by itself: the user chooses Download, then Restart to install.
 * electron-updater checks the download's sha512 against the release's latest.yml and discards a file that doesn't match.
 * The GitHub provider reads public release pages; no token, and nothing about the user's data is sent.
 */
function makeUpdater(): UpdaterLike & FeedConfigurable {
  const u = autoUpdater
  u.logger = null
  u.autoDownload = false
  u.autoInstallOnAppQuit = false
  // Initial Stable-private feed; attachLiveFeed / ensureUpdater refresh from settings.feed.
  applyUpdaterFeed(u as unknown as FeedConfigurable, { build: CHANNEL, feed: 'stablePrivate', packaged: app.isPackaged })
  // A build run from a development folder doesn't check unless asked to (test runs of the update states).
  if (!app.isPackaged && process.env['MM_UPDATE_DEV_CHECK'] === '1') {
    u.forceDevUpdateConfig = true
    const local = process.env['MM_UPDATE_FEED_URL']
    if (isLocalTestFeed(local, app.isPackaged)) {
      // An unpackaged app has no app-update.yml; the downloader needs one for its cache folder name (inside the test data folder).
      const cfg = path.join(app.getPath('userData'), 'dev-app-update.yml')
      writeFileSync(cfg, `provider: generic\nurl: ${local}\nupdaterCacheDirName: montage-maker-dev-updater-test\n`)
      ;(u as unknown as { updateConfigPath: string }).updateConfigPath = cfg
      applyUpdaterFeed(u as unknown as FeedConfigurable, {
        build: CHANNEL,
        feed: 'stablePrivate',
        packaged: app.isPackaged,
        localFeedUrl: local
      })
    }
  }
  return u as unknown as UpdaterLike & FeedConfigurable
}

/** True when CI signed + notarized this mac build (it packs `out/mac-signed`); unsigned builds only show a notice. */
function macBuildSigned(): boolean {
  return process.platform === 'darwin' && existsSync(path.join(app.getAppPath(), 'out', 'mac-signed'))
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
  let updater: (UpdaterLike & FeedConfigurable) | null = null
  let liveRef: UpdateChecker | null = null
  let downgradeArmed = false

  const syncFeed = (allowDowngrade: boolean): void => {
    downgradeArmed = allowDowngrade
    if (!updater) return
    applyUpdaterFeed(updater, {
      build: CHANNEL,
      feed: liveRef?.view().settings.feed ?? 'stablePrivate',
      allowDowngrade: downgradeArmed,
      packaged: app.isPackaged,
      localFeedUrl: process.env['MM_UPDATE_FEED_URL']
    })
  }

  const ensureUpdater = (): UpdaterLike & FeedConfigurable => {
    updater ??= makeUpdater()
    applyUpdaterFeed(updater, {
      build: CHANNEL,
      feed: liveRef?.view().settings.feed ?? 'stablePrivate',
      allowDowngrade: downgradeArmed,
      packaged: app.isPackaged,
      localFeedUrl: process.env['MM_UPDATE_FEED_URL']
    })
    return updater
  }

  const inner = createUpdateChecker({
    build: CHANNEL,
    version: app.getVersion(),
    packaged: app.isPackaged,
    noticeOnly: app.isPackaged && updateNoticeOnly(installKind(process.platform, process.env, process.execPath, macBuildSigned())),
    updater: ensureUpdater,
    loadPrefs: async () => (isEncrypted() && !getDataKeyHandle() ? null : cleanPrefs(await readAppJson('updates').catch(() => null))),
    savePrefs: (p) => writeAppJson('updates', p),
    now: () => Date.now(),
    onChange: h.onChange,
    newCancel: () => new CancellationToken(),
    work: h.work,
    beforeInstall: h.beforeInstall,
    others: h.others,
    closeOthers: h.closeOthers,
    shutDown: h.shutDown,
    acquireOwner: h.acquireOwner,
    buildSha: resolveBuildSha({
      packaged: app.isPackaged,
      appPath: app.getAppPath(),
      resourcesPath: typeof process.resourcesPath === 'string' ? process.resourcesPath : undefined
    }),
    loadPreviousBuilds: () => fetchGitHubPreviousBuilds()
  })

  checker = attachLiveFeed(inner, { sync: syncFeed })
  liveRef = checker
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
