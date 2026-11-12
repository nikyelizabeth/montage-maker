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
 * MM_TEST_WINDOW_MODE: background (default under test hooks) | foreground | hidden.
 * Packaged builds and runs without MM_TEST_HOOKS never honour it.
 */
export function testWindowMode(env: Record<string, string | undefined>, isPackaged: boolean): TestWindowMode | null {
  if (!testHooksOn(env, isPackaged)) return null
  const raw = (env['MM_TEST_WINDOW_MODE'] ?? 'background').trim().toLowerCase()
  if (raw === 'foreground' || raw === 'hidden' || raw === 'background') return raw
  return 'background'
}

/**
 * Dev override for the `musicStudio` flag (DAW-B6): on only where `testHooksOn` AND MM_FLAG_MUSIC_STUDIO=1. A packaged build never
 * honours it, so the shipped default (off) cannot be changed from outside.
 */
export function devMusicStudioFlag(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_FLAG_MUSIC_STUDIO'] === '1'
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

/** Test-only (PQ-6b): answers the "Save feedback / diagnostics report" dialog with MM_TEST_BUNDLE_PATH (a *.zip path). Same conditions as every hook. */
export function testBundleSavePath(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_BUNDLE_PATH']
  return p && /\.zip$/i.test(p) ? p : null
}

/**
 * Test-only: answers the Open project dialog (which a script cannot click) with MM_TEST_OPEN_PATH. Only a *.montage.json path,
 * and only where `testHooksOn`; an installed build always shows the real dialog.
 */
export function testOpenPath(env: Record<string, string | undefined>, isPackaged: boolean): string | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_OPEN_PATH']
  return p && /\.montage\.json$/i.test(p) ? p : null
}
