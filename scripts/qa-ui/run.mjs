// npm run qa:ui: the permanent UI quality gate (owner directive 2026-11-07). Required for every release (REVIEW/QA tasks run it).
//   npm run qa:ui                      static stages + the harness stage (needs `npm run build`; starts the built app; use planning/hw.ps1 for the lock)
//   npm run qa:ui -- --static          static stages only (design lint, one-off control ratchet, inventory/shortcut reachability); harness stage is
//                                      then reported "untested" (high severity), so a static-only run never passes a release by itself
//   npm run qa:ui -- --matrix=nightly  all themes x 3 sizes x 2 scales (default "pr": Mirage/Light/High-contrast x 2 sizes x 2 scales)
//   npm run qa:ui -- --update-baselines  rewrite visual baselines (test/ui/baselines/*.png) in the same commit as a deliberate UI change
//   npm run qa:ui -- --update-controls   rewrite scripts/qa-ui/control-allowlist.json (only when lowering counts or a justified exception)
// Output: planning/reports/qa-ui-<version>.md. Exit 1 when any critical/high check fails or is untested.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { cpus, tmpdir } from 'node:os'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { scanRenderer, findExcess } from '../design-check.mjs'
import { renderReport, summarize } from './report.mjs'

const ROOT = 'src/renderer/src'
const CONTROL_ALLOWLIST = 'scripts/qa-ui/control-allowlist.json'
const HARNESS = 'planning/app/checks/qa-ui-harness.mjs'
export const HARNESS_RESULTS = 'planning/app/shots/qa-ui/results.json'
const CONTROL = /<(?:button|select|input|textarea)\b/g

/** Counts raw native controls (button/select/input/textarea) per renderer file outside src/renderer/src/ui (the shared library). Lines with "qa-ui-allow" are skipped. */
export function scanControls(root = ROOT) {
  const res = {}
  const walk = (p) => {
    if (statSync(p).isDirectory()) for (const n of readdirSync(p)) walk(path.join(p, n))
    else if (p.endsWith('.tsx')) {
      const key = p.split(path.sep).join('/')
      if (key.startsWith(`${ROOT}/ui/`)) return
      let n = 0
      for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) if (!line.includes('qa-ui-allow')) n += (line.match(CONTROL) ?? []).length
      if (n) res[key] = n
    }
  }
  walk(root)
  return res
}

const sh = (args, timeout = 600000) => spawnSync(process.execPath, args, { encoding: 'utf8', timeout, windowsHide: true })

