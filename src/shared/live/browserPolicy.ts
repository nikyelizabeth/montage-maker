/**
 * Live Studio sandboxed browser-source policy (LIVE-browser / G9-LIVE-2 / RH-2).
 * Pure: no I/O, no Electron. User-initiated URL authorization only; no default remote URLs.
 * Browser sources map trust/network onto an Electron session partition (see main/liveBrowser.ts).
 */
import { checkUrl } from '../browser'

export const LIVE_BROWSER_MAX_WIDTH = 1920
export const LIVE_BROWSER_MAX_HEIGHT = 1080
export const LIVE_BROWSER_MAX_FPS = 30
/** Soft cap for simultaneous authorized browser sources (still counts toward LIVE_MAX_SOURCES). */
export const LIVE_BROWSER_MAX_AUTHORIZED = 4

export type LiveBrowserAuthResult =
  | { ok: true; url: string; width: number; height: number; fps: number }
  | { ok: false; error: string }

export type LiveBrowserLimits = { width: number; height: number; fps: number }

export const DEFAULT_LIVE_BROWSER_LIMITS: LiveBrowserLimits = {
  width: 1280,
  height: 720,
  fps: 30
}

/** Schemes that must never load in a Live browser source (arbitrary file / script / blob). */
const FORBIDDEN_SCHEMES = /^(file|media|javascript|data|blob|about|chrome|chrome-extension|app):/i

/**
 * Explicit user URL authorization. Only http(s). No credentials-in-URL, no file://, no default remote.
 * Resolution/frame caps are clamped; oversized requests are refused (honest), not silently cropped.
 */
export function authorizeLiveBrowserUrl(
  raw: string,
  opts: {
    protectedProfile: boolean
    userInitiated: boolean
    limits?: Partial<LiveBrowserLimits>
    authorizedCount?: number
  }
): LiveBrowserAuthResult {
  if (!opts.userInitiated) return { ok: false, error: 'Authorize a browser source with the Authorize button.' }
  if (opts.protectedProfile) {
    return { ok: false, error: 'Browser sources are not available in a protected profile.' }
  }
  if ((opts.authorizedCount ?? 0) >= LIVE_BROWSER_MAX_AUTHORIZED) {
    return { ok: false, error: `At most ${LIVE_BROWSER_MAX_AUTHORIZED} browser sources can be authorized.` }
  }
  const text = (raw ?? '').trim()
  if (!text) return { ok: false, error: 'Type a web address to authorize.' }
  if (FORBIDDEN_SCHEMES.test(text)) {
    return { ok: false, error: 'Only http and https addresses can be used as browser sources.' }
  }
  const checked = checkUrl(text)
  if (!checked.ok) return { ok: false, error: checked.error }
  // Live overlays: prefer https; allow http only for explicit local/dev overlays the user typed.
  const width = clampInt(opts.limits?.width ?? DEFAULT_LIVE_BROWSER_LIMITS.width, 16, LIVE_BROWSER_MAX_WIDTH)
  const height = clampInt(opts.limits?.height ?? DEFAULT_LIVE_BROWSER_LIMITS.height, 16, LIVE_BROWSER_MAX_HEIGHT)
  const fps = clampInt(opts.limits?.fps ?? DEFAULT_LIVE_BROWSER_LIMITS.fps, 1, LIVE_BROWSER_MAX_FPS)
  if ((opts.limits?.width ?? 0) > LIVE_BROWSER_MAX_WIDTH || (opts.limits?.height ?? 0) > LIVE_BROWSER_MAX_HEIGHT) {
    return { ok: false, error: `Browser source resolution is limited to ${LIVE_BROWSER_MAX_WIDTH}×${LIVE_BROWSER_MAX_HEIGHT}.` }
  }
  if ((opts.limits?.fps ?? 0) > LIVE_BROWSER_MAX_FPS) {
    return { ok: false, error: `Browser source frame rate is limited to ${LIVE_BROWSER_MAX_FPS} fps.` }
  }
  return { ok: true, url: checked.url, width, height, fps }
}

/** Partition name for one source in one profile. Never `persist:` — memory only; never shared across profiles. */
export function liveBrowserPartition(profileKey: string, sourceId: string): string {
  const pk = sanitizeId(profileKey || 'anon')
  const sid = sanitizeId(sourceId || 'src')
  return `live-browser-${pk}-${sid}`
}

export type LiveBrowserRuntimeState = 'idle' | 'authorized' | 'loading' | 'live' | 'fallback' | 'revoked'

/**
 * Crash / overload / policy violation → safe fallback while local program recording may continue.
 * Never invents a “connected” state after revoke.
 */
export function liveBrowserAfterFault(
  state: LiveBrowserRuntimeState,
  reason: 'crash' | 'overload' | 'navigation-blocked' | 'revoke'
): { state: LiveBrowserRuntimeState; keepRecording: true; reason: string } {
  if (reason === 'revoke') return { state: 'revoked', keepRecording: true, reason: 'revoked' }
  if (state === 'revoked' || state === 'idle') {
    return { state: state === 'revoked' ? 'revoked' : 'idle', keepRecording: true, reason }
  }
  return { state: 'fallback', keepRecording: true, reason }
}

/** Policy fixtures for the sandbox suite (null-device / CI). Never loaded as default product URLs. */
export const LIVE_BROWSER_FIXTURES = {
  benignAnimated: {
    id: 'benign-animated',
    /** Representative https overlay URL shape; authorization still requires an explicit user click. */
    url: 'https://example.com/overlay/benign-animated.html',
    expectAuthorize: true as const
  },
  maliciousFile: {
    id: 'malicious-file',
    url: 'file:///C:/Windows/System32/drivers/etc/hosts',
    expectAuthorize: false as const
  },
  maliciousData: {
    id: 'malicious-data',
    url: 'data:text/html,<script>document.write(1)</script>',
    expectAuthorize: false as const
  },
  maliciousJs: {
    id: 'malicious-js',
    url: 'javascript:alert(1)',
    expectAuthorize: false as const
  }
} as const

function clampInt(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo
  return Math.max(lo, Math.min(hi, Math.round(n)))
}

function sanitizeId(s: string): string {
  return s.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 64) || 'x'
}
