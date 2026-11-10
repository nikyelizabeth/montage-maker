// WJ-2: creator-journey runner (`npm run journeys [-- --protected] [-- --skip-run]`).
// Runs the currently possible stages of docs/journeys/*.md as real in-app harness runs (save, graceful quit, relaunch, canonical hashes),
// writes docs/journeys/results/<version>.json + .md, updates the Journeys table in docs/HEALTH.md and exits 1 when a stage that passed
// in the previous recorded run now fails or is not run (WJ-3 regression gate).
// J1 Musician now: stages 1-3, 4 and 8 (harness runs below). Others are recorded "not yet available". Nothing is mocked: a stage whose
// harness did not run is "not-run", a missing metric is "unknown".
// `--skip-run` re-reads the last harness result files (planning/app/shots/*.json) instead of launching the app (used to re-render the report).
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version
const args = process.argv.slice(2)
const withProtected = args.includes('--protected')
const skipRun = args.includes('--skip-run')
const resultsDir = path.join(root, 'docs', 'journeys', 'results')
const shots = path.join(root, 'planning', 'app', 'shots')
mkdirSync(resultsDir, { recursive: true })

const hw = (script, ...extra) => spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'planning/hw.ps1', 'check', script, ...extra], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 15 * 60 * 1000 })
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null } }

/** One harness run: { id, script, args, out } -> { id, exit, results, timings, wallSeconds, protectedRun }. */
function runHarness(h) {
  const outFile = path.join(shots, h.out)
  const started = Date.now()
  let exit = null
  if (!skipRun) {
    const r = hw(h.script, ...h.args)
    exit = r.status
    console.log(String(r.stdout).split('\n').filter((l) => /^(PASS|FAIL)|passed|timings/.test(l)).join('\n'))
    if (r.status !== 0 && r.stderr) console.log(String(r.stderr).slice(-400))
  }
  const j = readJson(outFile)
  return { id: h.id, exit, results: j?.results ?? [], timings: j?.timings ?? {}, wallSeconds: skipRun ? null : Math.round((Date.now() - started) / 100) / 10, ran: !!j && (skipRun || existsSync(outFile)) }
}

// Which harness check belongs to which J1 stage (first matching rule wins; unmatched checks belong to stage 2, the recording stage).
const D18_RULES = [
  [8, /^Mix as|^project saved|saved (file|project)|graceful|^reopen|no video was created/],
  [3, /mixer|strip|stems?\b/i],
  [1, /first launch|Home|New Music Project|opens in Music Studio|PIN set|encryption on/]
]
const stageOfD18 = (name) => D18_RULES.find(([, re]) => re.test(name))?.[0] ?? 2

const J1_STAGES = [
  { n: 1, title: 'New song', milestone: '1.6.5' },
  { n: 2, title: 'Record instruments/vocals', milestone: '1.6.6 basic; 1.6.7 protected placement', note: 'test clock inputs and the on-screen MIDI keyboard; no physical interface or controller' },
  { n: 3, title: 'Mix and master', milestone: '1.6.12', note: 'gain/pan/mute/solo, stems and WAV/FLAC/MP3 only; no processors, no LUFS/true-peak targets' },
  { n: 4, title: 'Import camera footage', milestone: '1.6.3', note: 'generated 2 s test clip, not real camera footage' },
  { n: 5, title: 'Sync/edit music video', notAvailable: '1.6.12 Combined' },
  { n: 6, title: 'Cover artwork', notAvailable: '1.7.2 Image core' },
  { n: 7, title: 'Vertical promo variants', notAvailable: '1.8.4 linked variations' },
  { n: 8, title: 'Export/archive/reopen', milestone: '1.6.6 basic save/WAV', note: 'save + Mix as WAV/FLAC/MP3 and reopen; no archive package (1.8.21)' }
]

