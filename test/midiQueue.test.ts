import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
const exe = path.join(process.cwd(), 'native/audio-service/build/Release', process.platform === 'win32' ? 'mm-midi-test.exe' : 'mm-midi-test')
test('native MIDI SPSC core: block boundaries, late events, atomic overflow and concurrent order without callback allocation', { skip: existsSync(exe) ? false : 'native MIDI test not built', timeout: 15000 }, () => {
  const result = spawnSync(exe, [], { encoding: 'utf8', timeout: 10000, windowsHide: true })
  assert.equal(result.status, 0, `${result.stdout ?? ''}${result.stderr ?? ''}`)
  assert.match(result.stdout, /200000-event SPSC pass/)
  assert.match(result.stdout, /Expected-generation dispatch: exact precheck\/snapshot and mid-callback replacement retained/)
  assert.match(result.stdout, /RT allocations=0 deallocations=0/)
  assert.match(result.stdout, /ST6a sync input: .*callback allocations=0/)
  assert.match(result.stdout, /Retrospective MIDI history: .*4-producer torn-read stress, callback allocations=0/)
})
