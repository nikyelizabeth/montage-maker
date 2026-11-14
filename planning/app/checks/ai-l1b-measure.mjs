// check: oneoff owner=ai-l1b-measure retire-after=never
// AI-L1b measurement with the PRODUCTION LlamaServer + createPrepare (hash re-verify, safe unzip, args/env builder, watchdog).
// Files come from %TEMP%\mm-l1b\models (ai-l1b-fetch.mjs). Usage:
//   node ai-l1b-measure.mjs <vulkan|cpu>          start, 50 tokens x2, memory, stop, check the pid is gone
//   node ai-l1b-measure.mjs <vulkan|cpu> orphan   start, print pid, then hard-kill this process (watchdog must kill the server)
//   node ai-l1b-measure.mjs alive <pid>           prints whether the pid still exists
import '../../../test/ts-hooks.mjs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
if (process.argv[2] === 'alive') {
  console.log('pid', process.argv[3], 'alive:', alive(Number(process.argv[3])))
  process.exit(0)
}
const variant = process.argv[2]
const { LlamaServer, createPrepare, defaultWatchdog } = await import('../../../src/main/ai/llamaServer.ts')
const { MODELS } = await import('../../../src/shared/models.ts')
const root = path.join(os.tmpdir(), 'mm-l1b', 'models')

let pid = 0
const { spawn } = await import('node:child_process')
const srv = new LlamaServer({
  prepare: createPrepare(root, MODELS, () => variant),
  watchdog: (p) => defaultWatchdog(p),
  spawn: (exe, args, o) => { const c = spawn(exe, args, { ...o, stdio: 'ignore', windowsHide: true }); pid = c.pid; return c },
  startTimeoutMs: 300_000
})
const mem = async (p) => {
  const { stdout } = await run('tasklist', ['/FI', `PID eq ${p}`, '/FO', 'CSV', '/NH'])
  return stdout.trim()
}
const t0 = Date.now()
const ep = await srv.start()
const cold = Date.now() - t0
console.log('variant', variant, 'cold start ms', cold, 'pid', pid)
if (process.argv[3] === 'orphan') {
  console.log('ORPHAN pid', pid)
  process.kill(process.pid, 'SIGKILL')
}
const gen = async () => {
  const r = await fetch(`${ep.baseUrl}/completion`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${ep.key}` },
    body: JSON.stringify({ prompt: 'Write a short story about a lighthouse keeper and a storm.', n_predict: 50, temperature: 0.7, cache_prompt: false })
  })
  const j = await r.json()
  return { status: r.status, tokens: j.tokens_predicted, predicted_per_second: j.timings?.predicted_per_second, prompt_per_second: j.timings?.prompt_per_second }
}
console.log('gen1', JSON.stringify(await gen()))
console.log('gen2', JSON.stringify(await gen()))
console.log('process after generation (tasklist: name, pid, session, #, mem)', await mem(pid))
await srv.stop()
await new Promise((r) => setTimeout(r, 500))
console.log('after stop: pid alive =', alive(pid))
