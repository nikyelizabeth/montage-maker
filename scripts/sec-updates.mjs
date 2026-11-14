// npm run sec:updates - update hygiene report (no auto-upgrade).
// Prints current vs latest Electron, the bundled FFmpeg pin and an `npm audit --omit=dev` summary.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Parse `npm audit --json` output into severity counts. Tolerates empty/garbled input. */
export function parseAudit(text) {
  const out = { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0, ok: false }
  try {
    const v = JSON.parse(text)?.metadata?.vulnerabilities
    if (!v || typeof v !== 'object') return out
    for (const k of ['info', 'low', 'moderate', 'high', 'critical']) out[k] = Number(v[k]) || 0
    out.total = out.info + out.low + out.moderate + out.high + out.critical
    out.ok = true
  } catch {
    /* leave ok=false */
  }
  return out
}

/** Compare dotted versions (numeric parts only). Returns -1, 0 or 1. */
export function compareVersions(a, b) {
  const pa = String(a).replace(/^[^\d]*/, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0)
  const pb = String(b).replace(/^[^\d]*/, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d < 0 ? -1 : 1
  }
  return 0
}

/** Format the report lines. `latestElectron` may be null when the registry was unreachable. */
export function formatReport({ electron, latestElectron, ffmpegPin, audit }) {
  const lines = []
  if (!latestElectron) lines.push(`Electron: ${electron} (latest unknown: registry unreachable)`)
  else if (compareVersions(electron, latestElectron) < 0) lines.push(`Electron: ${electron} -> latest ${latestElectron} (UPDATE AVAILABLE)`)
  else lines.push(`Electron: ${electron} (up to date, latest ${latestElectron})`)
  lines.push(`FFmpeg pin: ${ffmpegPin ?? 'unknown'} (scripts/ffmpeg/versions.json)`)
  if (!audit.ok) lines.push('npm audit --omit=dev: unavailable')
  else
    lines.push(
      `npm audit --omit=dev: ${audit.total} advisories (critical ${audit.critical}, high ${audit.high}, moderate ${audit.moderate}, low ${audit.low}, info ${audit.info})`
    )
  return lines.join('\n')
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32', timeout: 120000 })
  return r.stdout ?? ''
}

function main() {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  let electron = String(pkg.devDependencies?.electron ?? pkg.dependencies?.electron ?? 'unknown').replace(/^[^\d]*/, '')
  try {
    electron = JSON.parse(readFileSync(join(root, 'node_modules/electron/package.json'), 'utf8')).version
  } catch {
    /* use package.json range */
  }
  let ffmpegPin = null
  try {
    ffmpegPin = JSON.parse(readFileSync(join(root, 'scripts/ffmpeg/versions.json'), 'utf8')).ffmpeg?.version ?? null
  } catch {
    /* unknown */
  }
  const latest = run('npm', ['view', 'electron', 'version']).trim()
  const latestElectron = /^\d+\.\d+\.\d+/.test(latest) ? latest : null
  console.log(formatReport({ electron, latestElectron, ffmpegPin, audit: parseAudit(run('npm', ['audit', '--omit=dev', '--json'])) }))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
