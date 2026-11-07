// bench:budgets - compare a flat results JSON against docs/benchmarks/budgets.json.
// Usage: npm run bench:budgets -- [results.json] [--profile reference] [--tolerance 10]
// Without a results file it only validates budgets.json (unmeasured metrics are listed, never failed).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function compareBudgets(budgets, results, profile = 'reference', tolerancePercent) {
  const tol = (tolerancePercent ?? budgets.tolerancePercent ?? 10) / 100
  const metrics = budgets.profiles?.[profile]?.metrics
  if (!metrics) throw new Error(`profile "${profile}" has no metrics`)
  const rows = []
  for (const [name, b] of Object.entries(metrics)) {
    if (b.status !== 'measured') { rows.push({ name, state: 'unmeasured', note: b.reason }); continue }
    const v = results?.[name]
    if (typeof v !== 'number') { rows.push({ name, state: 'missing', budget: b.value }); continue }
    let ok
    if (b.direction === 'zero') ok = v === 0
    else if (b.direction === 'min') ok = v >= b.value * (1 - tol)
    else ok = v <= b.value * (1 + tol)
    rows.push({ name, state: ok ? 'ok' : 'FAIL', budget: b.value, actual: v })
  }
  return rows
}

function main() {
  const args = process.argv.slice(2)
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : undefined }
  const profile = opt('--profile') ?? 'reference'
  const tol = opt('--tolerance')
  const file = args[0]
  const budgets = JSON.parse(fs.readFileSync(path.join(root, 'docs/benchmarks/budgets.json'), 'utf8'))
  const results = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
  const rows = compareBudgets(budgets, results, profile, tol === undefined ? undefined : Number(tol))
  for (const r of rows) console.log(`${r.state.padEnd(10)} ${r.name}${r.actual !== undefined ? ` actual=${r.actual} budget=${r.budget}` : ''}${r.note ? ` (${r.note})` : ''}`)
  const fails = rows.filter((r) => r.state === 'FAIL' || (results && r.state === 'missing'))
  console.log(`${rows.length} metrics, ${rows.filter((r) => r.state === 'unmeasured').length} unmeasured, ${fails.length} failing`)
  process.exitCode = fails.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
