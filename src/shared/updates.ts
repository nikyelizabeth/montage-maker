/**
 * Update checking (spec 31): release source, channels, and how the updater's answers and errors are shown.
 * Pure functions so they can be tested without Electron or the network.
 */

/**
 * Where releases are published: a public GitHub repository holding only installers and notes (decisions D12).
 * No access token is used or needed. `package.json` → `build.publish` must name the same repository.
 */
export const RELEASE_SOURCE = { provider: 'github', owner: 'nikyelizabeth', repo: 'montage-maker-releases' } as const

/**
 * Update sources are HTTPS only (the GitHub provider above). The one exception is a local test feed on this machine
 * (http://127.0.0.1), accepted only by a build run from a development folder, never by an installed build.
 */
export const isLocalTestFeed = (url: string | undefined, packaged: boolean): url is string => !packaged && !!url && /^http:\/\/127\.0\.0\.1:\d+\//.test(url)

/**
 * Test-only: lets a check script answer the Save As dialog (which a script cannot click). Honoured only by a build run from a
 * development folder with MM_TEST_HOOKS=1, and only for a *.montage.json path; an installed build always shows the real dialog.
 */
export const testSaveAsPath = (env: Record<string, string | undefined>, packaged: boolean): string | null => {
  if (packaged || env['MM_TEST_HOOKS'] !== '1') return null
  const p = env['MM_TEST_SAVEAS_PATH']
  // ':cancel' answers the dialog as if the user cancelled it.
  return p && (p === ':cancel' || /\.montage\.json$/i.test(p)) ? p : null
}

export const RELEASES_URL =`https://github.com/${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}/releases`

export type BuildChannel = 'stable' | 'dev'
/**
 * Update channel names as electron-updater / our filters use them:
 * - `latest` = Stable private (milestone only)
 * - `preview` = separate "Montage Maker Dev" identity (x.y.z-preview.N only)
 * - `development` = private DEV BUILD feed (milestones + x.y.z-dev.N)
 */
export type UpdateChannel = 'latest' | 'preview' | 'development'

/**
 * Owner-facing feed preference on shared-identity builds (same appId as milestone).
 * Separate from BuildChannel: private-dev installers still use `stable` identity / user data.
 */
export type FeedPreference = 'stablePrivate' | 'development'

/**
 * Stable builds follow `latest` unless the user chose the Development feed; the development identity
 * ("Montage Maker Dev", its own app id and data) follows `preview`.
 */
export const updateChannel = (build: BuildChannel, feed: FeedPreference = 'stablePrivate'): UpdateChannel => {
  if (build === 'dev') return 'preview'
  return feed === 'development' ? 'development' : 'latest'
}

/**
 * Automatic checking is on by default for stable builds only. Development builds are made locally from
 * `develop` and run as test instances; they check only when asked (or when the preference is turned on).
 */
export const autoCheckDefault = (build: BuildChannel): boolean => build === 'stable'

/** Labels for Settings → Updates. */
export const FEED_LABEL: Record<FeedPreference, string> = {
  stablePrivate: 'Stable private (milestones only)',
  development: 'Development (milestones + private-dev builds)'
}

/** Requirements 2026-11-03 §1: check shortly after start-up and every 30 minutes by default. */
export const DEFAULT_INTERVAL_MIN = 30
export const CHECK_INTERVAL_MS = DEFAULT_INTERVAL_MIN * 60 * 1000
/** Interval choices offered in Preferences → Updates (minutes). */
export const INTERVAL_CHOICES = [15, 30, 60, 180, 360, 1440] as const
/** After repeated failures the wait doubles up to this cap (6 hours). */
export const BACKOFF_CAP_MS = 6 * 60 * 60 * 1000
/** "Remind me later" hides the notice for this long (or until a newer version is published). */
export const SNOOZE_MS = 24 * 60 * 60 * 1000

export type UnableReason = 'offline' | 'rateLimit' | 'noReleases' | 'malformed' | 'notInstalled' | 'downloadFailed' | 'checksum' | 'error'

export interface AvailableUpdate {
  version: string
  name?: string
  date?: string
  notes: string
}

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'upToDate'; latest?: string }
  | ({ state: 'available' } & AvailableUpdate)
  | { state: 'downloading'; version: string; percent: number; transferred: number; total: number }
  | { state: 'downloaded'; version: string }
  | { state: 'unable'; reason: UnableReason; message: string }

