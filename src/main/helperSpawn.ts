/**
 * How the app launches its own headless helpers (guest-data wipe, llama watchdog). Pure; see helperMode.ts for why.
 * Inputs travel in MM_HELPER_ARGV (JSON array of strings) in Electron mode and as plain argv after `-e script` in Node mode.
 */
export const HELPER_FLAG = '--mm-helper='
export type HelperKind = 'wipe' | 'watchdog' | 'cookie-probe'

/** The requested helper, or null for a normal start. Unknown kinds are refused (null). */
export function helperKind(argv: readonly string[]): HelperKind | null {
  const a = argv.find((x) => x.startsWith(HELPER_FLAG))
  const k = a ? a.slice(HELPER_FLAG.length) : ''
  return k === 'wipe' || k === 'watchdog' || k === 'cookie-probe' ? k : null
}

/** Electron needs the flag (RunAsNode fuse off in release builds); plain Node (tests, dev checks) uses the `-e` form. */
export function helperSpawn(kind: HelperKind, script: string, args: readonly string[], electron: boolean = !!process.versions.electron): { args: string[]; env: Record<string, string> } {
  if (electron) return { args: [`${HELPER_FLAG}${kind}`], env: { MM_HELPER_ARGV: JSON.stringify(args) } }
  return { args: ['-e', script, ...args], env: {} }
}
