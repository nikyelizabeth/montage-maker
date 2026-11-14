#!/usr/bin/env node
/**
 * Release gate for the public-safe FFmpeg profile (owner decision 2026-11-13 02:15: release builds ship the LGPL
 * public-safe FFmpeg; H.264/AAC only through the Windows encoders).
 *
 * Usage: npm run ffmpeg:release-gate -- [--resources <dist/win-unpacked/resources>] [--source-dir <artifacts/ffmpeg/source>]
 *          [--assets <comma-separated draft release asset names>]
 * Exits 1 (release refused) when the packaged FFmpeg was configured with --enable-gpl / --enable-nonfree / libx264 /
 * libx265, contains an encoder off the public-safe allow-list, lacks a required encoder (h264_mf, aac_mf), when an npm
 * ffmpeg-static/ffprobe-static binary is packaged, when the LGPL/GPL texts or NOTICE-FFmpeg.txt are not next to the
 * packaged FFmpeg, or when the FFmpeg corresponding-source archive is missing (locally, and from the draft release's
 * assets when --assets is given).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FORBIDDEN_PUBLIC_SAFE_PATHS, leakedAsarBinaries } from './dist-profile.mjs'
import { auditEncoders, parseEncoderList } from './profiles.mjs'
import { NOTICE_FILES } from './notices.mjs'

/** Configure fragments that refuse a release whatever the allow-list says. */
export const FORBIDDEN_BUILDCONF = ['--enable-gpl', '--enable-nonfree', 'libx264', 'libx265']
/** Encoders a Windows public-safe release must contain (H.264 and AAC have no other public-safe path there). */
export const REQUIRED_WIN_ENCODERS = ['h264_mf', 'aac_mf']
export const SOURCE_ARCHIVE = /corresponding-source\.tar\.gz$/

/**
 * Pure gate. `encoders` = names from `ffmpeg -encoders`; `buildconf` = `ffmpeg -buildconf` text; `leaked` = packaged
 * npm static binaries; `sourceArchives` = local archive file names; `releaseAssets` = draft asset names or null (not checked).
 */
export function releaseGate({ encoders, buildconf, leaked = [], sourceArchives = [], releaseAssets = null, os = 'win', noticeFiles = NOTICE_FILES }) {
  const problems = []
  for (const f of NOTICE_FILES) if (!noticeFiles.includes(f)) problems.push(`licence notice missing next to the packaged FFmpeg: ${f} (npm run ffmpeg:notices)`)
  for (const f of FORBIDDEN_BUILDCONF) if (buildconf.includes(f)) problems.push(`packaged FFmpeg buildconf contains ${f}`)
  const audit = auditEncoders(encoders, buildconf, 'public-safe', os)
  if (audit.disallowed.length) problems.push(`encoders not allowed in public-safe: ${audit.disallowed.join(', ')}`)
  if (os === 'win') for (const e of REQUIRED_WIN_ENCODERS) if (!encoders.includes(e)) problems.push(`required encoder missing: ${e} (rebuild with npm run build:ffmpeg -- --profile public-safe)`)
  for (const p of leaked) problems.push(`npm static FFmpeg binary packaged: ${p}`)
  if (!sourceArchives.some((n) => SOURCE_ARCHIVE.test(n))) problems.push('FFmpeg corresponding-source archive missing (artifacts/ffmpeg/source)')
  if (releaseAssets && !releaseAssets.some((n) => SOURCE_ARCHIVE.test(n))) problems.push('FFmpeg corresponding-source archive is not attached to the draft release')
  return { ok: problems.length === 0, problems }
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
  const args = process.argv.slice(2)
  const opt = (name, dflt) => {
    const i = args.indexOf(name)
    return i < 0 ? dflt : args[i + 1]
  }
  const resources = opt('--resources', join(root, 'dist', 'win-unpacked', 'resources'))
  const sourceDir = opt('--source-dir', join(root, 'artifacts', 'ffmpeg', 'source'))
  const assetsArg = opt('--assets', null)
  const bin = join(resources, 'ffmpeg', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
  if (!existsSync(bin)) {
    console.log(`ffmpeg:release-gate FAIL: no packaged FFmpeg at ${bin}`)
    process.exit(1)
  }
  const run = (a) => spawnSync(bin, ['-hide_banner', ...a], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  const enc = run(['-encoders'])
  if (enc.status !== 0) {
    console.log(`ffmpeg:release-gate FAIL: ${bin} -encoders failed`)
    process.exit(1)
  }
  const leaked = FORBIDDEN_PUBLIC_SAFE_PATHS.filter((p) => existsSync(join(resources, p)))
  try {
    const { listPackage } = await import('@electron/asar')
    leaked.push(...leakedAsarBinaries(listPackage(join(resources, 'app.asar'), {})).map((p) => `app.asar${p}`))
  } catch (err) {
    console.log(`ffmpeg:release-gate FAIL: could not list app.asar (${err.message})`)
    process.exit(1)
  }
  const r = releaseGate({
    encoders: parseEncoderList(enc.stdout),
    buildconf: run(['-buildconf']).stdout ?? '',
    leaked,
    sourceArchives: existsSync(sourceDir) ? readdirSync(sourceDir) : [],
    noticeFiles: readdirSync(join(resources, 'ffmpeg')),
    releaseAssets: assetsArg === null ? null : assetsArg.split(',').map((s) => s.trim()).filter(Boolean)
  })
  console.log(`ffmpeg:release-gate ${bin}`)
  for (const p of r.problems) console.log(`  FAIL: ${p}`)
  console.log(r.ok ? '  PASS: public-safe FFmpeg release gate' : '  Release refused.')
  process.exit(r.ok ? 0 : 1)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
