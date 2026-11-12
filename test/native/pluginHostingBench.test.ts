// DAW-E6b cp4 measurement (not part of test:native; run on a quiet PC): memory per host and handoff round trip for 8 stub
// gains hosted individually, in 2 groups of 4 and in 1 shared process (native/audio-service/test/plugin_group_test.cpp
// --bench). Prints the BENCH table for planning/reports/DAW-E6b.md; asserts only that every mode ran.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-group-test.exe')
const gain = path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const crash = path.join(build, 'mm_host_stub_crash_artefacts', 'Release', 'VST3', 'MirageStubCrash.vst3')
const skip = process.platform !== 'win32' ? 'Windows only' : [exe, gain, crash].some((p) => !fs.existsSync(p)) ? 'not built (npm run build:native)' : false

test('DAW-E6b bench: hosting modes, memory and handoff round trip', { skip, timeout: 300000 }, () => {
  const r = spawnSync(exe, [gain, crash, '--bench'], { encoding: 'utf8', timeout: 290000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  for (const m of ['individual', 'grouped (2 x 4)', 'shared (1 x 8)']) assert.ok(out.includes(`BENCH | ${m} |`), m)
})
