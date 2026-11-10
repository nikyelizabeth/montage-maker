// ARCH-B1: studio framework perf gate (G1 D6(a)). Compares a run of planning/app/checks/arch-audit-perf-baseline.mjs with the
// committed baseline (planning/app/shots/arch-perf-baseline.json, same machine only):
//   studio switch p50 <= baseline +10%, timeline scroll fps >= baseline -5% (Video / Music Video), JS heap used <= +10%,
//   first contentful paint <= +10%. Music scroll fps is display-limited (high-refresh screen) and reported, not gated.
// Process cold start (5 runs) is the separate `npm run bench:coldstart`.
// Usage: npm run perf:arch            (measure, then compare)
//        npm run perf:arch:compare -- <baseline.json> <current.json>
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const BUDGETS = { switchP50: 0.10, scrollFps: 0.05, heapUsed: 0.10, fcp: 0.10 }

/** Pure: one row per metric with ok=false when the budget is exceeded or a value is missing. */
export function checkArchPerf(base, cur, budgets = BUDGETS) {
  const rows = []
  const b = base?.results ?? {}
  const c = cur?.results ?? {}
  const row = (metric, baseV, curV, limit, higherIsBetter, gate = true) => {
    const ok = !gate || (typeof curV === 'number' && typeof baseV === 'number' && (higherIsBetter ? curV >= limit : curV <= limit))
    rows.push({ metric, base: baseV ?? null, current: curV ?? null, limit: typeof limit === 'number' ? +limit.toFixed(1) : null, ok, gated: gate })
  }
  for (const s of ['video', 'music', 'combined']) {
    const bv = b.studioSwitch?.[s]?.p50
    row(`switch p50 ${s} (ms)`, bv, c.studioSwitch?.[s]?.p50, bv * (1 + budgets.switchP50), false)
  }
  for (const s of ['video', 'combined', 'music']) {
    const bv = b.scroll?.[s]?.fps
    row(`scroll fps ${s}`, bv, c.scroll?.[s]?.fps, bv * (1 - budgets.scrollFps), true, s !== 'music')
  }
  for (const s of ['video', 'music', 'combined']) {
    const bv = b.heap?.[s]?.usedMB
    row(`heap used ${s} (MB)`, bv, c.heap?.[s]?.usedMB, bv * (1 + budgets.heapUsed), false)
  }
  const bh = b.heapAfterCycle?.usedMB
  row('heap used after 5 cycles (MB)', bh, c.heapAfterCycle?.usedMB, bh * (1 + budgets.heapUsed), false)
  const bf = b.startup?.firstContentfulPaintMs
  row('first contentful paint (ms)', bf, c.startup?.firstContentfulPaintMs, bf * (1 + budgets.fcp), false)
  return { ok: !cur?.error && rows.every((r) => r.ok), error: cur?.error ?? null, rows }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [basePath = 'planning/app/shots/arch-perf-baseline.json', curPath = 'planning/app/shots/arch-perf-current.json'] = process.argv.slice(2)
  const base = JSON.parse(readFileSync(basePath, 'utf8'))
  const cur = JSON.parse(readFileSync(curPath, 'utf8'))
  if (base.machine !== cur.machine) console.log(`WARN different machine: baseline "${base.machine}" vs current "${cur.machine}"; budgets are same-machine only`)
  const r = checkArchPerf(base, cur)
  for (const x of r.rows) console.log(`${x.ok ? 'PASS' : 'FAIL'}${x.gated ? '' : ' (info)'}  ${x.metric}: ${x.current} vs baseline ${x.base} (limit ${x.limit})`)
  if (r.error) console.log(`FAIL run error: ${r.error.split('\n')[0]}`)
  console.log(r.ok ? 'perf:arch PASS (D6 budgets)' : 'perf:arch FAIL (D6 budgets)')
  process.exitCode = r.ok ? 0 : 1
}
