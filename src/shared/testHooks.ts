/**
 * Test-only hooks for the in-app check scripts (planning/app). They exist ONLY in an unpackaged app started with
 * MM_TEST_HOOKS=1 and an isolated data folder (MONTAGE_USER_DATA). A packaged build ignores them whatever the environment says.
 */
export function testHooksOn(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return !isPackaged && env['MM_TEST_HOOKS'] === '1' && !!env['MONTAGE_USER_DATA']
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
