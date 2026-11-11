// npm run compliance:manifest -- --profile <private|public-safe> [--os win] [--ffmpeg-dir <dir>] [--out <file>]
// Per-build compliance manifest (ARCH-codec-backends-packaging-and-wiring cp5; mandatory before the first public
// release). Lists every binary the profile would ship (FFmpeg/FFprobe, Electron's ffmpeg.dll, native exes, npm static
// FFmpeg in private), its hash, build configuration, encoders with licence class, patent status (engineering status,
// not a legal conclusion) and distribution permission, plus evidence links and the npm licence check (scripts/sbom.mjs).
// Exits 1 when a shipped encoder or binary is not on the profile's approved list.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { backendById, isAllowed, parseEncoderList, type BuildProfileId, type OsId } from '../../src/shared/codecBackends'
// @ts-expect-error plain .mjs helpers without types
import { ffmpegDirFor } from './dist-profile.mjs'
// @ts-expect-error plain .mjs helpers without types
import { buildComponents } from '../sbom.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

export type BinaryRole = 'ffmpeg' | 'ffprobe' | 'electron-ffmpeg-dll' | 'native-exe' | 'npm-static-ffmpeg' | 'npm-static-ffprobe'

/** Binaries approved to ship, per profile. npm static FFmpeg binaries are excluded from public-safe packages. */
export const APPROVED_BINARY_ROLES: Record<BuildProfileId, readonly BinaryRole[]> = {
  private: ['ffmpeg', 'ffprobe', 'electron-ffmpeg-dll', 'native-exe', 'npm-static-ffmpeg', 'npm-static-ffprobe'],
  'public-safe': ['ffmpeg', 'ffprobe', 'electron-ffmpeg-dll', 'native-exe']
}

export const EVIDENCE = {
  profiles: 'docs/legal/DISTRIBUTION-PROFILES.md',
  codecLicensing: 'docs/CODEC-LICENSING.md',
  legalPacket: 'docs/legal/LEGAL-REVIEW-PACKET.md',
  dependencies: 'docs/DEPENDENCIES.md'
}

export interface BinaryInput {
  path: string
  role: BinaryRole
  sha256: string | null
  bytes: number | null
  /** FFmpeg binaries only: `-encoders` names and `-buildconf` text. */
  encoders?: string[]
  buildconf?: string
  version?: string
  /** Probe failed (binary missing or did not run). */
  error?: string
}

export interface EncoderEntry {
  name: string
  codec: string | null
  licence: string
  patent: string
  distribution: 'allowed' | 'not-allowed' | 'private-only'
}

export interface Manifest {
  schema: 1
  generatedAt: string
  profile: BuildProfileId
  os: OsId
  ok: boolean
  failures: string[]
  warnings: string[]
  binaries: (Omit<BinaryInput, 'encoders'> & { licence: string; distribution: string; encoders?: EncoderEntry[] })[]
  npm: { production: number; problems: string[] }
  evidence: typeof EVIDENCE
  note: string
}

const licenceOfBuild = (buildconf: string): string => (/--enable-nonfree/.test(buildconf) ? 'nonfree' : /--enable-gpl/.test(buildconf) ? 'GPL' : 'LGPL')

const ROLE_LICENCE: Record<BinaryRole, string> = {
  ffmpeg: 'from buildconf',
  ffprobe: 'same build as ffmpeg',
  'electron-ffmpeg-dll': 'LGPL (Chromium FFmpeg build; codec set pending review: 3514 Electron ffmpeg.dll audit)',
  'native-exe': 'proprietary (Montage Mirage) + JUCE/VST3 notices, see docs/DEPENDENCIES.md',
  'npm-static-ffmpeg': 'GPL-3.0 (ffmpeg-static binary)',
  'npm-static-ffprobe': 'GPL (ffprobe-static binary)'
}

/** Pure: the manifest from probed binaries. */
export function buildManifest(profile: BuildProfileId, os: OsId, bins: BinaryInput[], npm: { production: number; problems: string[] }, now = new Date()): Manifest {
  const failures: string[] = []
  const warnings: string[] = []
  const approved = new Set(APPROVED_BINARY_ROLES[profile])
  const binaries = bins.map((b) => {
    if (b.error) failures.push(`${b.path}: ${b.error}`)
    const roleOk = approved.has(b.role)
    if (!roleOk) failures.push(`${b.path}: ${b.role} binary is not approved in ${profile}`)
    if (b.role === 'electron-ffmpeg-dll') warnings.push(`${b.path}: Electron's ffmpeg.dll codec set is pending review (decoders only; no encoders used).`)
    let encoders: EncoderEntry[] | undefined
    let contentOk = true
    if (b.encoders) {
      encoders = b.encoders.map((name) => {
        const be = backendById(name)
        const allowed = be ? isAllowed(be, profile, os) : false
        const distribution: EncoderEntry['distribution'] = allowed ? 'allowed' : profile === 'private' ? 'private-only' : 'not-allowed'
        return { name, codec: be?.codec ?? null, licence: be?.licence ?? licenceOfBuild(b.buildconf ?? ''), patent: be?.patent ?? 'unregistered (not used by the app)', distribution }
      })
      const bad = encoders.filter((e) => e.distribution === 'not-allowed').map((e) => e.name)
      if (bad.length) failures.push(`${b.path}: ${bad.length} encoders not on the ${profile} allow-list: ${bad.join(', ')}`)
      const flags = ['--enable-gpl', '--enable-nonfree', '--enable-libx264', '--enable-libx265'].filter((f) => (b.buildconf ?? '').includes(f))
      if (profile === 'public-safe' && flags.length) failures.push(`${b.path}: forbidden configure flags: ${flags.join(', ')}`)
      contentOk = !bad.length && !(profile === 'public-safe' && flags.length)
    }
    const licence = b.role === 'ffmpeg' || b.role === 'ffprobe' ? (b.buildconf ? licenceOfBuild(b.buildconf) : 'unknown') : ROLE_LICENCE[b.role]
    const { encoders: _names, ...rest } = b
    return { ...rest, licence, distribution: roleOk && contentOk && !b.error ? 'approved' : 'not-approved', ...(encoders ? { encoders } : {}) }
  })
  if (!bins.some((b) => b.role === 'ffmpeg')) failures.push('no FFmpeg binary found for this profile')
  if (npm.problems.length) failures.push(`npm licence problems: ${npm.problems.join('; ')}`)
  return {
    schema: 1,
    generatedAt: now.toISOString(),
    profile,
    os,
    ok: !failures.length,
    failures,
    warnings,
    binaries,
    npm,
    evidence: EVIDENCE,
    note: 'Licence and patent columns are engineering status from the backend registry, not legal conclusions.'
  }
}