/** Why an install (restart) must wait. The user resolves each one first; nothing is closed or discarded for them. */
export type InstallBlocker = 'jobs' | 'library' | 'unsaved' | 'otherUnsaved'

export interface InstallContext {
  /** An export, copy or other job is running. */
  jobsRunning: boolean
  /** The Library is importing or moving files (its protected area may be unlocked and in use). */
  libraryBusy: boolean
  /** The open project has changes that aren't saved to its file. */
  unsavedWork: boolean
  /** Another profile's window has a project with unsaved changes (requirements §6: each profile saves or is told). */
  othersUnsaved?: boolean
}

export function installBlockers(c: InstallContext): InstallBlocker[] {
  const out: InstallBlocker[] = []
  if (c.jobsRunning) out.push('jobs')
  if (c.libraryBusy) out.push('library')
  if (c.unsavedWork) out.push('unsaved')
  if (c.othersUnsaved) out.push('otherUnsaved')
  return out
}

export const BLOCKER_TEXT: Record<InstallBlocker, string> = {
  jobs: 'A job is running (an export, conversion or enhancement). Wait for it to finish, or pause or cancel it, then try again.',
  library: 'The Library is importing or moving files. Wait for that to finish, then try again.',
  unsaved: 'The open project has unsaved changes. Save it first, then try again.',
  otherUnsaved: 'Another profile has a project with unsaved changes. Switch to that window and save it, then try again.'
}

/** What the "Save your project before updating?" dialog says (requirements §4, word for word). */
export const SAVE_DIALOG = {
  title: 'Save your project before updating?',
  text: 'Montage Mirage needs to restart to install the update.',
  save: 'Save Project & Update',
  cancel: 'Cancel',
  saveAs: 'Save As…',
  discard: 'Update Without Saving…',
  /** The second confirmation behind "Update Without Saving…". */
  discardTitle: 'Update without saving?',
  discardText:
    'Your unsaved changes may be lost. A recovery copy is kept where possible, but it is not a substitute for saving. Running jobs and security protections still block the update.',
  discardConfirm: 'Update Without Saving',
  discardBack: 'Go Back'
} as const

/** Enter chooses the primary, safe action; Escape cancels. Nothing here ever maps to discarding work. */
export function saveDialogKey(key: string): 'save' | 'cancel' | null {
  return key === 'Enter' ? 'save' : key === 'Escape' ? 'cancel' : null
}

/** Same rule for the second confirmation: Enter and Escape both go back; only a click confirms. */
export const discardDialogKey = (key: string): 'back' | null => (key === 'Enter' || key === 'Escape' ? 'back' : null)

/** What choosing "install" does first: nothing to save, ask (the dialog), or save quietly (the preference is on). */
export function savePlan(unsaved: boolean, autoSave: boolean): 'none' | 'ask' | 'auto' {
  return !unsaved ? 'none' : autoSave ? 'auto' : 'ask'
}

/** A project with a file (that may be written) is saved in place; otherwise Save As asks where. */
export const saveMethod = (filePath: string | null, readOnly: boolean): 'save' | 'saveAs' => (filePath && !readOnly ? 'save' : 'saveAs')

export interface InstallResult {
  ok: boolean
  blockers: InstallBlocker[]
  view: UpdatesView
  /** Other profile processes that would be closed (count only, never names); set only when there are some. */
  others?: { count: number; jobsRunning: number; unsaved?: number }
}

/**
 * How this copy was installed (PQ-5). Only Windows installers and Linux AppImages can replace themselves.
 * A Linux .deb is owned by the system package manager, so it only shows a notice with a link to the download page.
 * `APPIMAGE` is set by the AppImage runtime; a .deb installs under /opt/<productName>/.
 */
export type InstallKind = 'installer' | 'appimage' | 'deb' | 'linux-unpacked' | 'mac-unsigned'
/**
 * `macSigned` is true only for a build signed + notarized in CI (marker file packed by release-platforms.yml); an unsigned
 * mac build cannot use Squirrel.Mac, so it only shows an "update available" notice and the download link.
 */
