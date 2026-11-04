/**
 * Test-only hooks for the in-app check scripts (planning/app). They exist ONLY in an unpackaged app started with
 * MM_TEST_HOOKS=1 and an isolated data folder (MONTAGE_USER_DATA). A packaged build ignores them whatever the environment says.
 */
export function testHooksOn(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return !isPackaged && env['MM_TEST_HOOKS'] === '1' && !!env['MONTAGE_USER_DATA']
}
