// check: regression owner=SEC-vault-real-crash-dumps retire-after=never
// Real crash + planted key. Usage: node planning/app/checks/sec-real-crash-dump-key.mjs <main|renderer>
// Run 1: unpackaged app on isolated data, MM_TEST_HOOKS=1 MM_TEST_CRASH=<target> MM_TEST_PLANT_KEY=1 (key held in memory, protected-open marker set), crashes.
// Scan A (after the crash, before the next start) is informational: it shows whether a dump existed and held the key.
// Run 2: clean start of the same data folder (scrubs dumps written since the marker), then Scan B must find no key. Exit 1 on a key in scan B.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const target = process.argv[2]
if (target !== 'main' && target !== 'renderer') throw new Error('usage: sec-real-crash-dump-key.mjs <main|renderer>')
const repo = process.cwd()
const data = path.join(tmpdir(), 'mm-seccrash', `${target}-${Date.now()}`)
mkdirSync(data, { recursive: true })
const exe = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const since = Date.now() - 1000

async function run(extra, maxSec) {
  const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_TEST_WINDOW_MODE: 'hidden', ...extra }
  for (const k of ['MM_ENABLE_LOCK', 'MM_TEST_OPEN_PATH']) delete env[k]
  const child = spawn(exe, ['.'], { cwd: repo, env, stdio: 'ignore' })
  let exited = null
  child.on('exit', (code, signal) => { exited = { code, signal } })
  for (let i = 0; i < maxSec && !exited; i++) await wait(1000)
  await wait(1500)
  if (!exited) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  return exited
}

function dumps(dirs) {
  const out = []
  const walk = (d, depth) => {
    let names
    try { names = readdirSync(d) } catch { return }
    for (const n of names) {
      const p = path.join(d, n)
      let st
      try { st = statSync(p) } catch { continue }
      if (st.isDirectory()) { if (depth < 4) walk(p, depth + 1) } else if (/\.(dmp|mdmp|hdmp)$/i.test(n) && st.mtimeMs >= since) out.push(p)
    }
  }
  for (const d of dirs) walk(d, 0)
  return out
}
const local = process.env.LOCALAPPDATA ?? ''
const dirs = [data, path.join(local, 'CrashDumps'), path.join(local, 'Microsoft', 'Windows', 'WER', 'ReportQueue'), path.join(local, 'Microsoft', 'Windows', 'WER', 'ReportArchive')]

const crashed = await run({ MM_TEST_CRASH: target, MM_TEST_PLANT_KEY: '1' }, 40)
console.log('run1 target', target, 'data', data, 'exited', JSON.stringify(crashed))
const keyFile = path.join(data, 'planted-key.hex')
if (!existsSync(keyFile)) { console.log('FAIL: no planted-key.hex (hook did not run)'); process.exit(2) }
const hex = readFileSync(keyFile, 'utf8').trim()
const key = Buffer.from(hex, 'hex')
const scan = (files) => files.filter((f) => { const b = readFileSync(f); return b.includes(key) || b.includes(Buffer.from(hex)) })
const a = dumps(dirs)
console.log('scan A (after crash, before restart): dumps', a.length, 'with key', scan(a).length, a.map((f) => path.basename(f)).join(','))
console.log('marker present after crash:', existsSync(path.join(data, 'protected-open.json')))

const second = await run({}, 12)
console.log('run2 (clean start) exited', JSON.stringify(second))
const b = dumps(dirs)
const hit = scan(b)
console.log('scan B (after restart): dumps', b.length, 'with key', hit.length)
console.log('marker present after restart:', existsSync(path.join(data, 'protected-open.json')))
if (hit.length) { console.log('FAIL: key found in', hit.join(', ')); process.exit(1) }
console.log('PASS: no new dump holds the planted key', b.length === 0 ? '(no dump remains)' : '')
