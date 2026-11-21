/**
 * Game capture source (CAP-game, GC-1). Pure and Electron-free.
 *
 * Adapter decision (checkpoint 1): full-screen and borderless games are captured ONLY through the operating system's own
 * capture APIs: Windows Graphics Capture first, desktop duplication (DXGI) as the fallback. There is no process injection, no API
 * hooking, no overlay, no kernel driver, no anti-cheat or DRM workaround, and no libobs or other GPL code, so anti-cheat systems
 * see an ordinary screen recorder. Both APIs are part of the Windows SDK and need no extra licence terms or new bindings; if a
 * binding is ever added it is recorded in docs/DEPENDENCIES.md first. If the OS cannot capture a title (exclusive full screen,
 * protected content) the person gets an honest notice and nothing is recorded.
 *
 * macOS and Linux are labelled unverified until the parity-notes task; nothing here claims they work.
 */
import type { CaptureSource } from './capture'

export type GameCaptureApi = 'wgc' | 'dxgi-duplication' | 'none'
export type GamePlatformStatus = 'tested' | 'unverified'

/** What the OS reported for one candidate title (filled by the real adapter, or by the stub in tests). */
export interface GameProbe {
  id: string
  title: string
  /** Windows Graphics Capture could open this window or monitor. */
  wgcAvailable: boolean
  /** Desktop duplication could open the monitor the title is on. */
  duplicationAvailable: boolean
  /** The title is drawn in exclusive full screen or flagged protected, so the OS refuses to share it. */
  osRefused: boolean
}

export type GameSourceResult =
  | { ok: true; source: CaptureSource; api: Exclude<GameCaptureApi, 'none'> }
  | { ok: false; notice: string }

export const UNSUPPORTED_GAME_NOTICE =
  'The system does not allow capturing this game. Try borderless windowed mode, or record the whole screen instead. Nothing was recorded.'

/** Windows is the only platform with an adapter; others are labelled, never silently treated as working. */
export function gamePlatformStatus(platform: string): GamePlatformStatus {
  return platform === 'win32' ? 'tested' : 'unverified'
}

export function gamePlatformNotice(platform: string): string | null {
  return gamePlatformStatus(platform) === 'tested' ? null : 'Game capture is unverified on this system. Use screen or window capture.'
}

/**
 * Picks the OS API for a probed title and builds the source. Graphics Capture is preferred (lower overhead, per-window);
 * duplication is the fallback; otherwise an honest unsupported notice. The source starts `granted` only because the OS probe
 * succeeded; the capture session still needs an explicit user start (reduceCapture).
 */
export function gameSourceFromProbe(p: GameProbe, platform = 'win32'): GameSourceResult {
  const unverified = gamePlatformNotice(platform)
  if (unverified) return { ok: false, notice: unverified }
  if (!p.id || !p.title) return { ok: false, notice: 'The game could not be identified.' }
  if (p.osRefused) return { ok: false, notice: UNSUPPORTED_GAME_NOTICE }
  const api = p.wgcAvailable ? 'wgc' : p.duplicationAvailable ? 'dxgi-duplication' : null
  if (!api) return { ok: false, notice: UNSUPPORTED_GAME_NOTICE }
  return { ok: true, api, source: { id: `game:${p.id}`, kind: 'game', label: p.title, grant: 'granted' } }
}

/** Null-device stub for CI: no real capture, deterministic probes. Real titles run only when the owner is present. */
export function stubGameProbes(): GameProbe[] {
  return [
    { id: 'stub-wgc', title: 'Stub game (window)', wgcAvailable: true, duplicationAvailable: true, osRefused: false },
    { id: 'stub-dup', title: 'Stub game (screen only)', wgcAvailable: false, duplicationAvailable: true, osRefused: false },
    { id: 'stub-exclusive', title: 'Stub game (exclusive full screen)', wgcAvailable: false, duplicationAvailable: false, osRefused: true }
  ]
}
