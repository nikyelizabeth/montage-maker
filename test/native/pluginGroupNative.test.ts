// DAW-E6b hosting modes (native/audio-service/test/plugin_group_test.cpp, design section 16): the real mm-plugin-host.exe
// in group mode. Shared (3 stub gains in 1 process), grouped (2 processes), individual; every plugin's audio exact; unload
// keeps the others; the last member ends the process. Crash isolation with the test-only Mirage Stub Crash (null write in
// processBlock after 0.5 s): the stub is blamed (bypassed, crash counted, restarted alone), its group mates restart with
// their state, the other group and individual plugins never notice. Skipped off Windows or when not built.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-group-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const stub = (name: string, dir: string): string | undefined => [
  path.join(build, `mm_host_stub_${dir}_artefacts`, 'Release', 'VST3', `${name}.vst3`),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', `mm_host_stub_${dir}_artefacts`, 'VST3', `${name}.vst3`),
].find((p) => fs.existsSync(p))
const gain = stub('MirageStubGain', 'gain')
const crash = stub('MirageStubCrash', 'crash')
const skip = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'plugin group test not built (npm run build:native)'
  : !gain || !crash ? 'test stub VST3s not built (npm run build:native)' : false

test('native plugin host groups: shared / grouped / individual, crash isolation and blame', { skip, timeout: 120000 }, () => {
  const r = spawnSync(exe, [gain!, crash!], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['modes: shared', 'kill blame', 'crash isolation', 'after the first crash', 'recovered'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
