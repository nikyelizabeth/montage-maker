// Runs the native disk-streaming sample core tests (native/audio-service/test/sample_stream_test.cpp): preload head, background
// block reader, RAM budget + LRU eviction, read failures, and a concurrent audio-thread integrity check. Skipped when not built.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-sample-stream-test.exe' : 'mm-sample-stream-test')
const skip = fs.existsSync(exe) ? false : 'native sample stream test program not built (npm run build:native)'

test('native sample stream: head, streaming, budget, eviction, failures, concurrency', { skip, timeout: 55000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /sample stream: all passed/)
})
