/**
 * Build-time FFmpeg distribution profiles (ARCH-codec-backends-and-build-profiles).
 * Pure helpers shared by build.mjs, msys2-build.sh (via `node profiles.mjs flags <profile>`) and audit.mjs.
 * The allow-lists in profiles.json mirror src/shared/codecBackends.ts (test/codecBackends.test.ts checks).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export const PROFILES = ['private', 'public-safe']

export function loadProfiles() {
  return JSON.parse(readFileSync(join(here, 'profiles.json'), 'utf8'))
}

export function loadVersions() {
  return JSON.parse(readFileSync(join(here, 'versions.json'), 'utf8'))
}

/** FFmpeg configure component name of an encoder (`--enable-encoder=` takes underscores; libvpx is libvpx_vp8). */
export const configureEncoderName = (encoder) => (encoder === 'libvpx' ? 'libvpx_vp8' : encoder.replace(/-/g, '_'))

/** versions.json configureFlags are Windows-oriented; these never apply to a Linux build (nvenc via ffnvcodec headers stays). */
const WINDOWS_ONLY_FLAG = /^--enable-(amf|libvpl|dxva2|d3d11va|schannel|mediafoundation)$|mingw/

/** NVIDIA flags: no ffnvcodec/nvenc/cuvid on macOS (OS frameworks replace them, see MAC_ONLY_FLAGS). */
const NVIDIA_FLAG = /^--enable-(ffnvcodec|nvenc|nvdec|cuvid)$/

/** Added to every macOS build: Apple frameworks (VideoToolbox video, AudioToolbox audio). */
export const MAC_ONLY_FLAGS = ['--enable-videotoolbox', '--enable-audiotoolbox']

/** Configure flags for a profile: private = versions.json unchanged; public-safe drops GPL libs and compiles in only allowed encoders. */
export function configureFlagsFor(profile, os = 'win', versions = loadVersions(), profiles = loadProfiles()) {
  const p = profiles[profile]
  if (!p) throw new Error(`unknown FFmpeg profile "${profile}" (use ${PROFILES.join(' or ')})`)
  const notForOs = (f) => (os === 'linux' || os === 'mac') && WINDOWS_ONLY_FLAG.test(f) || (os === 'mac' && NVIDIA_FLAG.test(f))
  let base = versions.configureFlags.filter((f) => !p.dropFlags.includes(f) && !notForOs(f))
  // Profile-only flags (public-safe Media Foundation for the OS H.264/AAC encoders) go before --extra-version.
  const add = (p.addFlags ?? []).filter((f) => !notForOs(f) && !base.includes(f))
  if (add.length) {
    const at = base.findIndex((f) => f.startsWith('--extra-version='))
    base = [...base]
    base.splice(at >= 0 ? at : base.length, 0, ...add)
  }
  if (os === 'mac') {
    const extra = base.findIndex((f) => f.startsWith('--extra-version='))
    base = [...base]
    base.splice(extra >= 0 ? extra : base.length, 0, ...MAC_ONLY_FLAGS)
  }
  if (!p.allowedEncoders) return base
  const list = p.allowedEncoders[os]
  if (!list) throw new Error(`profile ${profile} has no allow-list for ${os}`)
  const extra = base.findIndex((f) => f.startsWith('--extra-version='))
  const flags = ['--disable-encoders', ...list.map((e) => `--enable-encoder=${configureEncoderName(e)}`)]
  const out = [...base]
  out.splice(extra >= 0 ? extra : out.length, 0, ...flags)
  return out
}

/** Encoder names from `ffmpeg -hide_banner -encoders`. */
export function parseEncoderList(text) {
  const out = []
  let started = false
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*-{3,}\s*$/.test(line)) {
      started = true
      continue
    }
    if (!started) continue
    const m = /^\s*[VAS][.A-Z]{5}\s+(\S+)/.exec(line)
    if (m) out.push(m[1])
  }
  return out
}

/** Packaging audit: every encoder must be on the profile's allow-list and no forbidden configure flag may be present. */
export function auditEncoders(encoders, buildconf, profile, os = 'win', profiles = loadProfiles()) {
  const p = profiles[profile]
  if (!p) throw new Error(`unknown FFmpeg profile "${profile}"`)
  if (!p.allowedEncoders) return { ok: true, disallowed: [], badFlags: [] }
  const allow = new Set(p.allowedEncoders[os] ?? [])
  const disallowed = [...new Set(encoders.filter((e) => !allow.has(e)))].sort()
  const badFlags = (p.forbiddenFlags ?? []).filter((f) => buildconf.includes(f))
  return { ok: !disallowed.length && !badFlags.length, disallowed, badFlags }
}

// CLI: `node profiles.mjs flags <profile> [os]` prints one configure flag per line (used by msys2-build.sh).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv[2] === 'flags') {
  for (const f of configureFlagsFor(process.argv[3] ?? 'private', process.argv[4] ?? 'win')) console.log(f)
}
