/**
 * Test-only hooks for the in-app check scripts (planning/app). They exist ONLY in an unpackaged app started with
 * MM_TEST_HOOKS=1 and an isolated data folder (MONTAGE_USER_DATA). A packaged build ignores them whatever the environment says.
 */
export function testHooksOn(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return !isPackaged && env['MM_TEST_HOOKS'] === '1' && !!env['MONTAGE_USER_DATA']
}

/**
 * Dev override for the `musicStudio` flag (DAW-B6): on only where `testHooksOn` AND MM_FLAG_MUSIC_STUDIO=1. A packaged build never
 * honours it, so the shipped default (off) cannot be changed from outside.
 */
export function devMusicStudioFlag(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_FLAG_MUSIC_STUDIO'] === '1'
}

/** Test-only counterpart for the "Add audio" file dialog: MM_TEST_PICK_AUDIO holds audio paths separated by `|` (same conditions). */
export function testPickAudio(env: Record<string, string | undefined>, isPackaged: boolean): string[] | null {
  if (!testHooksOn(env, isPackaged)) return null
  const p = env['MM_TEST_PICK_AUDIO']
  const files = p ? p.split('|').filter((f) => /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(f)) : []
  return files.length ? files : null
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
