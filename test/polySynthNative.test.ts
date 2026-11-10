// Real vendored JUCE leaf; not fake-port or actual-service production parity evidence.
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const binary = path.join(process.cwd(), 'native/audio-service/build/Release', process.platform === 'win32' ? 'mm-synth-test.exe' : 'mm-synth-test')
const nativeSrc = path.join(process.cwd(), 'native/audio-service/src')
const nativeTest = path.join(process.cwd(), 'native/audio-service/test')
// Newest modification time of any file under dir that `keep` accepts (0 when dir is missing).
function newestMtime(dir: string, keep: (name: string) => boolean): number {
  if (!fs.existsSync(dir)) return 0
  let newest = 0
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    const m = e.isDirectory() ? newestMtime(p, keep) : keep(e.name) ? fs.statSync(p).mtimeMs : 0
    if (m > newest) newest = m
  }
  return newest
}
// mm_synth_test is built from test/synth_test.cpp alone (CMakeLists.txt target mm_synth_test) and includes only headers from src/
// and test/: those are its sources. src/*.cpp (Main.cpp etc.) belong to other targets, and MSBuild correctly does not relink the
// synth test when only they change, so comparing against them reported a stale binary that no build could refresh.
// src/Sandbox.h (RH-2 plugin containment) is compiled only into mm_sandbox_test, never into the synth test.
const notSynthInputs = new Set(['Sandbox.h'])
const isHeader = (n: string) => /\.(h|hpp)$/i.test(n) && !notSynthInputs.has(n)
const synthSources = () => Math.max(newestMtime(nativeSrc, isHeader), newestMtime(nativeTest, (n) => isHeader(n) || n === 'synth_test.cpp'))
test('unexposed JUCE synth DSP: exact timing, adapter parity, refusal, isolation and no callback memory operations', { skip: fs.existsSync(binary) ? false : 'native synth test not built (npm run build:native)', timeout: 55000 }, () => {
  // A binary older than the native sources tests yesterday's code; fail with a clear cause instead of a confusing assertion.
  assert.ok(synthSources() <= fs.statSync(binary).mtimeMs, 'native test binary is stale: run npm run build:native')
  const r = spawnSync(binary, [], {encoding:'utf8',timeout:50000}), out = `${r.stdout??''}${r.stderr??''}`
  assert.equal(r.status,0,out)
  // DAW-D18b cp1: the instrument fader/pan evidence line (peaks + dB drop) is printed so the run log carries the numbers.
  const faderPan = out.split(/\r?\n/).find((l) => l.startsWith('instrument fader/pan:'))
  assert.ok(faderPan, `instrument fader/pan line missing\n${out}`)
  console.log(faderPan)
  for(const expected of ['reusable one-shot synth source','test-only source host','live sampler host','dormant graph source ownership','exact offsets','block/live-like adapter parity','frequency ADSR filter LFO','track/channel isolation','bounded voice refusal','serialized cancellation before callback','finite headroom','RT allocations=0 deallocations=0','ALL PASSED']) assert.ok(out.includes(expected),`${expected}\n${out}`)
})