const runs = [
  runHarness({ id: 'daw-d18-journey', script: 'planning/app/checks/daw-d18-journey.mjs', args: [], out: 'daw-d18-journey.json' }),
  runHarness({ id: 'j1-stage4-footage', script: 'planning/app/checks/j1-stage4-footage.mjs', args: [], out: 'j1-stage4-footage.json' })
]
if (withProtected) runs.push(runHarness({ id: 'daw-d18-journey --protected', script: 'planning/app/checks/daw-d18-journey.mjs', args: ['--protected'], out: 'daw-d18-journey-protected.json' }))
// Music Video reference production (QA-combined-project-end-to-end-journey, re-run every release). Reported on its own: its steps are
// not J1 stages, so it never changes the J1 numbers or the exit code.
const ref = runHarness({ id: 'combined-e2e-journey', script: 'planning/app/checks/combined-e2e-journey.mjs', args: [], out: 'combined-e2e-journey.json' })
const refJson = readJson(path.join(shots, 'combined-e2e-journey.json'))

const d18 = runs[0], s4 = runs[1]
const byStage = new Map()
const add = (n, c, run) => { const s = byStage.get(n) ?? []; s.push({ ...c, run: run.id }); byStage.set(n, s) }
for (const c of d18.results) add(stageOfD18(c.name), c, d18)
for (const c of s4.results) add(4, c, s4)
if (withProtected) for (const c of runs[2].results) add(stageOfD18(c.name), { ...c, name: `(protected) ${c.name}` }, runs[2])

const totalMark = (run, ...keys) => keys.map((k) => run.timings?.[k]).filter((v) => typeof v === 'number')
const stages = J1_STAGES.map((s) => {
  if (s.notAvailable) return { stage: s.n, title: s.title, status: 'not-yet-available', detail: `not yet available (release ${s.notAvailable})` }
  const cs = byStage.get(s.n) ?? []
  const failed = cs.filter((c) => !c.pass)
  const status = cs.length === 0 ? 'not-run' : failed.length ? 'fail' : 'pass'
  const ranToEnd = (r) => r.ran && !r.results.some((c) => c.name === 'journey ran to the end' && !c.pass)
  const crashes = (s.n === 4 ? [s4] : [d18]).filter((r) => r.ran && !ranToEnd(r)).length
  return {
    stage: s.n, title: s.title, status, milestone: s.milestone, checks: { passed: cs.length - failed.length, total: cs.length }, failed: failed.map((c) => c.name),
    // Cumulative seconds from first launch in the harness run (see `timings` below); per-stage time is not isolated yet.
    crashes, dataLoss: failed.some((c) => /hash|identical|unchanged|bytes|saved|lost|dropped/i.test(c.name)) ? 'possible (see failed checks)' : 0,
    workarounds: 'none in the UI (the harness answers file dialogs and drives the test audio clock)',
    xruns: 'unknown (measured by daw-d18-busy-capture, not by this runner)', note: s.note ?? ''
  }
})
const possible = stages.filter((s) => s.status !== 'not-yet-available')
const passing = possible.filter((s) => s.status === 'pass')

const prevFile = existsSync(path.join(resultsDir, `${version}.json`)) ? path.join(resultsDir, `${version}.json`) : readdirSync(resultsDir).filter((f) => f.endsWith('.json')).sort().at(-1)
const prev = prevFile ? readJson(path.isAbsolute(prevFile) ? prevFile : path.join(resultsDir, prevFile)) : null
const regressions = (prev?.journeys?.J1?.stages ?? []).filter((p) => p.status === 'pass').filter((p) => stages.find((s) => s.stage === p.stage)?.status !== 'pass').map((p) => ({ stage: p.stage, was: 'pass', now: stages.find((s) => s.stage === p.stage)?.status }))

