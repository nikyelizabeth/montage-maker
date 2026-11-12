// DAW-ASIO2: runs native/audio-service/test/device_test.cpp (fake ASIO-like device, no driver): backend availability
// reasons, ASIO in/out pairing, buffer/rate negotiation from driver-reported lists, refusal -> revert to the last working
// setup, held driver -> clean failure, driver-initiated reset/rate change noticed exactly once.
// Skipped (with the reason) when the native test program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-device-test.exe' : 'mm-device-test')
const skip = fs.existsSync(exe) ? false : 'native device test program not built (npm run build:native)'

test('native device session: fake ASIO device tests pass', { skip, timeout: 55000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['backend list', 'buffer/rate negotiation', 'open, refusal and revert', 'driver reset']) assert.ok(out.includes(part), `ran: ${part}`)
})
