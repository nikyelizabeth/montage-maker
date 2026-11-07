/** `npm run drill:crash [-- --long] [-- --seeds N] [-- --scenario name]`. Isolated temp dirs only. */
import { runDrill } from './drill'

const args = process.argv.slice(2)
const long = args.includes('--long')
const num = (flag: string, d: number): number => {
  const i = args.indexOf(flag)
  return i >= 0 ? Number(args[i + 1]) : d
}
const count = num('--seeds', long ? 40 : 12)
// Fixed seed set for the normal run (reproducible); randomized base for --long (printed, so a failure can be replayed with --base).
const base = num('--base', long ? Math.floor(Math.random() * 1_000_000) : 1)
const seeds = Array.from({ length: count }, (_, i) => base + i)
const scIdx = args.indexOf('--scenario')
console.log(`crash drill: ${long ? 'long' : 'fixed'} seeds ${seeds[0]}..${seeds[seeds.length - 1]} (${count} per scenario per mode)`)
const t0 = Date.now()
const s = await runDrill({ seeds, ...(scIdx >= 0 ? { scenarios: [args[scIdx + 1]!] } : {}), log: console.log })
console.log(`\n${s.cases} cases, ${s.crashes} crashes injected, ${s.failures.length} failures, ${Math.round((Date.now() - t0) / 1000)}s`)
for (const [name, v] of Object.entries(s.perScenario)) console.log(`  ${name}: ${v.ops} ops, ${v.cases} cases`)
for (const f of s.failures) console.log(`FAILED ${f.scenario} mode=${f.mode} seed=${f.seed} crashAt=${f.crashAt}\n    ${f.problems.join('\n    ')}`)
process.exit(s.failures.length ? 1 : 0)
