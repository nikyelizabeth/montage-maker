// check: oneoff owner=SEC-packaged-probe-cookie-capture retire-after=never
// Runs the PACKAGED dev exe as `--mm-helper=cookie-probe` (headless, isolated userData under %TEMP%): set a cookie with a recognisable value,
// restart, read it back, then scan every file under userData for the plain value (cookie encryption fuse). Usage: npm run sec:cookie
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

const exe = path.resolve('dist-dev/win-unpacked/Montage Maker Dev.exe')
assert.ok(fs.existsSync(exe), 'run npm run dist first (dev channel output dist-dev)')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sec-cookie-'))
const userData = path.join(root, 'ud')
const value = 'MMPROBE-' + 'PLAINCOOKIEVALUE-' + Math.random().toString(36).slice(2, 10)

const run = (mode) => new Promise((resolve) => {
  const out = path.join(root, `out-${mode}.json`)
  const child = spawn(exe, ['--mm-helper=cookie-probe'], {
    env: { ...process.env, MM_PROBE_DIR: userData, MM_PROBE_MODE: mode, MM_PROBE_VALUE: value, MM_PROBE_OUT: out },
    stdio: 'ignore', windowsHide: true,
  })
  const t = setTimeout(() => child.kill(), 60000)
  child.once('exit', (code) => {
    clearTimeout(t)
    resolve({ code, result: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null })
  })
})

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))

const a = await run('set')
console.log('set run', JSON.stringify(a))
assert.equal(a.code, 0)
assert.equal(a.result?.ok, true)
const b = await run('get')
console.log('get run', JSON.stringify(b))
assert.equal(b.result?.value, value, 'cookie value must survive restart')

const needle = Buffer.from(value)
const files = walk(userData)
const cookieFiles = files.filter((f) => /Cookies$/i.test(f))
console.log('files scanned:', files.length, 'cookie db files:', cookieFiles.map((f) => path.relative(userData, f)).join(', ') || '(none)')
assert.ok(cookieFiles.length > 0, 'a Cookies database must exist')
const leaks = files.filter((f) => fs.readFileSync(f).includes(needle))
console.log('files containing the plain value:', leaks.length ? leaks.join(', ') : 'none')
fs.rmSync(root, { recursive: true, force: true })
assert.equal(leaks.length, 0, 'plain cookie value found on disk')
console.log('PASS packaged cookie probe: value survives restart, not present in any userData file')
