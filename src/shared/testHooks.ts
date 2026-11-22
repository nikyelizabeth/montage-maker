/**
 * Test-only hooks for the in-app check scripts (planning/app). They exist ONLY in an unpackaged app started with
 * MM_TEST_HOOKS=1 and an isolated data folder (MONTAGE_USER_DATA). A packaged build ignores them whatever the environment says.
 */
export function testHooksOn(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return !isPackaged && env['MM_TEST_HOOKS'] === '1' && !!env['MONTAGE_USER_DATA']
}

/** How test-launched windows interact with the owner's desktop (PROC-ui-tests-background-windows). Null outside test hooks. */
export type TestWindowMode = 'background' | 'foreground' | 'hidden'

/**
 * MM_TEST_WINDOW_MODE: desktop (default under test hooks; alias desktop2) | background | foreground | hidden.
 * `desktop` behaves exactly like `background` (no activation, showInactive) and additionally moves each test window to another
 * Windows virtual desktop (`testDesktopPlacement`); with fewer than 2 desktops it simply stays `background`.
 * Packaged builds and runs without MM_TEST_HOOKS never honour it.
 */
export function testWindowMode(env: Record<string, string | undefined>, isPackaged: boolean): TestWindowMode | null {
  if (!testHooksOn(env, isPackaged)) return null
  const raw = rawTestWindowMode(env)
  if (raw === 'foreground' || raw === 'hidden' || raw === 'background') return raw
  return 'background'
}

function rawTestWindowMode(env: Record<string, string | undefined>): string {
  const raw = (env['MM_TEST_WINDOW_MODE'] ?? '').trim().toLowerCase()
  return raw === '' || raw === 'desktop2' ? 'desktop' : raw
}

/** True when test windows should be moved to another virtual desktop (MM_TEST_WINDOW_MODE unset, `desktop` or `desktop2`). */
export function testDesktopPlacement(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && rawTestWindowMode(env) === 'desktop'
}

/** Which agent lane launched the app: MM_LANE=A|B wins, else the worktree folder name; anything else (release, QA, lane C) is `other`. */
export type TestLane = 'A' | 'B' | 'other'

export function testLane(env: Record<string, string | undefined>, appPath: string): TestLane {
  const l = (env['MM_LANE'] ?? '').trim().toUpperCase()
  if (l === 'A' || l === 'B') return l
  const parts = appPath.replace(/\\/g, '/').toLowerCase().split('/')
  if (parts.includes('montage-maker-dev')) return 'A'
  if (parts.includes('montage-maker-laneb')) return 'B'
  return 'other'
}

/**
 * Picks the virtual desktop (0-based index into VirtualDesktopIDs) for test windows, or null = stay in background mode.
 * Owner mapping 2026-11-12: lane A -> Desktop 2, lane B -> Desktop 3, other -> Desktop 4; MM_TEST_DESKTOP=<n> (1-based) overrides.
 * Never the desktop the owner is on: a current/missing choice moves to the next existing one of Desktops 2-4, else null.
 */
export function pickTestDesktop(opts: { count: number; current: number | null; lane: TestLane; override?: string | undefined }): number | null {
  if (opts.count < 2) return null
  const n = Number(opts.override)
  const preferred = Number.isInteger(n) && n >= 1 && n <= 16 ? n : opts.lane === 'A' ? 2 : opts.lane === 'B' ? 3 : 4
  const pool = [2, 3, 4]
  const start = pool.indexOf(preferred)
  const order = [preferred, ...(start >= 0 ? [...pool.slice(start + 1), ...pool.slice(0, start)] : pool)]
  for (const d of order) {
    const i = d - 1
    if (i < opts.count && i !== opts.current) return i
  }
  return null
}

/** Splits the REG_BINARY VirtualDesktopIDs value into 16-byte GUID records (lower-case hex, registry byte order). */
export function splitDesktopIds(bytes: Uint8Array): string[] {
  const out: string[] = []
  for (let o = 0; o + 16 <= bytes.length; o += 16) out.push(Array.from(bytes.subarray(o, o + 16), (b) => b.toString(16).padStart(2, '0')).join(''))
  return out
}

/**
 * Dev override for the `musicStudio` flag (DAW-B6): on only where `testHooksOn` AND MM_FLAG_MUSIC_STUDIO=1. A packaged build never
 * honours it, so the shipped default (off) cannot be changed from outside.
 */
export function devMusicStudioFlag(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_FLAG_MUSIC_STUDIO'] === '1'
}

/** CAP-record-ui: screen/audio recording stays dark; only the dev override (same conditions as every hook + MM_FLAG_CAPTURE=1) turns it on. */
export function devCaptureFlag(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_FLAG_CAPTURE'] === '1'
}

/** LIVE-scenes-sources: Live Studio stays dark; only the dev override (same conditions as every hook + MM_FLAG_LIVE_STUDIO=1) turns it on. */
export function devLiveStudioFlag(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_FLAG_LIVE_STUDIO'] === '1'
}

/** IMG-core: Image Studio stays dark; only the dev override (same conditions as every hook + MM_FLAG_IMAGE_STUDIO=1) turns it on. */
export function devImageStudioFlag(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_FLAG_IMAGE_STUDIO'] === '1'
}

