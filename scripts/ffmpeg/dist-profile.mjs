// Packaging per distribution profile (ARCH-codec-backends-packaging-and-wiring cp1). Pure helpers used by
// scripts/dist.mjs and the tests; no side effects on import.
//
// private (default): package.json "build" unchanged — ships vendor/ffmpeg and the ffmpeg-static/ffprobe-static fallback.
// public-safe: ships vendor/ffmpeg-public-safe (audited) as resources/ffmpeg, and the ffmpeg-static/ffprobe-static
// BINARIES are left out (their small JS stays, because src/main/ffmpeg.ts imports them for the dev fallback path).

export const PRIVATE_FFMPEG_DIR = 'vendor/ffmpeg'
export const PUBLIC_SAFE_FFMPEG_DIR = 'vendor/ffmpeg-public-safe'

/** electron-builder `files` exclusions that keep the npm FFmpeg binaries out of a public-safe package. */
export const STATIC_BINARY_EXCLUDES = [
  '!node_modules/ffmpeg-static/ffmpeg',
  '!node_modules/ffmpeg-static/ffmpeg.exe',
  '!node_modules/ffprobe-static/bin/**'
]

/** `MM_BUILD_PROFILE` → profile id (anything but public-safe is private, as in src/shared/exportFormats.ts). */
export const distProfile = (env = process.env) => (env.MM_BUILD_PROFILE === 'public-safe' ? 'public-safe' : 'private')

/** The FFmpeg folder that ships as resources/ffmpeg for a profile. */
export const ffmpegDirFor = (profile) => (profile === 'public-safe' ? PUBLIC_SAFE_FFMPEG_DIR : PRIVATE_FFMPEG_DIR)

/**
 * electron-builder config for a profile, from package.json's "build". private → the same object (unchanged).
 * public-safe → a copy whose FFmpeg resource comes from vendor/ffmpeg-public-safe, without the npm static binaries
 * (files exclusions + no asarUnpack entries for them). Throws when the config has no vendor/ffmpeg resource to swap.
 */
export function buildConfigFor(build, profile) {
  if (profile !== 'public-safe') return build
  const cfg = JSON.parse(JSON.stringify(build))
  let swapped = 0
  for (const plat of ['win', 'mac', 'linux']) {
    const res = cfg[plat]?.extraResources
    if (!Array.isArray(res)) continue
    for (const r of res) {
      if (r && typeof r === 'object' && r.from === PRIVATE_FFMPEG_DIR) {
        r.from = PUBLIC_SAFE_FFMPEG_DIR
        swapped++
      }
    }
  }
  if (!swapped) throw new Error(`public-safe: no "${PRIVATE_FFMPEG_DIR}" extraResources entry to replace in the build config`)
  cfg.files = [...(cfg.files ?? []), ...STATIC_BINARY_EXCLUDES]
  cfg.asarUnpack = (cfg.asarUnpack ?? []).filter((p) => !/ffmpeg-static|ffprobe-static/.test(p))
  cfg.extraMetadata = { ...(cfg.extraMetadata ?? {}), mmBuildProfile: 'public-safe' }
  return cfg
}

/**
 * Paths inside an unpacked package that must not exist in public-safe (the npm static FFmpeg binaries), relative to
 * the resources folder. Checked after packaging.
 */
/**
 * Entries of an `app.asar` listing (`@electron/asar` listPackage) that are npm static FFmpeg/FFprobe binaries — packed
 * binaries are still distributed even though they cannot run from inside the archive. Pure; used after packaging.
 */
export function leakedAsarBinaries(listing) {
  return listing
    .map((p) => String(p).replace(/\\/g, '/'))
    .filter((p) => /\/node_modules\/ffmpeg-static\/ffmpeg(\.exe)?$/.test(p) || /\/node_modules\/ffprobe-static\/bin\/.+\/ffprobe(\.exe)?$/.test(p))
}

export const FORBIDDEN_PUBLIC_SAFE_PATHS = [
  'app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg.exe',
  'app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg',
  'app.asar.unpacked/node_modules/ffprobe-static/bin'
]
