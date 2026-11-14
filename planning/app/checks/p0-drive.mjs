// check: oneoff owner=p0-drive retire-after=never
// P0 spike driver. Run: node planning/app/checks/p0-drive.mjs
// Uses only throwaway folders under %TEMP%\mm-p0. Never touches real app data.
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const main = path.resolve('planning/app/checks/p0-main.js')
const root = path.join(os.tmpdir(), 'mm-p0')
fs.rmSync(root, { recursive: true, force: true })
const real = path.join(root, 'profile-data-long-folder-name')
fs.mkdirSync(real, { recursive: true })
const results = {}

const env = { ...process.env }
delete env.MONTAGE_USER_DATA
delete env.ELECTRON_RUN_AS_NODE

function run(args, { stdio = ['ignore', 'pipe', 'inherit'], input, waitMs = 15000 } = {}) {
  const t0 = Date.now()
  const p = spawn(electron, [main, ...args], { stdio, env })
  const lines = []
  let buf = ''
  p.stdout.on('data', (d) => {
    buf += d
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i)
      buf = buf.slice(i + 1)
      try { lines.push(JSON.parse(l)) } catch { /* electron noise */ }
    }
  })
  if (input !== undefined) p.stdin.write(input)
  const done = new Promise((res) => {
    const t = setTimeout(() => { p.kill(); res() }, waitMs)
    p.on('exit', () => { clearTimeout(t); res() })
  })
  return { p, lines, done, t0 }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function waitFor(fn, ms = 10000) {
  const t = Date.now()
  while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(50) }
  return null
}

// ---- (c) real-path lock and bypass variants ----
const short = execFileSync(
  'powershell.exe',
  ['-NoProfile', '-Command', `(New-Object -ComObject Scripting.FileSystemObject).GetFolder('${real}').ShortPath`],
  { encoding: 'utf8' }
).trim()
const junction = path.join(root, 'junction-link')
fs.symlinkSync(real, junction, 'junction')
const variants = {
  same: real,
  upperCase: real.toUpperCase(),
  shortName8dot3: short,
  junction,
  trailingSlash: real + path.sep,
  dotSegment: path.join(real, '.', ''),
}
results.shortName = short
const first = run(['lock', real, '90000'], { waitMs: 120000 })
await waitFor(() => first.lines.find((l) => l.ev === 'lock'))
results.firstGot = first.lines.find((l) => l.ev === 'lock')
results.variants = {}
for (const [k, dir] of Object.entries(variants)) {
  const r = run(['lock', dir, '1500'])
  await r.done
  const l = r.lines.find((x) => x.ev === 'lock')
  results.variants[k] = { dir, got: l?.got, ms: l?.ms }
  // an instance that got the lock here is a bypass: let it exit by itself (hold 1500)
}
// (d) additionalData delivery to the first instance from a refused second
await sleep(300)
results.secondEvents = first.lines.filter((l) => l.ev === 'second').map((l) => ({ additionalData: l.additionalData, argv: l.argv }))
// does the lock survive when the owner is killed hard?
first.p.kill()
await first.done
const after = run(['lock', real, '1000'])
await after.done
results.afterOwnerKilledGot = after.lines.find((x) => x.ev === 'lock')?.got

// ---- (a) handoff channel ----
// inherited/piped stdin: parent writes a secret, packaged-style electron child reads it
const stdinChild = run(['stdin', '3000'], { stdio: ['pipe', 'pipe', 'inherit'], input: 'SECRET-123\n' })
await stdinChild.done
results.stdinPipe = stdinChild.lines.find((l) => l.ev === 'stdin') ?? 'no data'
// stdio 'ignore' (what a detached GUI launch gives): nothing readable
const ig = run(['stdin', '1500'], { stdio: ['ignore', 'pipe', 'inherit'] })
await ig.done
results.stdinIgnore = ig.lines.find((l) => l.ev === 'stdin') ?? 'no data'
// child-created pipe: child listens on a random name, parent connects and sends a secret
const pn = 'mm-p0-' + Math.random().toString(16).slice(2)
const owner = run(['pipeowner', pn, '6000'])
await waitFor(() => owner.lines.find((l) => l.ev === 'listening'))
const t1 = Date.now()
const reply = await new Promise((res) => {
  const s = net.connect('\\\\.\\pipe\\' + pn)
  let o = ''
  s.on('connect', () => s.write('SECRET-456\n'))
  s.on('data', (d) => (o += d))
  s.on('end', () => res(o.trim()))
  s.on('error', (e) => res('error ' + e.code))
  setTimeout(() => res('timeout'), 3000)
})
results.childPipe = { reply, ms: Date.now() - t1, ownerSaw: owner.lines.find((l) => l.ev === 'pipe-data')?.got }
// DACL of the child-created pipe (Node cannot set one: default descriptor applies)
try {
  const ps = `$ErrorActionPreference='Stop'; (Get-Item '\\\\.\\pipe\\${pn}').GetAccessControl().Sddl`
  results.childPipeSddl = execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim()
} catch (e) {
  results.childPipeSddl = 'unreadable: ' + String(e.message).split('\n')[0]
}
await owner.done
fs.rmSync(root, { recursive: true, force: true })
console.log(JSON.stringify(results, null, 2))