/** Test-only: MM_TEST_NO_AUDIO_SERVICE=1 makes the music audio service report "engine stopped" without spawning (qa:ui rows independent of the machine's engine). Same conditions as every hook. */
export function testNoAudioService(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_TEST_NO_AUDIO_SERVICE'] === '1'
}

/** Test-only counterpart for the "Add audio" file dialog: MM_TEST_PICK_AUDIO holds audio paths separated by `|` (same conditions). */
export function testPickAudio(env: Record<string, string | undefined>, isPackaged: boolean): string[] | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_PICK_AUDIO']
  const files = p ? p.split('|').filter((f) => /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(f)) : []
  return files.length ? files : null
}

/** Test-only counterpart for the "Import files" (photos, GIFs, videos) dialog: MM_TEST_PICK_MEDIA holds paths separated by `|` (same conditions). */
export function testPickMedia(env: Record<string, string | undefined>, isPackaged: boolean): string[] | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_PICK_MEDIA']
  const files = p ? p.split('|').filter((f) => /\.(mp4|mov|mkv|webm|avi|m4v|mxf|gif|png|jpe?g|webp|jp2|j2k|j2c)$/i.test(f)) : []
  return files.length ? files : null
}

/** Test-only counterpart for a native "choose folder" dialog (Conform to originals): MM_TEST_PICK_FOLDER holds one folder path (same conditions). */
export function testPickFolder(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_PICK_FOLDER']
  return p && p.trim() ? p : null
}

/** Test-only counterpart for the sampler "Import patch or SFZ" dialog: MM_TEST_PICK_PATCH holds one .json/.sfz path (same conditions). */
export function testPickPatch(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_PICK_PATCH']
  return p && /\.(json|sfz)$/i.test(p) ? p : null
}

/**
 * Test-only counterpart for the sampler "Relink…" file dialog (DAW-D11b): MM_TEST_PICK_SAMPLE holds one audio path (same conditions),
 * so a check can add zones with MM_TEST_PICK_AUDIO and relink with a different file in the same app run.
 */
export function testPickSample(env: Record<string, string | undefined>, isPackaged: boolean): string[] | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_PICK_SAMPLE']
  return p && /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(p) ? [p] : null
}

/**
 * Test-only window size for the responsive checks (DAW-B9f): MM_TEST_WINDOW_SIZE=WxH (content size, 800..7680 x 500..4320) and
 * MM_TEST_DPR (device scale factor, 0.5..4). Same conditions as every hook: unpackaged, MM_TEST_HOOKS=1, isolated data folder.
 */
export function testWindowSize(env: Record<string, string | undefined>, isPackaged: boolean): { width: number; height: number } | null {
  if (!testHooksOn(env, isPackaged)) return null
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(env['MM_TEST_WINDOW_SIZE'] ?? '')
  if (!m) return null
  const width = Number(m[1])
  const height = Number(m[2])
  return width >= 800 && width <= 7680 && height >= 500 && height <= 4320 ? { width, height } : null
}

export function testDeviceScale(env: Record<string, string | undefined>, isPackaged: boolean): number | null {
  if (!testHooksOn(env, isPackaged)) return null
  const d = Number(env['MM_TEST_DPR'])
  return Number.isFinite(d) && d >= 0.5 && d <= 4 ? d : null
}

/** Test-only forced crash (PQ-1): MM_TEST_CRASH=main|renderer, same conditions as every hook. A packaged build never crashes on request. */
export function testCrashTarget(env: Record<string, string | undefined>, isPackaged: boolean): 'main' | 'renderer' | null {
  if (!testHooksOn(env, isPackaged)) return null
  const t = env['MM_TEST_CRASH']
  return t === 'main' || t === 'renderer' ? t : null
}

/**
 * Test-only: MM_TEST_PLANT_KEY=1 together with MM_TEST_CRASH makes the process hold a random 32-byte key (never passed by env,
 * so the environment block cannot hold it) and mark a protected area open before it crashes, so a real dump scan can look for it.
 */
export function testPlantKey(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_TEST_PLANT_KEY'] === '1'
}

/** Test-only (PQ-6b): answers the "Save feedback / diagnostics report" dialog with MM_TEST_BUNDLE_PATH (a *.zip path). Same conditions as every hook. */
export function testBundleSavePath(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_BUNDLE_PATH']
  return p && /\.zip$/i.test(p) ? p : null
}

/** Test-only (4925b): answers the "Export subtitles" save dialog with MM_TEST_SUBTITLE_PATH (a *.srt / *.vtt path). Same conditions as every hook. */
export function testSubtitleSavePath(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_SUBTITLE_PATH']
  return p && /\.(srt|vtt)$/i.test(p) ? p : null
}

/** Test-only (4925b): MM_TEST_TRANSCRIPT=1 registers a stub speech engine that returns fixed cues, so a check needs no speech model. Same conditions as every hook. */
export const testTranscriptOn = (env: Record<string, string | undefined>, isPackaged: boolean): boolean => testHooksOn(env, isPackaged) && env['MM_TEST_TRANSCRIPT'] === '1'

/**
 * Test-only: answers the Open project dialog (which a script cannot click) with MM_TEST_OPEN_PATH. Only a *.montage.json path,
 * and only where `testHooksOn`; an installed build always shows the real dialog.
 */
export function testOpenPath(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_OPEN_PATH']
  return p && /\.montage\.json$/i.test(p) ? p : null
}
