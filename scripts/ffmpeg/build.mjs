#!/usr/bin/env node
/**
 * Self-built GPL FFmpeg driver (LEGAL-ffmpeg-own-build-ship-and-source).
 * Usage: npm run build:ffmpeg
 *
 * Downloads pinned sources (versions.json), extracts FFmpeg, then builds
 * dependency prefix + static ffmpeg.exe/ffprobe.exe via MSYS2 MINGW64.
 * Does NOT install toolchains or start Docker Desktop. Exit 2 = owner action needed.
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { PROFILES, auditEncoders, parseEncoderList } from './profiles.mjs'
import { stageNotices } from './notices.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const art = join(root, 'artifacts', 'ffmpeg')
const srcDir = join(art, 'src')
const versionsPath = join(__dirname, 'versions.json')

const EXIT_OWNER = 2

// Distribution profile (scripts/ffmpeg/profiles.json): `--profile public-safe` builds the allow-listed-encoders binary
// into artifacts/ffmpeg/public-safe/bin and stages it in vendor/ffmpeg-public-safe; default `private` is unchanged.
const profileArg = process.argv.indexOf('--profile')
const profile = profileArg >= 0 ? process.argv[profileArg + 1] : 'private'
if (!PROFILES.includes(profile)) {
  console.error(`unknown --profile ${profile} (use ${PROFILES.join(' or ')})`)
  process.exit(1)
}

function loadVersions() {
  return JSON.parse(readFileSync(versionsPath, 'utf8'))
}

function sha256File(p) {
  return createHash('sha256').update(readFileSync(p)).digest('hex')
}

function msysRoot() {
  const candidates = [
    process.env.MM_MSYS2_ROOT,
    'C:\\msys64',
    'C:\\tools\\msys64'
  ].filter(Boolean)
  for (const c of candidates) {
    if (existsSync(join(c, 'msys2_shell.cmd')) || existsSync(join(c, 'usr', 'bin', 'bash.exe'))) {
      return c
    }
  }
  return null
}

function dockerEngineOk() {
  const r = spawnSync('docker', ['info'], { encoding: 'utf8', windowsHide: true })
  if (r.status !== 0) return false
  return /Server Version:/i.test(r.stdout ?? '') || /Server:\s*\n/i.test(r.stdout ?? '')
}

function wslDistroOk() {
  const r = spawnSync('wsl', ['-l', '-q'], { encoding: 'utf8', windowsHide: true })
  if (r.status !== 0) return false
  const text = (r.stdout ?? '').replace(/\0/g, '').trim()
  return text.length > 0 && !/no installed distributions/i.test(text)
}

function printOwnerActions(status) {
  console.error('')
  console.error('Manager: owner action — FFmpeg toolchain not ready (docs/legal/FFMPEG-COMPLIANCE.md §2)')
  console.error('Detected:')
  console.error(`  MSYS2:          ${status.msys ?? 'absent'}`)
  console.error(`  Docker engine:  ${status.docker ? 'ok' : 'not reachable'}`)
  console.error(`  WSL distro:     ${status.wsl ? 'present' : 'none installed'}`)
  console.error('')
  console.error('Pick one (no purchase):')
  console.error('  1) Install MSYS2 from https://www.msys2.org/ then in MINGW64:')
  console.error('       pacman -Syu')
  console.error('       pacman -S --needed base-devel mingw-w64-x86_64-toolchain mingw-w64-x86_64-nasm mingw-w64-x86_64-pkgconf git')
  console.error('     Confirm C:\\msys64\\mingw64\\bin\\gcc.exe exists, then re-run: npm run build:ffmpeg')
  console.error('  2) Start Docker Desktop until `docker info` shows a Server section, then re-run.')
  console.error('  3) Elevated: wsl --install -d Ubuntu  (then prefer option 1 for Windows .exe)')
  console.error('')
}

async function download(url, dest, expectSha) {
  mkdirSync(dirname(dest), { recursive: true })
  if (existsSync(dest)) {
    if (expectSha) {
      const got = sha256File(dest)
      if (got !== expectSha) {
        console.warn(`hash mismatch for cached ${dest}; re-downloading`)
        rmSync(dest)
      } else {
        console.log(`cached ok ${dest}`)
        return dest
      }
    } else {
      console.log(`cached (no pin) ${dest}`)
      return dest
    }
  }
  console.log(`download ${url}`)
  // Some hosts (GitLab) refuse the default Node user agent with 406.
  const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'curl/8.5.0', Accept: '*/*' } })
  if (!res.ok || !res.body) {
    throw new Error(`download failed ${res.status} ${url}`)
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest))
  const got = sha256File(dest)
  if (expectSha && got !== expectSha) {
    throw new Error(`SHA-256 mismatch for ${dest}: expected ${expectSha}, got ${got}`)
  }
  console.log(`  sha256 ${got}`)
  return dest
}

