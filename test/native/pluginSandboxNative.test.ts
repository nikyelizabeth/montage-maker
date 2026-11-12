// RH-2: runs the native containment test (native/audio-service/test/sandbox_test.cpp). A hostile probe is launched once
// per attack under the Windows sandbox (AppContainer + Job Object + child-process/handle policies + broker) and every
// attack must be blocked; Trusted/listed-handle control runs prove the attacks work when not contained.
// Skipped (with the reason) off Windows or when `npm run build:native` has not built mm-sandbox-test.exe.
// Security test: never quarantine (docs/security/plugin-threat-model.md section 10).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', 'mm-sandbox-test.exe')
const skip = process.platform !== 'win32' ? 'Windows-only containment' : fs.existsSync(exe) ? false : 'native sandbox test not built (npm run build:native)'

test('plugin sandbox: hostile probe blocked under Sandboxed, controls work unsandboxed', { skip, timeout: 280000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 270000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  assert.doesNotMatch(out, /^FAIL /m)
  for (const part of [
    'T1 sandboxed read of secret file blocked', 'T1 sandboxed direct read of granted file blocked', 'T2 broker grants file in granted folder',
    'T2 broker refuses secret', 'T2 broker refuses .. traversal', 'T2 broker refuses deny root inside a grant', 'T3 sandboxed loopback connect blocked',
    'T4 sandboxed child process blocked', 'T5 sandboxed leaked handle unusable', 'T6 sandboxed OpenProcess(host) blocked', 'T7 sandboxed 512 MB over 256 MB cap blocked',
    // RH-2b: network-allowed mode, binary integrity, stale containers.
    'T3 LPAC + internetClient cannot create a socket', 'T3 network-allowed mode (AppContainer + internetClient) can create a socket',
    'T1 network-allowed mode: read of secret file blocked', 'T6 network-allowed mode: OpenProcess(host) blocked', 'T4 network-allowed mode: child process blocked',
    "sha256File matches the FIPS 180-2 'abc' vector", 'launches when the host exe hash matches', 'launcher refuses a host exe whose hash differs',
    'control: the tampered exe itself runs without a hash check', 'launcher refuses a malformed expected hash',
    'removeStaleContainers deletes only remembered names not kept', 'stale container gone, kept container still there',
  ]) assert.ok(out.includes(`PASS ${part}`), `ran and passed: ${part}`)
})
