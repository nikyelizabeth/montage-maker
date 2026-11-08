// Real vendored JUCE leaf; not fake-port or actual-service production parity evidence.
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const binary = path.join(process.cwd(), 'native/audio-service/build/Release', process.platform === 'win32' ? 'mm-synth-test.exe' : 'mm-synth-test')
test('unexposed JUCE synth DSP: exact timing, adapter parity, refusal, isolation and no callback memory operations', { skip: fs.existsSync(binary) ? false : 'native synth test not built (npm run build:native)', timeout: 55000 }, () => {
  const r = spawnSync(binary, [], {encoding:'utf8',timeout:50000}), out = `${r.stdout??''}${r.stderr??''}`
  assert.equal(r.status,0,out)
  for(const expected of ['reusable one-shot synth source','test-only source host','live sampler host','dormant graph source ownership','exact offsets','block/live-like adapter parity','frequency ADSR filter LFO','track/channel isolation','bounded voice refusal','serialized cancellation before callback','finite headroom','RT allocations=0 deallocations=0','ALL PASSED']) assert.ok(out.includes(expected),`${expected}\n${out}`)
})
