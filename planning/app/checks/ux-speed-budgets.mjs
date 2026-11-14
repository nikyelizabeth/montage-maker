// check: oneoff owner=ux-speed-budgets retire-after=never
// Owns hardware lock through planning/hw.ps1; implementation belongs to perf tools.
import { measureUx } from '../../../scripts/perf/ux-startup.mjs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await measureUx({ startFresh, wait, shotsDir })
// The shared helper leaves timeout guards scheduled; all app trees are stopped above.
process.exit(process.exitCode ?? 0)
