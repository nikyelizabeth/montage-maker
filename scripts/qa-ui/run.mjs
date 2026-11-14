// npm run qa:ui: the permanent UI quality gate (owner directive 2026-11-07). Required for every release (REVIEW/QA tasks run it).
//   npm run qa:ui                      static stages + the harness stage (needs `npm run build`; starts the built app; use planning/hw.ps1 for the lock)
//   npm run qa:ui -- --static          static stages only (design lint, one-off control ratchet, inventory/shortcut reachability); harness stage is
//                                      then reported "untested" (high severity), so a static-only run never passes a release by itself
//   npm run qa:ui -- --matrix=nightly  all themes x 3 sizes x 2 scales (default "pr": Mirage/Light/High-contrast x 2 sizes x 2 scales)
//   npm run qa:ui -- --shards=N        run N parallel size/scale groups (default min(4, cores/2)); --shards=1 is the serial release gate
//   npm run qa:ui -- --shard=K/N      CI/local single shard (1-based K); shard 1 owns static+common; K=1..N together equal the full pr check count
//   npm run qa:ui -- --update-baselines  rewrite visual baselines (test/ui/baselines/*.png) in the same commit as a deliberate UI change
//   npm run qa:ui -- --update-controls   rewrite scripts/qa-ui/control-allowlist.json (only when lowering counts or a justified exception)
//   npm run qa:ui -- --populated         populated demo-project surfaces (every theme × 1366x768@100 + 1920x1080@125); default UIREVIEW evidence
//   npm run qa:ui -- --populated-only    populated matrix only (skips static + empty-state harness)
// Output: planning/reports/qa-ui-<version>.md. Exit 1 when any critical/high check fails or is untested.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { cpus, tmpdir } from 'node:os'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { scanRenderer, findExcess } from '../design-check.mjs'
import { renderReport, summarize } from './report.mjs'

// Every temp dir this gate creates (result folders, focus logs) is removed when the process ends, also after a failure.
// MM_KEEP_TEMP=1 keeps them for debugging. Weekly `npm run maint:check` prunes anything a killed run left behind.
const createdTemps = []
function makeTemp(prefix) {
  const dir = mkdtempSync(path.join(tmpdir(), prefix))
  createdTemps.push(dir)
  return dir
}
process.on('exit', () => {
  if (process.env.MM_KEEP_TEMP === '1') return
  for (const d of createdTemps) { try { rmSync(d, { recursive: true, force: true }) } catch { /* best effort */ } }
})
import { parseShard } from './shard.mjs'
import { appendCheckStat } from '../../planning/app/checks/lib/check-stats.mjs'
export { parseShard, plannedShardCheckCount, plannedAllShardsCheckCount, PR_CHECK_TOTAL, prComboCheckCount } from './shard.mjs'

/** Append one qa:ui stage/result row to planning/logs/check-stats.jsonl (local only). */
function recordQaStat(check, ms, result, retried = false) {
  try { appendCheckStat({ check, ms, result, retried }) } catch { /* never break the gate */ }
}