export function installKind(
  platform: string,
  env: Record<string, string | undefined>,
  execPath = '',
  macSigned = false
): InstallKind {
  if (platform === 'darwin') return macSigned ? 'installer' : 'mac-unsigned'
  if (platform !== 'linux') return 'installer'
  if (env['APPIMAGE']) return 'appimage'
  if (execPath.startsWith('/opt/Montage Maker/')) return 'deb'
  return 'linux-unpacked'
}
/** True when the app may only tell the user about an update (no in-app download or install). */
export const updateNoticeOnly = (kind: InstallKind): boolean => kind === 'deb' || kind === 'linux-unpacked' || kind === 'mac-unsigned'

/** What the About / Updates area shows. */
export interface UpdatesView {
  /** The update can only be announced here (Linux .deb): show the download-page link instead of Download. */
  noticeOnly?: boolean
  version: string
  build: BuildChannel
  channel: UpdateChannel
  /** False when running from a development folder rather than an installed build. */
  packaged: boolean
  /** Builds are not code-signed yet (decisions D12: signing before commercial release). */
  signed: false
  /** The effective Preferences → Updates values (defaults filled in). */
  settings: UpdateSettings
  /** Stable builds only ever offer published stable releases; shown as a locked "on" line. */
  stableOnly: boolean
  /** The notice for the offered version was postponed with "Remind me later". */
  snoozed: boolean
  /** The downloaded update installs when Montage Maker is closed (the preference, or "Install When I Close" for this update). */
  closeInstall: boolean
  /** The downloaded version's install-on-close was skipped at the last close (a job, the Library or unsaved work was still active). */
  closeSkipped: boolean
  /** When a check last got an answer from the release source (ms since epoch). */
  lastCheck: number | null
  /** When the next automatic check is due (after backoff, if checks are failing); null when automatic checks are off. */
  nextCheck: number | null
  status: UpdateStatus
  releasesUrl: string
  /** Git sha embedded at package time for private-dev / About (optional until main fills it). */
  buildSha?: string | null
  /** Previous Development-feed builds for explicit rollback (newest first, ≤10). */
  previousBuilds?: PublishedBuild[]
}

/** Preferences → Updates (requirements §9). */
export interface UpdateSettings {
  /** Automatically check for updates (default on for Stable builds). */
  auto: boolean
  /** Minutes between automatic checks. */
  intervalMin: number
  /** Download an available update in the background without asking (default off). */
  autoDownload: boolean
  /** Save the open project before installing (default off; used by the save-before-update step). */
  autoSave: boolean
  /** Install a downloaded update when the app is closed normally (default off). */
  installOnClose: boolean
  /** Show the in-app update notice (default on). */
  notify: boolean
  /** Show What's New after updating (default on). */
  whatsNew: boolean
  /**
   * Shared-identity feed: Stable private vs Development. Ignored for the separate Dev identity (`preview`).
   * Default Stable private so milestone users are never offered private-dev builds unless they opt in.
   */
  feed: FeedPreference
  /**
   * Prefer a separate user-data folder for private-dev experiments (owner requirement A).
   * Forced on when a build is marked Schema-risk: yes.
   */
  isolatedDevProfile: boolean
}

export const defaultSettings = (build: BuildChannel): UpdateSettings => ({
  auto: autoCheckDefault(build),
  intervalMin: DEFAULT_INTERVAL_MIN,
  autoDownload: false,
  autoSave: false,
  installOnClose: false,
  notify: true,
  whatsNew: true,
  feed: 'stablePrivate',
  isolatedDevProfile: false
})

/** Saved between runs (the `updates` app file): no Library contents, keys or project data. */
export interface UpdatePrefs extends Partial<UpdateSettings> {
  lastCheck?: number
  /** The next automatic check is not due before this (shared by every profile, so they do not each check). */
  nextCheckAt?: number
  /** "Remind me later": the notice for `snoozeVersion` stays hidden until this time. */
  snoozeUntil?: number
  snoozeVersion?: string
  /** The newest installed version whose What's New was already handled (shown, or recorded without showing). */
  seenVersion?: string
  /** Release notes of the version last downloaded, kept so they can be shown after it is installed (requirements §10). */
  pendingNotes?: { version: string; notes: string }
  /** The version whose install-on-close was skipped at the last close because work was still unresolved (shown next start). */
  closeSkipped?: string
}

