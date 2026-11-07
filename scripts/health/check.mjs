// MT-2/MT-4 ratchet. Fails ONLY on NEW serious regressions versus docs/benchmarks/health-baseline.json:
//   - a dependency cycle (strongly connected component) not in the baseline
//   - a boundary violation (file+rule+specifier) not in the baseline
//   - a function that is at/above the complexity threshold and not listed (or listed lower) in the baseline
//   - a parse error in a source file
// Historical debt is reported, never failed. `--update` rewrites the baseline from the current tree.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { collect } from './metrics.mjs'

const root = process.cwd()
const baselinePath = path.join(root, 'docs', 'benchmarks', 'health-baseline.json')
const current = collect(root)

if (process.argv.includes('--update')) {
  writeFileSync(baselinePath, JSON.stringify(current, null, 2) + '\n')
  console.log(`Baseline rewritten: ${path.relative(root, baselinePath)}`)
  process.exit(0)
}
if (!existsSync(baselinePath)) { console.error('No baseline: run `node scripts/health/check.mjs --update` once.'); process.exit(2) }
const base = JSON.parse(readFileSync(baselinePath, 'utf8'))

const cycleKey = (c) => [...c].sort().join('|')
const baseCycles = new Set(base.cycles.map(cycleKey))
const baseViolations = new Set(base.boundaryViolations.map((v) => `${v.file}|${v.rule}|${v.specifier}`))
const baseHigh = new Map(base.complexity.high.map((f) => [f.id, f.complexity]))

const failures = []
for (const c of current.cycles) {
  // A cycle that only lost members is not new; one that gained members or is entirely new is.
  const key = cycleKey(c)
  if (baseCycles.has(key)) continue
  const subsetOfOld = base.cycles.some((old) => c.every((f) => old.includes(f)))
  if (!subsetOfOld) failures.push(`NEW dependency cycle: ${c.join(', ')}`)
}
for (const v of current.boundaryViolations) if (!baseViolations.has(`${v.file}|${v.rule}|${v.specifier}`)) failures.push(`NEW boundary violation: ${v.file}: ${v.rule} (${v.specifier})`)
for (const f of current.complexity.high) {
  const was = baseHigh.get(f.id)
  if (was === undefined) failures.push(`NEW high-complexity function: ${f.id} = ${f.complexity} (threshold ${current.complexityThreshold})`)
  else if (f.complexity > was) failures.push(`Complexity grew in already-high function: ${f.id} ${was} -> ${f.complexity}`)
}
for (const e of current.parseErrors) failures.push(`Parse error: ${e.file}: ${e.error}`)

const t = current.totals
console.log(`Health check vs baseline: ${current.cycles.length} cycles (baseline ${base.cycles.length}), ${current.boundaryViolations.length} boundary violations (baseline ${base.boundaryViolations.length}), ${t.highComplexityFunctions} high-complexity functions (baseline ${base.totals.highComplexityFunctions}), duplication ${current.duplication.percent}% (baseline ${base.duplication.percent}%).`)
if (current.duplication.percent > base.duplication.percent + 1) console.log(`NOTE duplication rose by more than 1 point (reported, not failed).`)
if (failures.length) {
  for (const f of failures) console.error('FAIL ' + f)
  console.error(`Health check FAILED: ${failures.length} new serious regression(s). If intentional, review and run: node scripts/health/check.mjs --update`)
  process.exit(1)
}
console.log('Health check OK: no new serious regression (historical debt is reported only).')
