// npm run audit:release - release dependency gate (PQ-8).
// Runs `npm audit --omit=dev`, prints the versions of the bundled engines and the
// dated advisory table from docs/DEPENDENCIES.md. Exit 1 on high/critical production advisories.
import { readFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findStrayFfmpeg } from './dist-tree-check.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(join(root, p), 'utf8'))
  } catch {
    return null
  }
}
const ver = (p) => readJson(p)?.version ?? 'not installed'

function juceVersion() {
  const p = join(root, 'native/third_party/JUCE/CMakeLists.txt')
  if (!existsSync(p)) return 'not vendored'
  const m = /project\(JUCE VERSION ([\d.]+)/.exec(readFileSync(p, 'utf8'))
  return m ? m[1] : 'unknown'
}

function libvipsVersion() {
  try {
    return createRequire(join(root, 'package.json'))('sharp').versions.vips
  } catch {
    return 'not loadable'
  }
}

const ffPkg = readJson('node_modules/ffmpeg-static/package.json')
const rows = [
  ['Electron', ver('node_modules/electron/package.json')],
  ['Chromium/Node', 'see electron release notes for the Electron version above'],
  ['ffmpeg-static (npm)', ffPkg?.version ?? 'not installed'],
  ['FFmpeg binary release', ffPkg?.['ffmpeg-static']?.['binary-release-tag'] ?? 'unknown'],
  ['sharp', ver('node_modules/sharp/package.json')],
  ['libvips (bundled in @img/sharp-win32-x64)', libvipsVersion()],
  ['JUCE (vendored)', juceVersion()]
]
console.log('== Bundled engine versions ==')
for (const [k, v] of rows) console.log(`${k.padEnd(42)} ${v}`)

console.log('\n== Checked advisories (manual table, docs/DEPENDENCIES.md) ==')
const depsDoc = join(root, 'docs/DEPENDENCIES.md')
if (existsSync(depsDoc)) {
  const lines = readFileSync(depsDoc, 'utf8').split(/\r?\n/)
  const start = lines.findIndex((l) => /^##\s+Checked advisories/i.test(l))
  if (start >= 0) {
    for (let i = start + 1; i < lines.length && !/^##\s/.test(lines[i]); i++) {
      if (lines[i].trim()) console.log(lines[i])
    }
  } else console.log('(no "Checked advisories" section in docs/DEPENDENCIES.md)')
} else console.log('(docs/DEPENDENCIES.md missing)')

console.log('\n== Packaged tree: no npm ffmpeg/ffprobe binaries ==')
const stray = findStrayFfmpeg(join(root, 'dist', 'win-unpacked'))
if (stray.length > 0) {
  for (const s of stray) console.log(`FAIL: shipped ${s}`)
  process.exit(1)
}
console.log('OK: none in dist/win-unpacked (or no dist built)')

console.log('\n== npm audit --omit=dev ==')
const r = spawnSync('npm audit --omit=dev --json', { cwd: root, shell: true, encoding: 'utf8' })
let counts = null
try {
  counts = JSON.parse(r.stdout).metadata?.vulnerabilities ?? null
} catch {
  /* offline or malformed */
}
if (!counts) {
  console.log('npm audit did not return a result (offline?). Treat as UNVERIFIED.')
  console.log((r.stderr || r.stdout || '').slice(0, 400))
  process.exit(2)
}
console.log(JSON.stringify(counts))
const bad = (counts.high ?? 0) + (counts.critical ?? 0)
if (bad > 0) {
  console.log(`FAIL: ${bad} high/critical production advisories`)
  process.exit(1)
}
console.log('OK: no high/critical production advisories')