function archiveName(url, id, version) {
  try {
    const u = new URL(url)
    const base = u.pathname.split('/').filter(Boolean).pop() || `${id}-${version}.tar.gz`
    if (base === 'download') return `${id}-${version}.tar.gz`
    return base
  } catch {
    return `${id}-${version}.tarball`
  }
}

async function downloadAll(versions) {
  mkdirSync(srcDir, { recursive: true })
  const items = [
    { id: 'ffmpeg', version: versions.ffmpeg.version, url: versions.ffmpeg.url, sha256: versions.ffmpeg.sha256 }
  ]
  for (const lib of versions.libraries) {
    items.push({ id: lib.id, version: lib.version, url: lib.url, sha256: lib.sha256 })
  }
  const results = []
  for (const it of items) {
    const name = archiveName(it.url, it.id, it.version)
    const dest = join(srcDir, name)
    try {
      await download(it.url, dest, it.sha256 || null)
      results.push({ ...it, path: dest, sha256: sha256File(dest) })
    } catch (err) {
      console.error(`WARN: could not download ${it.id}: ${err.message ?? err}`)
      results.push({ ...it, path: null, error: String(err.message ?? err) })
    }
  }
  writeFileSync(
    join(art, 'download-manifest.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2)
  )
  return results
}

function extractFfmpeg(versions, downloads) {
  const ff = downloads.find((d) => d.id === 'ffmpeg' && d.path)
  if (!ff?.path) {
    console.error('FFmpeg tarball missing; cannot extract.')
    return false
  }
  const out = join(srcDir, `ffmpeg-${versions.ffmpeg.version}`)
  if (existsSync(join(out, 'configure'))) {
    console.log(`already extracted ${out}`)
    return true
  }
  mkdirSync(srcDir, { recursive: true })
  // Prefer tar.exe (Windows 10+) for .tar.xz
  // Run inside srcDir with a bare file name: GNU tar (Git/MSYS) reads "C:\..." as a remote host.
  const r = spawnSync('tar', ['-xf', basename(ff.path)], { cwd: srcDir, encoding: 'utf8', windowsHide: true })
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout || 'tar extract failed')
    return false
  }
  // Upstream extracts to ffmpeg-6.1.1/
  if (!existsSync(join(out, 'configure'))) {
    console.error(`expected ${out}/configure after extract`)
    return false
  }
  return true
}

