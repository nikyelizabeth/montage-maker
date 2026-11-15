// R12a-G3-CLAP-native checkpoint 2: runs mm-clap-host-test.exe (native/audio-service/test/clap_host_test.cpp), which hosts
// the test-only CLAP fixture in the real mm-plugin-host.exe (trusted containment and RH-2 LPAC): gain 0.5 bit-exact,
// latency 64 for PDC, state byte-exact round trip, refused foreign state, crash -> bypass -> restart with the last state.
// Skipped (with the reason) off Windows or when the native build has no CLAP SDK.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const release = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release')
const exe = path.join(release, 'mm-clap-host-test.exe')
const stub = path.join(release, 'clap-stubs', 'MirageStubClapGAIN.clap')
const skip = process.platform !== 'win32' ? 'Windows-only host'
  : !fs.existsSync(exe) || !fs.existsSync(stub) ? 'CLAP host test not built (npm run build:native with artifacts/clap-sdk)' : false

test('CLAP unit in the real plugin host: gain, latency, state, crash isolation (trusted + LPAC)', { skip, timeout: 120000 }, () => {
  const r = spawnSync(exe, [stub], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
})