// ---------- probing (CLI) ----------

function fileInfo(p: string): { sha256: string | null; bytes: number | null } {
  if (!existsSync(p)) return { sha256: null, bytes: null }
  return { sha256: createHash('sha256').update(readFileSync(p)).digest('hex'), bytes: statSync(p).size }
}

function probeFfmpeg(p: string, role: BinaryRole): BinaryInput {
  const rel = relative(root, p).replace(/\\/g, '/')
  if (!existsSync(p)) return { path: rel, role, sha256: null, bytes: null, error: 'missing' }
  const run = (a: string[]) => spawnSync(p, ['-hide_banner', ...a], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  const version = /version (\S+)/.exec(run(['-version']).stdout ?? '')?.[1]
  const buildconf = run(['-buildconf']).stdout ?? ''
  const base: BinaryInput = { path: rel, role, ...fileInfo(p), buildconf: buildconf.trim(), ...(version ? { version } : {}) }
  if (role === 'ffprobe' || role === 'npm-static-ffprobe') return base
  const enc = run(['-encoders'])
  if (enc.status !== 0) return { ...base, error: '-encoders failed' }
  return { ...base, encoders: parseEncoderList(enc.stdout) }
}

export function collect(profile: BuildProfileId, ffmpegDir: string): BinaryInput[] {
  const out: BinaryInput[] = []
  out.push(probeFfmpeg(join(root, ffmpegDir, 'ffmpeg.exe'), 'ffmpeg'))
  out.push(probeFfmpeg(join(root, ffmpegDir, 'ffprobe.exe'), 'ffprobe'))
  const dll = join(root, 'node_modules/electron/dist/ffmpeg.dll')
  if (existsSync(dll)) out.push({ path: relative(root, dll).replace(/\\/g, '/'), role: 'electron-ffmpeg-dll', ...fileInfo(dll) })
  for (const n of ['mm-audio-service.exe', 'mm-plugin-scanner.exe', 'mm-plugin-host.exe']) {
    const p = join(root, 'native/audio-service/build/Release', n)
    if (existsSync(p)) out.push({ path: relative(root, p).replace(/\\/g, '/'), role: 'native-exe', ...fileInfo(p) })
  }
  // npm static binaries ship only in private packages (scripts/ffmpeg/dist-profile.mjs excludes them from public-safe).
  if (profile === 'private') {
    const sf = join(root, 'node_modules/ffmpeg-static/ffmpeg.exe')
    if (existsSync(sf)) out.push(probeFfmpeg(sf, 'npm-static-ffmpeg'))
    const sp = join(root, 'node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe')
    if (existsSync(sp)) out.push(probeFfmpeg(sp, 'npm-static-ffprobe'))
  }
  return out
}

function main(): void {
  const args = process.argv.slice(2)
  const opt = (name: string, dflt: string): string => {
    const i = args.indexOf(name)
    return i >= 0 && args[i + 1] ? args[i + 1] : dflt
  }
  const profile: BuildProfileId = opt('--profile', 'private') === 'public-safe' ? 'public-safe' : 'private'
  const os = opt('--os', 'win') as OsId
  const ffmpegDir = opt('--ffmpeg-dir', ffmpegDirFor(profile))
  const out = opt('--out', `artifacts/compliance/manifest-${profile}.json`)
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  const { components, problems } = buildComponents(lock) as { components: { dev: boolean }[]; problems: string[] }
  const m = buildManifest(profile, os, collect(profile, ffmpegDir), { production: components.filter((c) => !c.dev).length, problems })
  const target = join(root, out)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, JSON.stringify(m, null, 2) + '\n')
  console.log(`compliance:manifest ${profile} (${os}) -> ${out}`)
  for (const b of m.binaries) console.log(`  ${b.distribution === 'approved' ? 'ok ' : 'BAD'} ${b.role.padEnd(20)} ${b.path}${b.encoders ? ` (${b.encoders.length} encoders)` : ''}`)
  for (const w of m.warnings) console.log(`  warning: ${w}`)
  if (m.ok) console.log('  PASS: every shipped binary and encoder is approved for this profile')
  else for (const f of m.failures) console.log(`  FAIL: ${f}`)
  process.exit(m.ok ? 0 : 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