function staticStages(argv) {
  const out = []
  // 1. design standard: raw colours and font sizes (3435h slice D)
  const allow = existsSync('scripts/design-check-allowlist.json') ? JSON.parse(readFileSync('scripts/design-check-allowlist.json', 'utf8')) : {}
  const excess = findExcess(scanRenderer(), allow)
  out.push({ stage: 'lint', id: 'design-tokens: raw colours / font sizes within allowlist', status: excess.length ? 'fail' : 'pass', severity: 'high', detail: excess.map((e) => `${e.file} ${e.count} raw ${e.rule} (allowed ${e.allowed})`).join('; ') })
  // 2. one-off controls: raw native controls outside the shared library must not grow
  const current = scanControls()
  if (argv.includes('--update-controls')) writeFileSync(CONTROL_ALLOWLIST, JSON.stringify(Object.fromEntries(Object.entries(current).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n')
  const ctlAllow = existsSync(CONTROL_ALLOWLIST) ? JSON.parse(readFileSync(CONTROL_ALLOWLIST, 'utf8')) : {}
  const grown = Object.entries(current).filter(([f, n]) => n > (ctlAllow[f] ?? 0)).map(([f, n]) => `${f} ${n} (allowed ${ctlAllow[f] ?? 0})`)
  out.push({ stage: 'lint', id: 'one-off controls: raw button/select/input outside ui/ within allowlist (use the shared library)', status: grown.length ? 'fail' : 'pass', severity: 'high', detail: grown.join('; ') })
  // 3. inventory / shortcut map / Ctrl K reachability (frozen fixture)
  const t = sh(['--import', './test/ts-hooks.mjs', '--test', 'test/uiReachability.test.ts'])
  const tail = `${t.stdout ?? ''}${t.stderr ?? ''}`.split(/\r?\n/).filter((l) => /^# (tests|pass|fail)|not ok/.test(l)).join(' | ')
  out.push({ stage: 'functional', id: 'feature reachability vs inventory + shortcut map unchanged (test/uiReachability.test.ts)', status: t.status === 0 ? 'pass' : 'fail', severity: 'critical', detail: t.status === 0 ? '' : tail })
  return out
}

/** Default harness budget in minutes per matrix (the harness only writes results at its very end, so a stall is otherwise silent). Override: --harness-timeout=<minutes>. */
const HARNESS_MINUTES = { smoke: 15, pr: 90, nightly: 240 }

/**
 * Runs the harness as an async child with a hard time limit. On timeout the whole process tree (the harness AND the Electron apps it started) is
 * killed and the stage fails with a message. A heartbeat line every 60 s shows elapsed time and the screenshots written so far, so a slow run is
 * distinguishable from a stalled one.
 */
export function runHarness(args, { timeoutMs, heartbeatMs = 60000, shotsDir = 'planning/app/shots/qa-ui', node = process.execPath, env = process.env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(node, args, { env, stdio: ['ignore', 'inherit', 'pipe'], windowsHide: true })
    const started = Date.now()
    let stderr = ''
    let timedOut = false
    let settled = false
    child.stderr.on('data', (b) => { stderr = (stderr + b).slice(-2000) })
    const shots = () => { try { return readdirSync(shotsDir).filter((f) => f.endsWith('.png')).length } catch { return 0 } }
    const beat = setInterval(() => console.log(`qa:ui: harness running ${Math.round((Date.now() - started) / 1000)} s, ${shots()} screenshots so far (limit ${Math.round(timeoutMs / 60000)} min)`), heartbeatMs)
    const done = (status) => {
      if (settled) return
      settled = true
      clearTimeout(limit)
      clearInterval(beat)
      resolve({ status, timedOut, stderr, seconds: Math.round((Date.now() - started) / 1000), shots: shots() })
    }
    const limit = setTimeout(() => {
      timedOut = true
      if (child.pid) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
      child.kill()
      setTimeout(() => done(null), 3000)
    }, timeoutMs)
    child.on('error', (e) => { stderr += String(e.message); done(null) })
    child.on('exit', (code) => done(code))
  })
}

/** Reserve whole ranges together so existing apps and other workers cannot share debugging ports. */
export async function reservePortRanges(count, span = 16) {
  const held = []
  const listen = (port) => new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => resolve(server))
  })
  const close = (servers) => Promise.all(servers.map((s) => new Promise((r) => s.close(r))))
  try {
    const ports = []
    for (let i = 0; i < count; i++) {
      let found = false
      for (let attempt = 0; attempt < 100 && !found; attempt++) {
        const group = []
        try {
          const first = await listen(0)
          group.push(first)
          const base = first.address().port
          if (base + span > 65535) throw new Error('range overflow')
          for (let offset = 1; offset < span; offset++) group.push(await listen(base + offset))
          held.push(...group)
          ports.push(base)
          found = true
        } catch { await close(group) }
      }
      if (!found) throw new Error('No free QA debugging port range')
    }
    return { ports, release: () => close(held) }
  } catch (error) { await close(held); throw error }
}

/** Keep themes together: later themes intentionally inherit the previous surface navigation. */
export function splitCombos(matrix = 'pr', only = '', count = Math.min(4, Math.max(1, Math.floor(cpus().length / 2)))) {
  if (!Number.isInteger(count) || count < 1) throw new Error('--shards must be a positive integer')
  const sizes = matrix === 'nightly' ? ['1366x768', '1920x1080', '3440x1440'] : matrix === 'smoke' ? ['1366x768'] : ['1366x768', '1920x1080']
  const combos = sizes.flatMap((s) => (matrix === 'smoke' ? [100] : [100, 150]).map((scale) => `${s}@${scale}`)).filter((c) => !only || c === only)
  if (!combos.length) throw new Error(`Unknown --only=${only}`)
  const groups = Array.from({ length: Math.min(count, combos.length) }, () => [])
  combos.forEach((c, i) => groups[Math.floor(i * groups.length / combos.length)].push(c))
  return groups
}

/** Shards own disjoint matrix rows; common driver rows are emitted by shard zero only. */
export function mergeResults(shards) {
  const seen = new Set()
  const rows = shards.flat()
  for (const r of rows) {
    const key = JSON.stringify([r.stage, r.id])
    if (seen.has(key)) throw new Error(`Duplicate shard result: ${r.stage}: ${r.id}`)
    seen.add(key)
  }
  return rows
}