/** What the first start of an installed version does (requirements 2026-11-03 §10). */
export interface WhatsNew {
  version: string
  notes: string
}

/**
 * Once per newly installed version: nothing on the very first run of a fresh install (nothing to compare with), nothing
 * when the version is the one already handled or older, otherwise the screen appears if the setting is on. Either way
 * the version is recorded, so a version is never announced twice.
 */
export function whatsNewPlan(prefs: UpdatePrefs, current: string, show: boolean): { show: WhatsNew | null; record: string | null } {
  if (prefs.seenVersion === current) return { show: null, record: null }
  if (!prefs.seenVersion) return { show: null, record: current }
  if (!(compareVersions(current, prefs.seenVersion) > 0)) return { show: null, record: null }
  if (!show) return { show: null, record: current }
  const notes = prefs.pendingNotes && compareVersions(prefs.pendingNotes.version, current) === 0 ? prefs.pendingNotes.notes : ''
  return { show: { version: current, notes }, record: current }
}

const BOOLEAN_KEYS = ['auto', 'autoDownload', 'autoSave', 'installOnClose', 'notify', 'whatsNew', 'isolatedDevProfile'] as const

/** Old files (`auto`, `lastCheck` only) stay valid: missing values take their defaults. */
export function cleanPrefs(raw: unknown): UpdatePrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: UpdatePrefs = {}
  for (const k of BOOLEAN_KEYS) if (typeof r[k] === 'boolean') out[k] = r[k] as boolean
  if ((INTERVAL_CHOICES as readonly number[]).includes(r.intervalMin as number)) out.intervalMin = r.intervalMin as number
  if (r.feed === 'stablePrivate' || r.feed === 'development') out.feed = r.feed
  const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
  if (time(r.lastCheck)) out.lastCheck = r.lastCheck
  if (time(r.nextCheckAt)) out.nextCheckAt = r.nextCheckAt
  if (time(r.snoozeUntil) && typeof r.snoozeVersion === 'string' && r.snoozeVersion.length <= 64) {
    out.snoozeUntil = r.snoozeUntil
    out.snoozeVersion = r.snoozeVersion
  }
  if (typeof r.seenVersion === 'string' && r.seenVersion.length <= 64 && prereleaseTag(r.seenVersion) !== undefined) out.seenVersion = r.seenVersion
  if (typeof r.closeSkipped === 'string' && r.closeSkipped.length <= 64 && prereleaseTag(r.closeSkipped) !== undefined) out.closeSkipped = r.closeSkipped
  const pn = r.pendingNotes as { version?: unknown; notes?: unknown } | undefined
  if (pn && typeof pn.version === 'string' && pn.version.length <= 64 && typeof pn.notes === 'string') out.pendingNotes = { version: pn.version, notes: pn.notes.slice(0, 20_000) }
  return out
}

export function resolveSettings(build: BuildChannel, prefs: UpdatePrefs): UpdateSettings {
  const d = defaultSettings(build)
  return {
    auto: prefs.auto ?? d.auto,
    intervalMin: prefs.intervalMin ?? d.intervalMin,
    autoDownload: prefs.autoDownload ?? d.autoDownload,
    autoSave: prefs.autoSave ?? d.autoSave,
    installOnClose: prefs.installOnClose ?? d.installOnClose,
    notify: prefs.notify ?? d.notify,
    whatsNew: prefs.whatsNew ?? d.whatsNew,
    feed: prefs.feed ?? d.feed,
    isolatedDevProfile: prefs.isolatedDevProfile ?? d.isolatedDevProfile
  }
}

/**
 * Isolated-dev-profile policy (owner requirement A). Schema-risk builds force the separate profile on;
 * otherwise the saved preference is used.
 */
export function resolveIsolatedDevProfile(opts: {
  schemaRisk: boolean
  preference: boolean
}): { forced: boolean; enabled: boolean; reason: string } {
  if (opts.schemaRisk) return { forced: true, enabled: true, reason: 'Schema-risk: yes — separate development profile is required.' }
  return {
    forced: false,
    enabled: opts.preference,
    reason: opts.preference ? 'Owner enabled a separate development profile.' : 'Sharing the stable profile (default).'
  }
}