function toMsysPath(winPath) {
  return winPath.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`)
}

function runMsysBuild(msys) {
  const bash = join(msys, 'usr', 'bin', 'bash.exe')
  const msysScript = toMsysPath(join(__dirname, 'msys2-build.sh'))
  const nodeMsys = toMsysPath(process.execPath)
  const nodeDir = toMsysPath(dirname(process.execPath))
  console.log(`MSYS2 build via ${bash}`)
  console.log(`NODE=${nodeMsys}`)
  const r = spawnSync(
    bash,
    [
      '--login',
      '-c',
      `export MSYSTEM=MINGW64; export PATH="${nodeDir}:/mingw64/bin:/usr/bin:$PATH"; export NODE="${nodeMsys}"; export MM_FFMPEG_PROFILE="${profile}"; bash "${msysScript}"`
    ],
    {
      windowsHide: true,
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, MSYSTEM: 'MINGW64', NODE: process.execPath, MM_FFMPEG_PROFILE: profile }
    }
  )
  return r.status === 0
}

async function main() {
  const versions = loadVersions()
  mkdirSync(art, { recursive: true })

  const status = {
    msys: msysRoot(),
    docker: dockerEngineOk(),
    wsl: wslDistroOk()
  }

  console.log('Montage Mirage FFmpeg build scaffold')
  console.log(`  FFmpeg ${versions.ffmpeg.version} (${versions.ffmpeg.tag})`)
  console.log(`  configure flags: ${versions.configureFlags.length}`)

  // Always attempt downloads so source-archive can run offline later when possible.
  const downloads = await downloadAll(versions)
  const downloaded = downloads.filter((d) => d.path).length
  console.log(`downloads: ${downloaded}/${downloads.length} ok`)

  if (!status.msys) {
    printOwnerActions(status)
    console.error('Result: blocked on toolchain (downloads may still have succeeded).')
    process.exit(EXIT_OWNER)
  }

  if (!extractFfmpeg(versions, downloads)) {
    console.error('Result: extract failed')
    process.exit(1)
  }

  const ok = runMsysBuild(status.msys)
  if (!ok) {
    console.error('Result: MSYS2 FFmpeg build failed')
    process.exit(1)
  }

  const binDir = profile === 'private' ? join(art, 'bin') : join(art, profile, 'bin')
  const ffmpegBin = join(binDir, 'ffmpeg.exe')
  const ffprobeBin = join(binDir, 'ffprobe.exe')
  if (!existsSync(ffmpegBin) || !existsSync(ffprobeBin)) {
    console.error(`Result: expected binaries missing under ${binDir}`)
    process.exit(1)
  }

  // Packaging audit: a public-safe binary that contains a disallowed encoder is never staged.
  const enc = spawnSync(ffmpegBin, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true })
  const conf = spawnSync(ffmpegBin, ['-hide_banner', '-buildconf'], { encoding: 'utf8', windowsHide: true })
  const audit = auditEncoders(parseEncoderList(enc.stdout ?? ''), conf.stdout ?? '', profile, 'win')
  if (!audit.ok) {
    console.error(`Result: ${profile} audit failed: disallowed encoders [${audit.disallowed.join(', ')}], flags [${audit.badFlags.join(', ')}]`)
    process.exit(1)
  }

  // Stage for electron-builder extraResources (vendor/ffmpeg → resources/ffmpeg). Public-safe stages separately.
  const vendorDir = join(root, 'vendor', profile === 'private' ? 'ffmpeg' : `ffmpeg-${profile}`)
  mkdirSync(vendorDir, { recursive: true })
  for (const name of [
    'ffmpeg.exe',
    'ffprobe.exe',
    'libgcc_s_seh-1.dll',
    'libwinpthread-1.dll',
    'libstdc++-6.dll',
    'libvpl-2.dll',
    'libz-1.dll'
  ]) {
    const src = join(binDir, name)
    if (existsSync(src)) {
      const dest = join(vendorDir, name)
      writeFileSync(dest, readFileSync(src))
      console.log(`staged ${dest}`)
    }
  }
  // The LGPL build ships its licence texts and NOTICE next to the programs (resources/ffmpeg).
  if (profile === 'public-safe') {
    stageNotices(vendorDir)
    console.log(`staged licence notices in ${vendorDir}`)
  }

  console.log('')
  console.log(`Built ${ffmpegBin}`)
  console.log(`Built ${ffprobeBin}`)
  console.log('Next: npm run ffmpeg:source')
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
