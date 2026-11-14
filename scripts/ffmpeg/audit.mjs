#!/usr/bin/env node
/**
 * Packaging audit (ARCH-codec-backends-and-build-profiles).
 * Usage: npm run ffmpeg:audit -- --profile public-safe [--os win] [--details] [paths to ffmpeg.exe or folders…] [--optional <path>]
 * Lists the encoders inside the binary (`ffmpeg -encoders`, `-buildconf`) and exits 1 when the profile
 * contains a disallowed encoder or a forbidden configure flag. Default path: vendor/ffmpeg/ffmpeg.exe.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { auditEncoders, parseEncoderList } from './profiles.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const opt = (name, dflt) => {
  const i = args.indexOf(name)
  if (i < 0) return dflt
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
const profile = opt('--profile', 'public-safe')
const os = opt('--os', 'win')
// --details: also print sha256 of ffmpeg/ffprobe and the full -buildconf.
const details = args.includes('--details')
if (details) args.splice(args.indexOf('--details'), 1)
// --optional <path>: audited when it exists (e.g. node_modules/ffmpeg-static), skipped otherwise.
const optional = []
for (let i = args.indexOf('--optional'); i >= 0; i = args.indexOf('--optional')) optional.push(...args.splice(i, 2).slice(1))
const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
const resolveBin = (p) => (existsSync(p) && statSync(p).isDirectory() ? join(p, exe) : p)
const required = (args.length ? args : [join(root, 'vendor', 'ffmpeg')]).map(resolveBin)
const bins = [...required, ...optional.map(resolveBin).filter((p) => existsSync(p))]

let failed = false
for (const bin of bins) {
  console.log(`ffmpeg:audit ${bin}`)
  if (!existsSync(bin)) {
    console.log('  FAIL: no FFmpeg binary here')
    failed = true
    continue
  }
  const run = (a) => spawnSync(bin, ['-hide_banner', ...a], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  const enc = run(['-encoders'])
  if (enc.status !== 0) {
    console.log(`  FAIL: -encoders failed: ${String(enc.stderr ?? enc.error).slice(0, 300)}`)
    failed = true
    continue
  }
  const encoders = parseEncoderList(enc.stdout)
  const buildconf = run(['-buildconf']).stdout ?? ''
  const r = auditEncoders(encoders, buildconf, profile, os)
  console.log(`  profile ${profile} (${os}): ${encoders.length} encoders`)
  console.log(`  encoders: ${encoders.join(', ')}`)
  if (details) {
    // Release records (CODEC-LICENSING.md) need the exact binaries' hashes and configure line.
    const probe = join(dirname(bin), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe')
    for (const f of [bin, probe].filter((p) => existsSync(p))) {
      console.log(`  sha256 ${createHash('sha256').update(readFileSync(f)).digest('hex')}  ${f}`)
    }
    console.log(buildconf.replace(/^/gm, '  | '))
  }
  if (r.ok) {
    console.log('  PASS: every encoder is allowed in this profile')
    continue
  }
  failed = true
  if (r.disallowed.length) console.log(`  FAIL: ${r.disallowed.length} disallowed encoders: ${r.disallowed.join(', ')}`)
  if (r.badFlags.length) console.log(`  FAIL: forbidden configure flags: ${r.badFlags.join(', ')}`)
}
process.exit(failed ? 1 : 0)
