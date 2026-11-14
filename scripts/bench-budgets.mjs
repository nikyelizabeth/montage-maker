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
  const warnOnly = budgets.profiles?.[profile]?.warnOnly === true
  const rows = []
  for (const [name, b] of Object.entries(metrics)) {
    if (b.status !== 'measured') { rows.push({ name, state: 'unmeasured', note: b.reason }); continue }
    const v = results?.[name]
    if (typeof v !== 'number') { rows.push({ name, state: 'missing', budget: b.value }); continue }
    let ok
    if (b.direction === 'zero') ok = v === 0
    else if (b.direction === 'min') ok = v >= b.value * (1 - tol)
    else ok = v <= b.value * (1 + tol)
    rows.push({ name, state: ok ? 'ok' : warnOnly ? 'WARN' : 'FAIL', budget: b.value, actual: v })
  }
  return rows
}

/** Flattens one or more planning/app/checks/video-budget.mjs outputs (the "video" profile metrics, worst case over clips). */
export function flattenVideoResults(list) {
  const out = {}
  const worst = (name, v, hi = true) => { if (typeof v === 'number') out[name] = name in out ? (hi ? Math.max(out[name], v) : Math.min(out[name], v)) : v }
  for (const r of list) {
    const sw = r.hwdec === 'off'
    for (const [key, c] of Object.entries(r.clips ?? {})) {
      if (!c.playback) continue
      if (sw) { worst('video.scrubSwDecode.p95MsWorst', c.scrub?.p95Ms); continue }
      worst('video.playback.droppedPerMinWorst', c.playback.droppedPerMin)
      worst('video.scrub.p95MsWorst', c.scrub?.p95Ms)
      for (const s of Object.values(c.shuttle ?? {})) worst('video.shuttle.worstGapMsWorst', s.worstGapMs)
      worst('video.proxy.readyMsPer10sSourceWorst', c.playback.settleToProxyMs)
      worst('video.memory.electronWorkingSetMiB', c.electronWorkingSetMiB)
      const [res, codec] = key.split('-')
      for (const [fmt, e] of Object.entries(c.exportFormats ?? {})) {
        if (res === '4k' && !fmt.includes(codec)) continue
        worst(res === '4k' ? 'video.export.xRealtimeMin4k' : 'video.export.xRealtimeMin1080', e.xRealtime, false)
      }
    }
    for (const o of Object.values(r.open ?? {})) if (o.scenes === 720) worst('video.open.openIpcMs2Hour', o.openIpcMs)
  }
  return out
}

function main() {
  const args = process.argv.slice(2)
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : undefined }
  const profile = opt('--profile') ?? 'reference'
  const tol = opt('--tolerance')
  const budgets = JSON.parse(fs.readFileSync(path.join(root, 'docs/benchmarks/budgets.json'), 'utf8'))
  // One flat results file, or one or more video-budget.mjs outputs (any file with a "clips" key), merged worst-case.
  const loaded = args.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))
  const results = !loaded.length ? null : loaded.some((r) => r.clips) ? flattenVideoResults(loaded.filter((r) => r.clips)) : loaded[0]
  const rows = compareBudgets(budgets, results, profile, tol === undefined ? undefined : Number(tol))
  for (const r of rows) console.log(`${r.state.padEnd(10)} ${r.name}${r.actual !== undefined ? ` actual=${r.actual} budget=${r.budget}` : ''}${r.note ? ` (${r.note})` : ''}`)
  const warnOnly = budgets.profiles?.[profile]?.warnOnly === true
  const fails = warnOnly ? [] : rows.filter((r) => r.state === 'FAIL' || (results && r.state === 'missing'))
  console.log(`${rows.length} metrics, ${rows.filter((r) => r.state === 'unmeasured').length} unmeasured, ${rows.filter((r) => r.state === 'WARN').length} warning (warn-only profile), ${fails.length} failing`)
  process.exitCode = fails.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
