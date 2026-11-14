// check: oneoff owner=suite-loop retire-after=never
// Runs the full test suite N times (default 8). Kills a run after STALL_MS without output
// and prints the last lines so the stalled test is visible. Usage: node planning/app/checks/suite-loop.mjs [runs]
import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'

const runs = Number(process.argv[2] || 8)
const STALL_MS = 90_000
const files = readdirSync('test').filter((f) => f.endsWith('.test.ts')).map((f) => 'test/' + f)
const args = ['--import', './test/ts-hooks.mjs', '--test', '--test-timeout=60000', '--test-reporter=spec', ...files]
const summary = []
for (let i = 1; i <= runs; i++) {
  const t0 = Date.now()
  const res = await new Promise((resolve) => {
    const p = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let tail = []
    let last = Date.now()
    let stalled = false
    const onData = (b) => {
      last = Date.now()
      tail.push(...b.toString().split('\n'))
      if (tail.length > 40) tail = tail.slice(-40)
    }
    p.stdout.on('data', onData)
    p.stderr.on('data', onData)
    const iv = setInterval(() => {
      if (Date.now() - last > STALL_MS) { stalled = true; p.kill() }
    }, 2000)
    p.on('close', (code) => { clearInterval(iv); resolve({ code, stalled, tail }) })
  })
  const secs = ((Date.now() - t0) / 1000).toFixed(1)
  const ok = res.code === 0 && !res.stalled
  summary.push(`run ${i}: ${ok ? 'ok' : res.stalled ? 'STALLED' : 'FAIL ' + res.code} ${secs}s`)
  console.log(summary[summary.length - 1])
  if (!ok) console.log(res.tail.filter((l) => /✖|stall|timed|not ok|Error/.test(l) || true).slice(-25).join('\n'))
}
console.log(summary.join('\n'))
process.exit(summary.every((s) => s.includes(': ok')) ? 0 : 1)