/**
 * How long to wait before the next automatic check. After a success: the chosen interval. After failures the wait
 * doubles each time up to 6 hours, and never ends before a rate limit's own reset time (`retryAfterMs`) when known.
 */
export function nextDelayMs(intervalMin: number, failures: number, retryAfterMs = 0): number {
  const base = intervalMin * 60_000
  const backoff = failures > 0 ? Math.min(BACKOFF_CAP_MS, base * 2 ** Math.min(failures, 16)) : base
  return Math.min(BACKOFF_CAP_MS, Math.max(backoff, retryAfterMs))
}

/** When a rate-limited or throttled answer says to try again (Retry-After seconds or a rate-limit reset time); 0 if unknown. */
export function retryAfterMs(err: unknown, now: number): number {
  const h = (err && typeof err === 'object' ? (err as { headers?: unknown }).headers : null) as Record<string, unknown> | null
  if (!h || typeof h !== 'object') return 0
  const get = (k: string): number => {
    const v = h[k] ?? h[k.toLowerCase()]
    const n = Number(Array.isArray(v) ? v[0] : v)
    return Number.isFinite(n) && n >= 0 ? n : NaN
  }
  const retry = get('retry-after')
  if (!Number.isNaN(retry)) return retry * 1000
  const reset = get('x-ratelimit-reset')
  if (!Number.isNaN(reset) && String(h['x-ratelimit-remaining'] ?? '1') === '0') return Math.max(0, reset * 1000 - now)
  return 0
}

/** An automatic check is due when the saved "not before" time has passed (or was never set, or the clock moved far back). */
export function checkDue(nextCheckAt: number | undefined, now: number): boolean {
  return nextCheckAt === undefined || now >= nextCheckAt || nextCheckAt - now > BACKOFF_CAP_MS
}

/** The notice for `version` is hidden while a "Remind me later" for that exact version is running. */
export function isSnoozed(prefs: UpdatePrefs, version: string, now: number): boolean {
  return prefs.snoozeVersion === version && typeof prefs.snoozeUntil === 'number' && now < prefs.snoozeUntil && prefs.snoozeUntil - now <= SNOOZE_MS
}

/** A short summary of release notes for the notice: the first few lines, cut at a word. */
export function notesSummary(notes: string, maxLines = 5, maxChars = 280): string {
  const lines = notes.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, maxLines)
  const text = lines.join('\n')
  if (text.length <= maxChars && lines.length === notes.split('\n').filter((l) => l.trim()).length) return text
  const cut = text.slice(0, maxChars)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'), 40))}…`
}

const VERSION_PARTS = /^v?(\d+)\.(\d+)\.(\d+)/

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/

/** Full prerelease string (`dev.2` in `1.6.9-dev.2`), null for a release, undefined if not a version. */
export function prerelease(version: unknown): string | null | undefined {
  if (typeof version !== 'string') return undefined
  const m = SEMVER.exec(version.trim())
  if (!m) return undefined
  return m[4] ?? null
}

/** The first prerelease identifier (`preview` in `1.3.0-preview.2`), null for a release, undefined if not a version. */
export function prereleaseTag(version: unknown): string | null | undefined {
  const full = prerelease(version)
  if (full === undefined) return undefined
  return full === null ? null : full.split('.')[0]
}