const out = {
  version, date: new Date().toISOString(), host: process.env['COMPUTERNAME'] ?? null, mode: skipRun ? 'skip-run (re-rendered from the last harness result files)' : 'live',
  harnesses: runs.map((r) => ({ id: r.id, exit: r.exit, checks: r.results.length, failed: r.results.filter((c) => !c.pass).length, wallSeconds: r.wallSeconds, timings: r.timings })),
  journeys: { J1: { title: 'Musician', possible: possible.length, passing: passing.length, total: J1_STAGES.length, stages } },
  referenceProduction: { id: ref.id, exit: ref.exit, checks: ref.results.length, failed: ref.results.filter((c) => !c.pass).length, steps: refJson?.steps ?? null, perf: refJson?.perf ?? null },
  regressions
}
writeFileSync(path.join(resultsDir, `${version}.json`), JSON.stringify(out, null, 1) + '\n')

const md = [
  `# Journey results ${version}`, '',
  `Run ${out.date} (${out.mode}). Real app harness runs with save, graceful quit and relaunch; canonical content hashes. A missing metric is unknown, not zero.`, '',
  `## J1 Musician: ${passing.length} passing / ${possible.length} possible / ${J1_STAGES.length} total`, '',
  '| Stage | Result | Checks | Crashes | Data loss | Workarounds | xruns | Note |', '|---|---|---|---|---|---|---|---|',
  ...stages.map((s) => s.status === 'not-yet-available' ? `| ${s.stage}. ${s.title} | ${s.detail} | | | | | | |` : `| ${s.stage}. ${s.title} | **${s.status}** | ${s.checks.passed}/${s.checks.total} | ${s.crashes} | ${s.dataLoss} | ${s.workarounds} | ${s.xruns} | ${s.note} |`),
  '', '## Harness runs', '', '| Harness | Exit | Checks | Failed | Wall s | Timings (s from first launch) |', '|---|---|---|---|---|---|',
  ...out.harnesses.map((h) => `| ${h.id} | ${h.exit ?? 'n/a'} | ${h.checks} | ${h.failed} | ${h.wallSeconds ?? 'n/a'} | ${JSON.stringify(h.timings)} |`),
  '', `## Music Video reference production (${ref.results.length - out.referenceProduction.failed}/${ref.results.length} checks)`, '',
  '| Step | Verdict | Note |', '|---|---|---|',
  ...Object.entries(refJson?.steps ?? {}).map(([k, v]) => `| ${k} | ${v.verdict} | ${v.note ?? ''} |`),
  '', regressions.length ? `## Regressions\n\n${regressions.map((r) => `- Stage ${r.stage}: ${r.was} -> ${r.now}`).join('\n')}` : 'No regression against the previous recorded run.',
  '', ...stages.filter((s) => s.failed?.length).flatMap((s) => [`Failed in stage ${s.stage}:`, ...s.failed.map((f) => `- ${f}`)]), ''
].join('\n')
writeFileSync(path.join(resultsDir, `${version}.md`), md)

// HEALTH.md: the J1 row's runtime column.
const healthFile = path.join(root, 'docs', 'HEALTH.md')
let health = readFileSync(healthFile, 'utf8')
health = health.replace(/^(\| \[J1 Musician\].*?\|) [^|]*\|$/m, `$1 ${passing.length} / ${possible.length} possible (${version}, [results](journeys/results/${version}.md)) |`)
writeFileSync(healthFile, health)

console.log(`J1 Musician: ${passing.length} passing / ${possible.length} possible / ${J1_STAGES.length} total`)
for (const s of stages) console.log(` stage ${s.stage} ${s.title}: ${s.status}${s.checks ? ` (${s.checks.passed}/${s.checks.total})` : ''}`)
console.log(`Music Video reference production: ${ref.results.length - out.referenceProduction.failed}/${ref.results.length} checks`, JSON.stringify(Object.fromEntries(Object.entries(refJson?.steps ?? {}).map(([k, v]) => [k, v.verdict]))))
if (regressions.length) { console.log('REGRESSION:', JSON.stringify(regressions)); process.exit(1) }
process.exit(passing.length === possible.length ? 0 : 1)
