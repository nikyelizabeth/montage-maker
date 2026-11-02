/**
 * Update checking (spec 31): release source, channels, and how the updater's answers and errors are shown.
 * Pure functions so they can be tested without Electron or the network.
 */

/**
 * Where releases are published: a public GitHub repository holding only installers and notes (decisions D12).
 * No access token is used or needed. `package.json` → `build.publish` must name the same repository.
 */
export const RELEASE_SOURCE = { provider: 'github', owner: 'nikyelizabeth', repo: 'montage-maker-releases' } as const

export const RELEASES_URL = `https://github.com/${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}/releases`

export type BuildChannel = 'stable' | 'dev'
/** Update channel names as electron-updater uses them (`latest.yml`, `preview.yml`). */
export type UpdateChannel = 'latest' | 'preview'

/**
 * Stable builds follow `latest`; the development identity ("Montage Maker Dev", its own app id and data) follows
 * `preview`, so a stable installer is never offered to it and a preview build is never offered to stable users.
 */
export const updateChannel = (build: BuildChannel): UpdateChannel => (build === 'stable' ? 'latest' : 'preview')

/**
 * Automatic checking is on by default for stable builds only. Development builds are made locally from
 * `develop` and run as test instances; they check only when asked (or when the preference is turned on).
 */
export const autoCheckDefault = (build: BuildChannel): boolean => build === 'stable'

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000

export type UnableReason = 'offline' | 'rateLimit' | 'noReleases' | 'malformed' | 'notInstalled' | 'error'

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'upToDate'; latest?: string }
  | { state: 'available'; version: string; name?: string; date?: string; notes: string }
  | { state: 'unable'; reason: UnableReason; message: string }

/** What the About / Updates area shows. */
export interface UpdatesView {
  version: string
  build: BuildChannel
  channel: UpdateChannel
  /** False when running from a development folder rather than an installed build. */
  packaged: boolean
  /** Builds are not code-signed yet (decisions D12: signing before commercial release). */
  signed: false
  auto: boolean
  /** When a check last got an answer from the release source (ms since epoch). */
  lastCheck: number | null
  status: UpdateStatus
  releasesUrl: string
}

/** Saved between runs (the `updates` app file): no Library contents, keys or project data. */
export interface UpdatePrefs {
  auto?: boolean
  lastCheck?: number
}

export function cleanPrefs(raw: unknown): UpdatePrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: UpdatePrefs = {}
  if (typeof r.auto === 'boolean') out.auto = r.auto
  if (typeof r.lastCheck === 'number' && Number.isFinite(r.lastCheck) && r.lastCheck > 0) out.lastCheck = r.lastCheck
  return out
}

/** An automatic check is due at start-up (no attempt yet this run) and then once a day. */
export function checkDue(lastAttempt: number | undefined, now: number): boolean {
  return lastAttempt === undefined || now - lastAttempt >= CHECK_INTERVAL_MS || now < lastAttempt
}

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/

/** The first prerelease identifier (`preview` in `1.3.0-preview.2`), null for a release, undefined if not a version. */
export function prereleaseTag(version: unknown): string | null | undefined {
  if (typeof version !== 'string') return undefined
  const m = SEMVER.exec(version.trim())
  if (!m) return undefined
  return m[4] ? m[4].split('.')[0] : null
}

/** Whether a published version belongs to this channel (other channels' releases are ignored, not offered). */
export function belongsTo(channel: UpdateChannel, version: string): boolean {
  const tag = prereleaseTag(version)
  if (tag === undefined) return false
  return channel === 'latest' ? tag === null : tag === 'preview'
}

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
  updateInfo?: { version?: unknown; releaseName?: unknown; releaseNotes?: unknown; releaseDate?: unknown }
}

/**
 * Maps a check's result. The comparison itself is the updater's (semver, downgrades off): it says whether the
 * published version is newer. A version from another channel, or one that isn't a valid version, isn't offered.
 */
export function statusFromResult(channel: UpdateChannel, result: CheckResultLike | null): UpdateStatus {
  if (!result) return unable('notInstalled')
  const info = result.updateInfo
  const version = typeof info?.version === 'string' ? info.version : ''
  if (!version || prereleaseTag(version) === undefined) return unable('malformed')
  if (!belongsTo(channel, version)) return channel === 'preview' ? unable('noReleases') : { state: 'upToDate' }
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
  error: 'Unable to check for updates.'
}

const unable = (reason: UnableReason, detail?: string): UpdateStatus => ({
  state: 'unable',
  reason,
  message: detail ? `${UNABLE_TEXT[reason]} (${detail})` : UNABLE_TEXT[reason]
})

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
