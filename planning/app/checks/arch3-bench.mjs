// check: oneoff owner=arch3-bench retire-after=never
// ARCH-3 render baseline (in-app): runs the app's own benchmark (Performance > Benchmark) on the isolated test instance
// and saves the result. Run after `npm run build`:  node planning/app/checks/arch3-bench.mjs
// Measures: export wall time per stage (segments, stitch, final), conversion time, output size, SSIM, CPU and any verified hardware encoder.
// Does NOT measure: peak memory, cache hit/miss, preview frame rate, scrub latency (see docs/benchmarks/render-baseline.md).
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const started = Date.now()
let app
let out
try {
  app = await startFresh({ port: 9371 })
  // The benchmark generates ~150 media files and runs several encodes: allow up to 45 minutes.
  out = await app.ev(`return await window.api.perf.runBenchmark('standard')`, 45 * 60 * 1000)
} catch (e) {
  out = { error: String(e?.stack ?? e) }
} finally {
  await app?.stop()
  const file = path.join(shotsDir, 'arch3-bench-result.json')
  writeFileSync(file, JSON.stringify({ wallSeconds: Math.round((Date.now() - started) / 1000), result: out }, null, 1))
  console.log(out?.error ? `ERROR ${out.error.slice(0, 400)}` : `done: ${out?.machine ?? ''} runs=${out?.runs?.length ?? 0}`)
  console.log(file)
  process.exit(0)
}
