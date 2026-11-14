// check: oneoff owner=pq1-forced-crash retire-after=never
// PQ-1: forced crash in the real app. Usage: node planning/app/checks/pq1-forced-crash.mjs <main|renderer>
// Launches the unpackaged app on isolated data under %TEMP% with MM_TEST_HOOKS=1 MM_TEST_CRASH=<target>, waits for it to crash,
// then lists <data>\logs and <data>\crashDumps and prints the process-gone / forced-crash log lines.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const target = process.argv[2]
if (target !== 'main' && target !== 'renderer') throw new Error('usage: pq1-forced-crash.mjs <main|renderer>')
const repo = process.cwd()
const data = path.join(tmpdir(), 'mm-pq1', `${target}-${Date.now()}`)
mkdirSync(data, { recursive: true })
const exe = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1', MM_TEST_CRASH: target }
for (const k of ['MM_ENABLE_LOCK', 'MM_TEST_OPEN_PATH']) delete env[k]
const child = spawn(exe, ['.'], { cwd: repo, env, stdio: 'ignore' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let exited = null
child.on('exit', (code, signal) => { exited = { code, signal } })
// main: process exits by itself; renderer: the app shuts down after render-process-gone.
for (let i = 0; i < 40 && !exited; i++) await wait(1000)
await wait(1500)
if (!exited) { spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) }
console.log('target', target, 'data', data, 'exited', JSON.stringify(exited))
const walk = (d, depth = 0) => {
  if (!existsSync(d) || depth > 3) return
  for (const n of readdirSync(d)) {
    const p = path.join(d, n)
    const s = statSync(p)
    if (/crash|log|dump|\.dmp$/i.test(p.slice(data.length))) console.log(s.isDirectory() ? 'dir ' : 'file', path.relative(data, p), s.isDirectory() ? '' : s.size)
    if (s.isDirectory()) walk(p, depth + 1)
  }
}
walk(data)
const logDir = path.join(data, 'logs')
if (existsSync(logDir)) {
  for (const n of readdirSync(logDir)) {
    if (!/\.log$/.test(n)) continue
    const lines = readFileSync(path.join(logDir, n), 'utf8').split('\n').filter((l) => /forced-crash|process-gone|render-process|previous-run/.test(l))
    console.log(`--- ${n}: ${lines.length} matching lines`)
    for (const l of lines.slice(0, 8)) console.log(l.slice(0, 300))
  }
} else console.log('no logs dir')