/** OS-level input tools are forbidden in harness checks (use CDP Input.* or DOM events). */
const OS_INPUT_BANNED = [
  /SendKeys/i,
  /System\.Windows\.Forms/i,
  /user32.*keybd_event/i,
  /mouse_event\s*\(/i,
  /SendInput\s*\(/i,
  /\brobotjs\b/i,
  /@nut-tree/i,
  /\bnut-js\b/i,
  /\bpyautogui\b/i,
  /\bxdotool\b/i,
  /\bAutoHotkey\b/i,
  /powershell[^\n]{0,80}-c[^\n]{0,80}\[System\.Windows/i
]

/** Fail the run if any planning/app/checks script uses OS-level keyboard/mouse injection. */
export function guardOsLevelInput(checksRoot = 'planning/app/checks') {
  const hits = []
  const walk = (p) => {
    if (!existsSync(p)) return
    if (statSync(p).isDirectory()) {
      for (const n of readdirSync(p)) walk(path.join(p, n))
      return
    }
    if (!/\.(mjs|js|ps1)$/i.test(p)) return
    const text = readFileSync(p, 'utf8')
    for (const re of OS_INPUT_BANNED) {
      if (re.test(text)) hits.push(`${p} matches ${re}`)
    }
  }
  walk(checksRoot)
  return hits
}

/** Count lines in MM_TEST_FOCUS_LOG (suppress:* = prevented steals; steal:* = foreground activations; reveal:* = showInactive). */
export function countFocusLog(file) {
  if (!file || !existsSync(file)) return { total: 0, suppress: 0, steal: 0, reveal: 0, moved: 0 }
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
  let suppress = 0
  let steal = 0
  let reveal = 0
  let moved = 0
  for (const line of lines) {
    if (line.includes('\tsuppress:')) suppress++
    else if (line.includes('\tsteal:')) steal++
    else if (line.includes('\treveal:')) reveal++
    else if (line.includes('\tdesktop:moved:')) moved++
  }
  return { total: lines.length, suppress, steal, reveal, moved }
}

const ROOT = 'src/renderer/src'
const CONTROL_ALLOWLIST = 'scripts/qa-ui/control-allowlist.json'
const HARNESS = 'planning/app/checks/qa-ui-harness.mjs'
const POPULATED_HARNESS = 'planning/app/checks/qa-ui-populated.mjs'
export const HARNESS_RESULTS = 'planning/app/shots/qa-ui/results.json'
export const POPULATED_RESULTS = 'planning/app/shots/qa-ui-populated/results.json'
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
const HARNESS_MINUTES = { smoke: 15, pr: 90, nightly: 240, populated: 60 }

/** Populated demo-project surface matrix (UIREVIEW evidence). */
async function populatedStage(argv) {
  if (!existsSync('out/main/index.js')) return [{ stage: 'populated', id: 'built app', status: 'fail', severity: 'high', detail: 'out/ missing: run `npm run build` first' }]
  const args = [POPULATED_HARNESS, `--repo=${process.cwd()}`]
  if (argv.includes('--update-baselines')) args.push('--update-baselines')
  const only = argv.find((a) => a.startsWith('--only='))
  if (only) args.push(only)
  const minutes = Number((argv.find((a) => a.startsWith('--harness-timeout=')) ?? '').slice(18)) || HARNESS_MINUTES.populated
  const resultFile = path.join(makeTemp('mm-qa-populated-'), 'results.json')
  args.push(`--result-file=${resultFile}`)
  console.log('qa:ui: populated harness (demo projects)')
  const r = await runHarness(['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'planning/hw.ps1', 'check', ...args],
    { timeoutMs: minutes * 60000, node: 'powershell.exe', shotsDir: 'planning/app/shots/qa-ui-populated', env: { ...process.env, MM_LANE: process.env.MM_LANE ?? (path.basename(process.cwd()) === 'montage-maker-laneb' ? 'B' : 'A') } })
  if (r.status !== 0 || r.timedOut || !existsSync(resultFile)) {
    return [{ stage: 'populated', id: 'populated harness', status: 'fail', severity: 'high', detail: `no completed results (exit ${r.status}, timeout ${r.timedOut}): ${r.stderr.slice(-300)}` }]
  }
  const results = JSON.parse(readFileSync(resultFile, 'utf8'))
  mkdirSync(path.dirname(POPULATED_RESULTS), { recursive: true })
  writeFileSync(POPULATED_RESULTS, JSON.stringify(results, null, 2))
  return results
}

/**
 * Runs the harness as an async child with a hard time limit. On timeout the whole process tree (the harness AND the Electron apps it started) is
 * killed and the stage fails with a message. A heartbeat line every 60 s shows elapsed time and the screenshots written so far, so a slow run is
 * distinguishable from a stalled one.
 */
export function runHarness(args, { timeoutMs, heartbeatMs = 60000, shotsDir = 'planning/app/shots/qa-ui', node = process.execPath, env = process.env } = {}) {
  return new Promise((resolve) => {
    // Default test windows to background (showInactive) so qa:ui does not steal the owner's focus/keyboard.
    const harnessEnv = { ...env }
    // desktop = background + moved to another virtual desktop when one exists (docs/TESTING-WINDOWS.md).
    if (!harnessEnv.MM_TEST_WINDOW_MODE) harnessEnv.MM_TEST_WINDOW_MODE = 'desktop'
    if (!harnessEnv.MM_TEST_FOCUS_LOG) {
      const dir = makeTemp('mm-qa-focus-')
      harnessEnv.MM_TEST_FOCUS_LOG = path.join(dir, 'focus.log')
    }
    const child = spawn(node, args, { env: harnessEnv, stdio: ['ignore', 'inherit', 'pipe'], windowsHide: true })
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

/** Resolve --shard=K/N vs --shards=N into the size/scale groups the harness coordinator should run. */
export function resolveShardGroups(argv, matrix = 'pr') {
  const only = argv.find((a) => a.startsWith('--only='))
  const shardOne = argv.find((a) => a.startsWith('--shard='))
  const shardMany = argv.find((a) => a.startsWith('--shards='))
  if (shardOne && shardMany) throw new Error('use either --shard=K/N or --shards=N, not both')
  if (shardOne) {
    const { index, count } = parseShard(shardOne.slice(8))
    const all = splitCombos(matrix, only?.slice(7) ?? '', count)
    if (index > all.length) throw new Error(`--shard=${index}/${count} but only ${all.length} size/scale group(s)`)
    return { groups: [all[index - 1]], shardIndex: index, shardCount: count, skipCommon: index > 1 }
  }
  const groups = splitCombos(matrix, only?.slice(7) ?? '', shardMany ? Number(shardMany.slice(9)) : undefined)
  return { groups, shardIndex: null, shardCount: groups.length, skipCommon: false }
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
  const { groups, shardIndex, skipCommon } = resolveShardGroups(argv, matrix)
  // Single CI shard: run one group; skip common rows on K>1 (shard 1 owns them). Multi-shard / default: coordinator as before.
  if (shardIndex != null) {
    const resultFile = path.join(makeTemp('mm-qa-shard-'), 'results.json')
    const shardArgs = [...args, `--repo=${process.cwd()}`, `--combos=${groups[0].join(',')}`, `--result-file=${resultFile}`, ...(skipCommon ? ['--skip-common'] : [])]
    console.log(`qa:ui: shard ${shardIndex} combos=${groups[0].join(',')} common=${skipCommon ? 'skip' : 'run'}`)
    const r = await runHarness(['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'planning/hw.ps1', 'check', ...shardArgs],
      { timeoutMs: Math.min(minutes, 8) * 60000, node: 'powershell.exe', env: { ...process.env, MM_LANE: process.env.MM_LANE ?? (path.basename(process.cwd()) === 'montage-maker-laneb' ? 'B' : 'A') } })
    if (r.status !== 0 || r.timedOut || !existsSync(resultFile)) return [{ stage: 'harness', id: 'harness run', status: 'fail', severity: 'high', detail: `no completed results (exit ${r.status}, timeout ${r.timedOut}): ${r.stderr.slice(-300)}` }]
    const results = JSON.parse(readFileSync(resultFile, 'utf8'))
    writeFileSync(HARNESS_RESULTS, JSON.stringify(results, null, 2))
    return results
  }
  // Take one hardware lock around all children, rather than serializing them on separate locks.
  // The coordinator is this harness file's --coordinator mode, reached through hw.ps1.
  const resultDir = makeTemp('mm-qa-results-')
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
  const osHits = guardOsLevelInput()
  if (osHits.length) {
    console.error('qa:ui: FAIL — OS-level input tools are forbidden in planning/app/checks (use CDP Input.* or DOM events):')
    for (const h of osHits) console.error(' ', h)
    process.exit(1)
  }
  if (!process.env.MM_TEST_WINDOW_MODE) process.env.MM_TEST_WINDOW_MODE = 'desktop'
  if (!process.env.MM_TEST_FOCUS_LOG) {
    const dir = makeTemp('mm-qa-focus-')
    process.env.MM_TEST_FOCUS_LOG = path.join(dir, 'focus.log')
  }
  const windowMode = process.env.MM_TEST_WINDOW_MODE
  const focusLog = process.env.MM_TEST_FOCUS_LOG
  const shardOne = argv.find((a) => a.startsWith('--shard='))
  const shard = shardOne ? parseShard(shardOne.slice(8)) : null
  const populatedOnly = argv.includes('--populated-only')
  const wantPopulated = argv.includes('--populated') || populatedOnly
  // Shard K>1 skips static/click-count so the four shard result sets stay disjoint and sum to the full pr count.
  const qaStarted = Date.now()
  const head = populatedOnly || (shard && shard.index !== 1) ? [] : [...staticStages(argv), clickCountStage()]
  const main = populatedOnly ? [] : await harnessStage(argv)
  const populated = wantPopulated ? await populatedStage(argv) : []
  const results = [...head, ...main, ...populated]
  // Flake/timing log: one row per stage result + one whole-run row (retried stays false until a driver retries).
  const perMs = results.length ? Math.round((Date.now() - qaStarted) / results.length) : 0
  for (const r of results) recordQaStat(`qa-ui:${r.stage}:${r.id}`, perMs, r.status, false)
  recordQaStat('qa-ui', Date.now() - qaStarted, summarize(results).ok ? 'pass' : 'fail', false)
  const s = summarize(results)
  const focus = countFocusLog(focusLog)
  const file = `planning/reports/qa-ui-${pkg.version}.md`
  mkdirSync('planning/reports', { recursive: true })
  const matrixName = (argv.find((a) => a.startsWith('--matrix=')) ?? '--matrix=pr').slice(9)
  const mode = populatedOnly ? 'populated only'
    : argv.includes('--static') ? 'static only'
    : shard ? `shard ${shard.index}/${shard.count} (${matrixName} matrix)`
    : wantPopulated ? `full (${matrixName} matrix) + populated`
    : `full (${matrixName} matrix)`
  writeFileSync(file, renderReport({
    version: pkg.version,
    date: new Date().toISOString().slice(0, 10),
    results,
    meta: {
      Mode: mode,
      'Test window mode': windowMode,
      'Focus log': `${focus.total} events (suppress ${focus.suppress}, steal ${focus.steal}, reveal ${focus.reveal}, moved to desktop ${focus.moved})`
    }
  }))
  for (const r of results.filter((x) => x.status !== 'pass')) console.log(`${r.status.toUpperCase().padEnd(8)} [${r.severity}] ${r.stage}: ${r.id} ${r.detail}`)
  console.log(`qa:ui: ${s.ok ? 'PASS' : 'FAIL'} (pass ${s.passed}, fail ${s.failed}, untested ${s.untested}, blocking ${s.blockers.length}) -> ${file}`)
  console.log(`qa:ui: MM_TEST_WINDOW_MODE=${windowMode}; focus log ${focus.total} (suppress ${focus.suppress}, steal ${focus.steal}, reveal ${focus.reveal}, moved to desktop ${focus.moved}) -> ${focusLog}`)
  process.exit(s.ok ? 0 : 1)
}
