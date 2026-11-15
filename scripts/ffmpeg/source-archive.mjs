#!/usr/bin/env node
/**
 * Corresponding-source archive for self-built GPL FFmpeg.
 * Usage: npm run ffmpeg:source
 *
 * Packs pinned sources + build scripts + configure flags (+ config.log when present)
 * into artifacts/ffmpeg/source/montage-mirage-ffmpeg-<ver>-corresponding-source.tar.gz
 * and writes a sibling .sha256 file. Not attached to packaging until 3495f2 / release-auto.
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const art = join(root, 'artifacts', 'ffmpeg')
const srcDir = join(art, 'src')
const stage = join(art, 'source-stage')
const outDir = join(art, 'source')
const versionsPath = join(__dirname, 'versions.json')

function sha256File(p) {
  return createHash('sha256').update(readFileSync(p)).digest('hex')
}

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walkFiles(p, acc)
    else acc.push(p)
  }
  return acc
}

function main() {
  const versions = JSON.parse(readFileSync(versionsPath, 'utf8'))
  const ver = versions.ffmpeg.version
  mkdirSync(stage, { recursive: true })
  mkdirSync(outDir, { recursive: true })

  const bundleName = `montage-mirage-ffmpeg-${ver}-corresponding-source`
  const bundleDir = join(stage, bundleName)
  rmSync(bundleDir, { recursive: true, force: true })
  mkdirSync(join(bundleDir, 'sources'), { recursive: true })
  mkdirSync(join(bundleDir, 'scripts'), { recursive: true })
  mkdirSync(join(bundleDir, 'config'), { recursive: true })

  copyFileSync(versionsPath, join(bundleDir, 'scripts', 'versions.json'))
  copyFileSync(join(__dirname, 'build.mjs'), join(bundleDir, 'scripts', 'build.mjs'))
  copyFileSync(join(__dirname, 'source-archive.mjs'), join(bundleDir, 'scripts', 'source-archive.mjs'))
  copyFileSync(join(__dirname, 'msys2-build.sh'), join(bundleDir, 'scripts', 'msys2-build.sh'))
  // Montage Mirage local FFmpeg patches (LGPL-2.1+): part of the corresponding source.
  const patchDir = join(__dirname, 'patches')
  mkdirSync(join(bundleDir, 'scripts', 'patches'), { recursive: true })
  for (const name of readdirSync(patchDir)) copyFileSync(join(patchDir, name), join(bundleDir, 'scripts', 'patches', name))
  copyFileSync(join(root, 'docs', 'legal', 'FFMPEG-COMPLIANCE.md'), join(bundleDir, 'FFMPEG-COMPLIANCE.md'))

  writeFileSync(
    join(bundleDir, 'config', 'configure-flags.txt'),
    versions.configureFlags.join('\n') + '\n'
  )

  for (const extra of ['buildconf.txt', 'encoders.txt', 'download-manifest.json']) {
    const p = join(art, extra)
    if (existsSync(p)) copyFileSync(p, join(bundleDir, 'config', extra))
  }
  const configLog = join(srcDir, `ffmpeg-${ver}`, 'ffbuild', 'config.log')
  if (existsSync(configLog)) copyFileSync(configLog, join(bundleDir, 'config', 'config.log'))

  const sourceFiles = existsSync(srcDir)
    ? readdirSync(srcDir).filter((n) => {
        const st = statSync(join(srcDir, n))
        return st.isFile() && /\.(tar\.(gz|xz|bz2)|tgz|zip)$/i.test(n)
      })
    : []
  for (const name of sourceFiles) {
    copyFileSync(join(srcDir, name), join(bundleDir, 'sources', name))
  }

  const manifestLines = [
    'Montage Mirage FFmpeg corresponding source',
    `FFmpeg version: ${ver}`,
    `Generated: ${new Date().toISOString()}`,
    'Configure flags: see config/configure-flags.txt',
    '',
    'FILES'
  ]
  const files = walkFiles(bundleDir).sort()
  for (const f of files) {
    const rel = relative(bundleDir, f).replace(/\\/g, '/')
    manifestLines.push(`${sha256File(f)}  ${rel}`)
  }
  writeFileSync(join(bundleDir, 'MANIFEST.txt'), manifestLines.join('\n') + '\n')

  writeFileSync(
    join(bundleDir, 'README.txt'),
    [
      `Montage Mirage — corresponding source for bundled FFmpeg/ffprobe ${ver}`,
      '',
      'This archive is intended to satisfy GPL source-availability for the',
      'self-built ffmpeg.exe and ffprobe.exe shipped with a given app release.',
      'It is engineering packaging, not legal advice.',
      '',
      'Rebuild (Windows, MSYS2 MINGW64):',
      '  1. Install toolchain per docs/legal/FFMPEG-COMPLIANCE.md §2',
      '  2. Extract dependency sources from sources/ and install prefixes',
      '  3. Extract/configure FFmpeg with config/configure-flags.txt',
      '     (or run scripts/msys2-build.sh from a full checkout)',
      '',
      'Publish: attach this tarball to the GitHub release next to the installer',
      'and retain at least 3 years. Written-offer text is in FFMPEG-COMPLIANCE.md.',
      ''
    ].join('\n')
  )

  const tarName = `${bundleName}.tar.gz`
  const tarPath = join(outDir, tarName)
  rmSync(tarPath, { force: true })

  // On Windows prefer the system bsdtar: an MSYS/GNU tar earlier on PATH reads "C:\..." as host:path.
  const sysTar = process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar'
  const r = spawnSync(existsSync(sysTar) ? sysTar : 'tar', ['-czf', tarPath, '-C', stage, bundleName], {
    encoding: 'utf8',
    windowsHide: true
  })
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout || 'tar failed')
    console.error('If tar is unavailable, install Windows tar or run under MSYS2.')
    process.exit(1)
  }

  const hash = sha256File(tarPath)
  writeFileSync(join(outDir, `${tarName}.sha256`), `${hash}  ${tarName}\n`)
  writeFileSync(
    join(outDir, 'LATEST.txt'),
    [`path=${tarPath}`, `sha256=${hash}`, `ffmpegVersion=${ver}`, `sourcesPacked=${sourceFiles.length}`].join('\n') +
      '\n'
  )

  console.log(`Wrote ${tarPath}`)
  console.log(`SHA-256 ${hash}`)
  console.log(`Sources packed: ${sourceFiles.length} (run npm run build:ffmpeg first to download)`)
  if (sourceFiles.length === 0) {
    console.warn('WARN: no source tarballs under artifacts/ffmpeg/src — archive contains scripts/docs only.')
  }
}

main()