/** Semver prerelease comparison (numeric identifiers by number; otherwise lexical). */
function comparePrereleaseIds(a: string | null, b: string | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  const pa = a.split('.')
  const pb = b.split('.')
  const n = Math.max(pa.length, pb.length)
  for (let i = 0; i < n; i++) {
    const x = pa[i]
    const y = pb[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    const nx = /^\d+$/.test(x)
    const ny = /^\d+$/.test(y)
    if (nx && ny) {
      const d = Number(x) - Number(y)
      if (d) return d
    } else if (nx !== ny) return nx ? -1 : 1
    else if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

/** Compares two release versions numerically (major.minor.patch); a prerelease sorts before its release. NaN if either is not a version. */
export function compareVersions(a: string, b: string): number {
  const pa = VERSION_PARTS.exec(a.trim())
  const pb = VERSION_PARTS.exec(b.trim())
  if (!pa || !pb) return NaN
  for (let i = 1; i <= 3; i++) if (pa[i] !== pb[i]) return Number(pa[i]) - Number(pb[i])
  return comparePrereleaseIds(prerelease(a) ?? null, prerelease(b) ?? null)
}

/** Whether a published version belongs to this channel (other channels' releases are ignored, not offered). */
export function belongsTo(channel: UpdateChannel, version: string): boolean {
  const tag = prereleaseTag(version)
  if (tag === undefined) return false
  if (channel === 'latest') return tag === null
  if (channel === 'preview') return tag === 'preview'
  // Development feed: milestones + private-dev builds (never the separate preview identity).
  return tag === null || tag === 'dev'
}

/** A published release entry used when listing rollback / previous builds. */
export interface PublishedBuild {
  version: string
  name?: string
  publishedAt?: string
  url?: string
}

/**
 * Last N builds on the Development feed that the owner may explicitly install (including older than current).
 * Newest first. Never includes preview-identity or draft-only names.
 */
export function listPreviousBuilds(releases: readonly PublishedBuild[], limit = 10): PublishedBuild[] {
  const out: PublishedBuild[] = []
  for (const r of releases) {
    if (!belongsTo('development', r.version)) continue
    out.push(r)
  }
  out.sort((a, b) => {
    const c = compareVersions(b.version, a.version)
    return Number.isNaN(c) ? 0 : c
  })
  return out.slice(0, Math.max(0, limit))
}

/** Explicit rollback is allowed only on the Development feed (never auto). */
export const rollbackAllowed = (channel: UpdateChannel): boolean => channel === 'development'

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' }

/** Release notes as plain text (GitHub sends HTML); never rendered as markup. */
export function notesText(notes: unknown): string {
  const one = (s: string): string =>
    s
      .replace(/<\s*(br|\/p|\/li|\/h\d)\s*\/?>/gi, '\n')
      .replace(/<\s*li[^>]*>/gi, '• ')
      .replace(/<[^>]*>/g, '')
      .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_m, e: string) => ENTITIES[e] ?? '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  if (typeof notes === 'string') return one(notes).slice(0, 20_000)
  if (Array.isArray(notes))
    return notes
      .filter((n) => n && typeof n === 'object')
      .map((n: { version?: unknown; note?: unknown }) => {
        const body = typeof n.note === 'string' ? one(n.note) : ''
        return typeof n.version === 'string' ? `${n.version}\n${body}`.trim() : body
      })
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 20_000)
  return ''
}

/** The parts of electron-updater's `UpdateCheckResult` used here. */
export interface CheckResultLike {
  isUpdateAvailable?: boolean
  updateInfo?: {
    version?: unknown
    releaseName?: unknown
    releaseNotes?: unknown
    releaseDate?: unknown
    /** Release flags, when the feed carries them (GitHub's own prerelease / draft flags). */
    prerelease?: unknown
    draft?: unknown
  }
}

/** Words in a release's name that mark it as unstable, whatever channel file it was published on. */
const UNSTABLE_NAME = /\b(alpha|beta|preview|pre-?release|rc\d*|release[- ]candidate|nightly|canary|draft|dev(?:elopment)?)\b/i

/**
 * Whether a published release may be offered to Stable users: a plain `major.minor.patch` version (no prerelease
 * part), not flagged prerelease or draft, and not named like an unstable build. Filtered by content, not channel name.
 */
export function isStableRelease(info: NonNullable<CheckResultLike['updateInfo']>): boolean {
  if (typeof info.version !== 'string' || prereleaseTag(info.version) !== null) return false
  if (info.prerelease === true || info.draft === true) return false
  if (typeof info.releaseName === 'string' && UNSTABLE_NAME.test(info.releaseName)) return false
  return true
}

/**
 * Maps a check's result. The comparison itself is the updater's (semver, downgrades off): it says whether the
 * published version is newer. A version from another channel, or one that isn't a valid version, isn't offered.
 */
export function statusFromResult(channel: UpdateChannel, result: CheckResultLike | null, current?: string): UpdateStatus {
  if (!result) return unable('notInstalled')
  const info = result.updateInfo
  const version = typeof info?.version === 'string' ? info.version : ''
  if (!version || prereleaseTag(version) === undefined) return unable('malformed')
  if (!belongsTo(channel, version)) return channel === 'preview' ? unable('noReleases') : { state: 'upToDate' }
  // Stable private users are only ever offered a stable release, whatever the updater believes about it.
  if (channel === 'latest' && info && !isStableRelease(info)) return { state: 'upToDate' }
  // Normal check never offers an older or equal version (rollback uses listPreviousBuilds + explicit install).
  if ((channel === 'latest' || channel === 'development') && current && !(compareVersions(version, current) > 0)) {
    return { state: 'upToDate', latest: version.replace(/^v/, '') }
  }
  if (!result.isUpdateAvailable) return { state: 'upToDate', latest: version.replace(/^v/, '') }
  return {
    state: 'available',
    version: version.replace(/^v/, ''),
    ...(typeof info?.releaseName === 'string' && info.releaseName ? { name: info.releaseName.slice(0, 200) } : {}),
    ...(typeof info?.releaseDate === 'string' ? { date: info.releaseDate } : {}),
    notes: notesText(info?.releaseNotes)
  }
}

export const UNABLE_TEXT: Record<UnableReason, string> = {
  offline: 'Unable to check: no internet connection (or the release site can’t be reached).',
  rateLimit: 'Unable to check right now: the release site is limiting requests. Try again later.',
  noReleases: 'No releases published yet for this channel.',
  malformed: 'Unable to check: the release information couldn’t be read.',
  notInstalled: 'Unable to check: this copy is running from a development folder, not an installed build.',
  downloadFailed: 'The update could not be downloaded. Your installed version is unchanged.',
  checksum: 'The downloaded update failed its integrity check (checksum mismatch) and was discarded. Your installed version is unchanged.',
  error: 'Unable to check for updates.'
}

const unable = (reason: UnableReason, detail?: string): UpdateStatus => ({
  state: 'unable',
  reason,
  message: detail ? `${UNABLE_TEXT[reason]} (${detail})` : UNABLE_TEXT[reason]
})

/** A failed download: a checksum mismatch is named as such; network trouble reads as offline; anything else is a plain failure. */
export function statusFromDownloadError(err: unknown): UpdateStatus {
  const e = (err && typeof err === 'object' ? err : {}) as { code?: unknown; message?: unknown }
  const code = typeof e.code === 'string' ? e.code : ''
  const msg = typeof e.message === 'string' ? e.message : String(err ?? '')
  if (/checksum|sha512|sha256|ERR_CHECKSUM/i.test(`${code} ${msg}`)) return unable('checksum')
  const s = statusFromError(err)
  if (s.state === 'unable' && s.reason === 'offline') return s
  return unable('downloadFailed', (code || msg.split('\n')[0]).slice(0, 160))
}

/** Maps an updater or network error to an honest state. Error text is shortened and never includes the feed. */
export function statusFromError(err: unknown): UpdateStatus {
  const e = (err && typeof err === 'object' ? err : {}) as { code?: unknown; statusCode?: unknown; message?: unknown }
  const code = typeof e.code === 'string' ? e.code : ''
  const msg = typeof e.message === 'string' ? e.message : String(err ?? '')
  const status = typeof e.statusCode === 'number' ? e.statusCode : Number(/HttpError: (\d{3})/.exec(msg)?.[1] ?? /status(?:Code)?[ :=]+(\d{3})/i.exec(msg)?.[1] ?? NaN)
  if (/net::ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK_CHANGED|CONNECTION_|ADDRESS_UNREACHABLE|TIMED_OUT|PROXY_|NETWORK_ACCESS_DENIED)|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN/.test(msg))
    return unable('offline')
  if (status === 429 || (status === 403 && /rate limit/i.test(msg)) || /rate limit/i.test(msg)) return unable('rateLimit')
  if (code === 'ERR_UPDATER_NO_PUBLISHED_VERSIONS' || code === 'ERR_UPDATER_LATEST_VERSION_NOT_FOUND' || code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND' || status === 404)
    return unable('noReleases')
  if (code === 'ERR_UPDATER_INVALID_RELEASE_FEED' || code === 'ERR_UPDATER_INVALID_UPDATE_INFO' || code === 'ERR_UPDATER_INVALID_VERSION' || /YAMLException|Unexpected token|JSON/.test(msg))
    return unable('malformed')
  if (status === 403) return unable('rateLimit')
  return unable('error', (code || msg.split('\n')[0]).slice(0, 160))
}