async function harnessStage(argv) {
  const matrix = (argv.find((a) => a.startsWith('--matrix=')) ?? '--matrix=pr').slice(9)
  if (argv.includes('--static')) return [{ stage: 'harness', id: 'visual + axe + taskbar + clipping + pop-out + undo (harness not run: --static)', status: 'untested', severity: 'high', detail: 'run `npm run qa:ui` without --static' }]
  if (!existsSync('out/main/index.js')) return [{ stage: 'harness', id: 'built app', status: 'fail', severity: 'high', detail: 'out/ missing: run `npm run build` first' }]
  const args = [HARNESS, `--matrix=${matrix}`]
  if (argv.includes('--update-baselines')) args.push('--update-baselines')
  const only = argv.find((a) => a.startsWith('--only='))
  if (only) args.push(only)
  const minutes = Number((argv.find((a) => a.startsWith('--harness-timeout=')) ?? '').slice(18)) || HARNESS_MINUTES[matrix] || 90
  const shardArg = argv.find((a) => a.startsWith('--shards='))
  const groups = splitCombos(matrix, only?.slice(7) ?? '', shardArg ? Number(shardArg.slice(9)) : undefined)
  // Take one hardware lock around all children, rather than serializing them on separate locks.
  // The coordinator is this harness file's --coordinator mode, reached through hw.ps1.
  const resultDir = mkdtempSync(path.join(tmpdir(), 'mm-qa-results-'))
  const merged = path.join(resultDir, 'results.json')
  const r = await runHarness(['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'planning/hw.ps1', 'check', HARNESS,
    '--coordinator', `--results-dir=${resultDir}`, `--repo=${process.cwd()}`, `--groups=${groups.map((g) => g.join(',')).join('/')}`, ...args.slice(1)],
    { timeoutMs: minutes * 60000, node: 'powershell.exe', env: { ...process.env, MM_LANE: process.env.MM_LANE ?? (path.basename(process.cwd()) === 'montage-maker-laneb' ? 'B' : 'A') } })
  if (r.status !== 0 || r.timedOut || !existsSync(merged)) return [{ stage: 'harness', id: 'harness run', status: 'fail', severity: 'high', detail: `no completed results (exit ${r.status}, timeout ${r.timedOut}): ${r.stderr.slice(-300)}` }]
  console.log(`qa:ui: merged results ${merged}`)
  const results = JSON.parse(readFileSync(merged, 'utf8'))
  writeFileSync(HARNESS_RESULTS, JSON.stringify(results, null, 2))
  return results
}

/** Click-count stage: reads the stored results of planning/app/checks/ux-click-count.mjs (new build vs the 1.6.6 baseline) and fails high below `min` reduction. */
export function clickCountStage(dir = 'planning/app/shots', min = 0.25) {
  const id = `video-job click count: at least ${Math.round(min * 100)}% fewer clicks than 1.6.6 (stored ux-click-count results)`
  const load = (f) => (existsSync(path.join(dir, f)) ? JSON.parse(readFileSync(path.join(dir, f), 'utf8')) : null)
  const now = load('ux-click-count-results.json')
  const old = load('ux-click-count-results-old.json')
  if (!now || !old) return { stage: 'functional', id, status: 'untested', severity: 'high', detail: 'results missing: run planning/app/checks/ux-click-count.mjs (and with --baseline on 1.6.6)' }
  const measured = (r) => new Map(r.filter((x) => x.job > 0 && x.status === 'measured' && Number.isFinite(x.clicks)).map((x) => [x.job, x.clicks]))
  const a = measured(now)
  const b = measured(old)
  const jobs = [...a.keys()].filter((j) => b.has(j))
  const newSum = jobs.reduce((s, j) => s + a.get(j), 0)
  const oldSum = jobs.reduce((s, j) => s + b.get(j), 0)
  if (!jobs.length || oldSum === 0) return { stage: 'functional', id, status: 'untested', severity: 'high', detail: 'no job measured in both result files' }
  const red = 1 - newSum / oldSum
  return { stage: 'functional', id, status: red >= min ? 'pass' : 'fail', severity: 'high', detail: `${jobs.length} jobs: ${oldSum} -> ${newSum} clicks (${(red * 100).toFixed(1)}% fewer)` }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2)
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const results = [...staticStages(argv), clickCountStage(), ...(await harnessStage(argv))]
  const s = summarize(results)
  const file = `planning/reports/qa-ui-${pkg.version}.md`
  mkdirSync('planning/reports', { recursive: true })
  writeFileSync(file, renderReport({ version: pkg.version, date: new Date().toISOString().slice(0, 10), results, meta: { Mode: argv.includes('--static') ? 'static only' : `full (${(argv.find((a) => a.startsWith('--matrix=')) ?? '--matrix=pr').slice(9)} matrix)` } }))
  for (const r of results.filter((x) => x.status !== 'pass')) console.log(`${r.status.toUpperCase().padEnd(8)} [${r.severity}] ${r.stage}: ${r.id} ${r.detail}`)
  console.log(`qa:ui: ${s.ok ? 'PASS' : 'FAIL'} (pass ${s.passed}, fail ${s.failed}, untested ${s.untested}, blocking ${s.blockers.length}) -> ${file}`)
  process.exit(s.ok ? 0 : 1)
}
