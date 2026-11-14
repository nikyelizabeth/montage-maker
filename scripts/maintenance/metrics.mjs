// Collect cold typecheck / build / test wall times and out/ bundle sizes for the weekly MAINT report.
// Never fails the maint run: timing errors become report rows. History: planning/reports/maint-metrics.json.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { median, growthPct, warnMetric, DEFAULT_METRIC_KEYS, summariseBundleSizes, mergeBudgets } from './lib.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const METRICS_HISTORY_PATH = path.join(root, 'planning', 'reports', 'maint-metrics.json')

function runTimed(cmd, args, label, timeoutMs = 45 * 60 * 1000) {
  const started = Date.now()
  const r = spawnSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    shell: true,
    maxBuffer: 64 * 1024 * 1024,
    timeout: timeoutMs,
    env: { ...process.env, FORCE_COLOR: '0' },
  })
  const ms = Date.now() - started
  return {
    label,
    ms,
    ok: r.status === 0 && !r.error && !r.signal,
    status: r.status,
    error: r.error ? String(r.error.message) : (r.signal ? `signal ${r.signal}` : null),
  }
}

/** Walk out/ into a relative-path -> bytes map for summariseBundleSizes. */
export function scanOutBundleFiles(outDir) {
  const map = {}
  if (!fs.existsSync(outDir)) return map
  const walk = (abs, rel) => {
    let entries = []
    try { entries = fs.readdirSync(abs, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      const a = path.join(abs, e.name)
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) walk(a, r)
      else {
        try { map[r.replace(/\\/g, '/')] = fs.statSync(a).size } catch { /* skip */ }
      }
    }
  }
  walk(outDir, '')
  return map
}

/** Cold timings + current out/ sizes. electron-vite has no per-target CLI flag, so main/renderer are sized from out/ after one full build. */
export function collectIterationMetrics({ skipTest = false, skipBuild = false, skipTypecheck = false } = {}) {
  const runs = []
  if (!skipTypecheck) runs.push(runTimed('npm', ['run', 'typecheck'], 'typecheck_ms'))
  if (!skipBuild) runs.push(runTimed('npm', ['run', 'build'], 'build_ms'))
  if (!skipTest) runs.push(runTimed('npm', ['test'], 'test_ms'))

  const by = Object.fromEntries(runs.map((r) => [r.label, r]))
  const bundles = summariseBundleSizes(scanOutBundleFiles(path.join(root, 'out')))
  return {
    date: new Date().toISOString().slice(0, 10),
    ts: new Date().toISOString(),
    typecheck_ms: by.typecheck_ms?.ms ?? null,
    build_ms: by.build_ms?.ms ?? null,
    test_ms: by.test_ms?.ms ?? null,
    bundle_main_bytes: bundles.main,
    bundle_preload_bytes: bundles.preload,
    bundle_renderer_bytes: bundles.renderer,
    bundle_renderer_entries: bundles.rendererEntries,
    runs: runs.map((r) => ({ label: r.label, ms: r.ms, ok: r.ok, error: r.error })),
  }
}

export function loadMetricsHistory(file = METRICS_HISTORY_PATH) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'))
    return Array.isArray(j.history) ? j : { budgets: j.budgets || null, history: j.history || [] }
  } catch {
    return { budgets: null, history: [] }
  }
}

/** Append one sample; if budgets missing, set them to sample * 1.30 (today + 30%). */
export function appendMetricsHistory(sample, file = METRICS_HISTORY_PATH) {
  const cur = loadMetricsHistory(file)
  const budgets = cur.budgets || mergeBudgets(null, sample)
  const history = [...cur.history, sample].slice(-52) // keep ~1 year of weekly points
  const out = { budgets, history }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n')
  return out
}

/** Build WARN rows vs 4-week median and absolute budgets. */
export function metricWarnings(history, budgets, keys = DEFAULT_METRIC_KEYS) {
  const warns = []
  const recent = history.slice(-5) // current + up to 4 prior weeks
  const prior = recent.slice(0, -1)
  const current = recent[recent.length - 1]
  if (!current) return warns
  for (const key of keys) {
    const cur = current[key]
    if (!Number.isFinite(cur)) continue
    const series = prior.map((h) => h[key]).filter((n) => Number.isFinite(n))
    const med = median(series)
    const g = growthPct(cur, med)
    if (med != null && g != null && g > 25) {
      warns.push(warnMetric(key, cur, med, budgets?.[key], `>${25}% over 4-week median (${g.toFixed(1)}%)`))
    } else if (budgets?.[key] != null && cur > budgets[key]) {
      warns.push(warnMetric(key, cur, med, budgets[key], 'over budget'))
    }
  }
  return warns
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  // Standalone: node scripts/maintenance/metrics.mjs [--no-test] [--no-build] [--no-typecheck] [--write]
  const args = new Set(process.argv.slice(2))
  const sample = collectIterationMetrics({
    skipTest: args.has('--no-test'),
    skipBuild: args.has('--no-build'),
    skipTypecheck: args.has('--no-typecheck'),
  })
  console.log(JSON.stringify(sample, null, 2))
  if (args.has('--write')) {
    const out = appendMetricsHistory(sample)
    console.log(`Wrote ${METRICS_HISTORY_PATH} (history ${out.history.length}, budgets set=${!!out.budgets})`)
  }
}
