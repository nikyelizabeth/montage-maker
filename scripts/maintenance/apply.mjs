// npm run maint:apply -- --level=patch|minor [--dry] [--no-isolate]
// Applies ONLY patch (default) or minor updates within the same major (Electron included), then runs typecheck, npm test, build.
// Any failure restores package.json + package-lock.json byte for byte and names the package(s) that broke. Never touches majors, FFmpeg or JUCE.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseOutdated, planUpdates, applyToPackageJson, taskFileText, slug } from './lib.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : [a, true] }))
const level = args.level === 'minor' ? 'minor' : 'patch'
if (args.level && !['patch', 'minor'].includes(args.level)) { console.error('--level must be patch or minor (majors are never applied)'); process.exit(2) }

const pj = path.join(root, 'package.json')
const lock = path.join(root, 'package-lock.json')
const run = (cmd) => { console.log(`> ${cmd}`); return spawnSync(cmd, { cwd: root, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 }) }
const STEPS = [['typecheck', 'npm run typecheck'], ['test', 'npm test'], ['build', 'npm run build']]
const tail = (r) => `${r.stdout || ''}${r.stderr || ''}`.split('\n').slice(-15).join('\n')

const origPj = fs.readFileSync(pj)
const origLock = fs.readFileSync(lock)
const restore = () => { fs.writeFileSync(pj, origPj); fs.writeFileSync(lock, origLock); run('npm install --no-audit --no-fund') }

function tryPlan(plan, steps) {
  const r = applyToPackageJson(origPj.toString('utf8'), plan)
  if (r.missing.length) return { ok: false, step: 'package.json', detail: `not found as plain x.y.z range: ${r.missing.join(', ')}` }
  fs.writeFileSync(pj, r.text)
  const inst = run('npm install --no-audit --no-fund')
  if (inst.status !== 0) return { ok: false, step: 'npm install', detail: tail(inst) }
  for (const [name, cmd] of steps) {
    const res = run(cmd)
    if (res.status !== 0) return { ok: false, step: name, detail: tail(res) }
  }
  return { ok: true }
}

function report(lines) {
  const dir = path.join(root, 'planning', 'reports')
  fs.mkdirSync(dir, { recursive: true })
  const f = path.join(dir, `MAINT-apply-${new Date().toISOString().slice(0, 10)}.md`)
  fs.writeFileSync(f, lines.join('\n') + '\n')
  console.log(`Wrote ${f}`)
}

const o = run('npm outdated --json')
let rows = []
try { rows = parseOutdated(JSON.parse(o.stdout || '{}')) } catch { console.error('Could not read npm outdated output'); process.exit(1) }
const versionsByName = {}
for (const r of rows) {
  const v = run(`npm view ${r.name} versions --json`)
  try { const j = JSON.parse(v.stdout); versionsByName[r.name] = Array.isArray(j) ? j : [j] } catch { versionsByName[r.name] = [] }
}
const plan = planUpdates(rows, versionsByName, level)
const list = plan.map((p) => `- ${p.name} ${p.from} -> ${p.to} (${p.type})`)
console.log(plan.length ? list.join('\n') : `No ${level} updates available.`)
if (!plan.length || args.dry) { if (!args.dry) report([`# MAINT apply (${level})`, '', `No ${level} updates available. Result: nothing to do.`]); process.exit(0) }

const first = tryPlan(plan, STEPS)
if (first.ok) {
  report([`# MAINT apply (${level})`, '', 'Result: applied, typecheck + npm test + build passed.', '', ...list, '', 'Review the diff of package.json/package-lock.json and commit it.'])
  process.exit(0)
}

restore()
const lines = [`# MAINT apply (${level})`, '', `Result: FAILED at ${first.step}. package.json and package-lock.json were restored exactly.`, '', 'Attempted:', ...list, '', '```', first.detail, '```', '']
const culprits = []
if (!args['no-isolate'] && plan.length > 1) {
  const failing = STEPS.filter(([n]) => n === first.step)
  for (const p of plan) {
    const r = tryPlan([p], first.step === 'npm install' ? [] : failing)
    restore()
    if (!r.ok) culprits.push({ p, r })
  }
  lines.push('## Isolation (each package alone, failing step only)', culprits.length ? culprits.map((c) => `- BROKE: ${c.p.name} ${c.p.from} -> ${c.p.to} at ${c.r.step}`).join('\n') : '- none failed alone: the failure comes from a combination', '')
} else if (plan.length === 1) culprits.push({ p: plan[0], r: first })
const queue = path.join(root, 'planning', 'queue')
for (const c of culprits) {
  const f = path.join(queue, `3600mu-MAINT-${slug(c.p.name)}-${c.p.to}.md`)
  if (fs.existsSync(f)) continue
  fs.mkdirSync(queue, { recursive: true })
  fs.writeFileSync(f, taskFileText({ id: `MAINT-${slug(c.p.name)}-${c.p.to}`, title: `Fix ${level} upgrade of ${c.p.name}`, kind: level, from: c.p.from, to: c.p.to, why: `maint:apply failed at ${c.r.step}:\n\n${c.r.detail}` }))
  lines.push(`Task file: ${path.relative(root, f)}`)
}
report(lines)
process.exit(1)
