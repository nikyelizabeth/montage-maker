// check: oneoff owner=SEC-hardening-electron-ffmpeg-capture-dumps-e retire-after=never
// Runs the PACKAGED exe (dist/win-unpacked, RunAsNode fuse off) as its own headless helpers: guest wipe and llama watchdog.
// No window is created in helper mode. Usage: npm run sec:helpers
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'

const exe = path.resolve('dist-dev/win-unpacked/Montage Maker Dev.exe')
assert.ok(fs.existsSync(exe), 'run npm run dist first (dev channel output dist-dev)')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sec-helpers-'))
const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const waitExit = (child, ms) => new Promise((res) => { const t = setTimeout(() => res(null), ms); child.once('exit', (c) => { clearTimeout(t); res(c) }) })

// A pid that is certainly dead.
const dead = spawnSync(process.execPath, ['-e', '0'])
const deadPid = dead.pid || 999999
assert.ok(!alive(deadPid))

// 1) wipe helper: owner pid dead -> scrubs and removes the guest dir (name must end with the 16-hex id).
const id = 'a1b2c3d4e5f60718'
const dir = path.join(root, 'guest-' + id)
fs.mkdirSync(path.join(dir, 'sub'), { recursive: true })
fs.writeFileSync(path.join(dir, 'sub', 'x.bin'), Buffer.alloc(4096, 7))
const wipe = spawn(exe, ['--mm-helper=wipe'], { env: { ...process.env, MM_GUEST_PID: String(deadPid), MM_GUEST_ID: id, MM_GUEST_DIRS: JSON.stringify([dir]) }, stdio: 'ignore', windowsHide: true })
const wipeCode = await waitExit(wipe, 30000)
if (wipeCode === null) wipe.kill()
console.log('wipe helper exit', wipeCode, 'dir exists after:', fs.existsSync(dir))
assert.equal(fs.existsSync(dir), false)

// 2) watchdog helper: parent dead -> kills the child and exits.
const victim = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true })
const wd = spawn(exe, ['--mm-helper=watchdog'], { env: { ...process.env, MM_HELPER_ARGV: JSON.stringify([String(deadPid), String(victim.pid), '300']) }, stdio: 'ignore', windowsHide: true })
const wdCode = await waitExit(wd, 15000)
if (wdCode === null) wd.kill()
await sleep(500)
const victimAlive = alive(victim.pid)
if (victimAlive) victim.kill()
console.log('watchdog exit', wdCode, 'victim alive after:', victimAlive)
assert.equal(wdCode, 0)
assert.equal(victimAlive, false)

// 3) an unknown helper kind must NOT be treated as a helper (never run a script): checked in unit tests (helperMode); not started here to avoid opening a window.
fs.rmSync(root, { recursive: true, force: true })
console.log('PASS packaged helpers: wipe removed the guest dir, watchdog killed the orphan child and exited 0')
