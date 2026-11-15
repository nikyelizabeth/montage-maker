// R12a-G3-CLAP-native checkpoint 1: the real mm-plugin-scanner.exe reads test-only CLAP fixtures
// (native/audio-service/test/clap_stub.cpp) directly, inside the RH-2 sandbox and as a Trusted scan. The gain class
// reports its stereo main ports, the synth class (no audio-ports extension) gets the stereo fallback, the note/MIDI
// instrument classes report their stereo main output, uids are
// CLAP- + 32 hex of SHA-256(id); a CLAP whose entry init crashes or hangs is quarantined and the pass survives.
// Skipped (with the reason) off Windows or when the scanner was built without the CLAP SDK.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

const root = mkdtempSync(path.join(tmpdir(), 'mm-clapscan-native-'))
process.env.MM_STUB_USERDATA = path.join(root, 'data')
const { listPluginFiles, runScanner, runSandboxedScan, runTrustedScan, scanPluginFiles, sweepContainers, prepareStagingRoot } = await import('../../src/main/pluginScanner')
const { CLAP_UID_RE, emptyScanCache, pluginRows } = await import('../../src/shared/plugins/scan')

const release = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release')
const exe = path.join(release, 'mm-plugin-scanner.exe')
const stubs = path.join(release, 'clap-stubs')
const formats = process.platform === 'win32' && existsSync(exe) ? spawnSync(exe, ['--formats'], { encoding: 'utf8', windowsHide: true }).stdout?.trim() : ''
const skip = process.platform !== 'win32' ? 'Windows-only scanner'
  : !existsSync(exe) ? 'plugin scanner not built (npm run build:native)'
    : formats !== 'VST3 CLAP' || !existsSync(path.join(stubs, 'MirageStubClapGAIN.clap')) ? 'scanner built without the CLAP SDK (artifacts/clap-sdk)' : false
const scanner = { command: exe, args: [] }
const sb = { launcher: scanner, scannerExe: exe, stagingRoot: path.join(root, 'data', 'plugin-scan') }
const uid = (id: string): string => `CLAP-${createHash('sha256').update(id, 'utf8').digest('hex').slice(0, 32).toUpperCase()}`

const expected = [
  { uid: uid('com.montagemirage.test.clapgain'), name: 'Mirage Stub CLAP Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'CLAP', category: 'effect', layouts: [{ inputs: [2], outputs: [2] }] },
  { uid: uid('com.montagemirage.test.clapsynth'), name: 'Mirage Stub CLAP Synth', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'CLAP', category: 'instrument', layouts: [{ inputs: [], outputs: [2] }] },
  { uid: uid('com.montagemirage.test.clapnotes'), name: 'Mirage Stub CLAP Notes', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'CLAP', category: 'instrument', layouts: [{ inputs: [], outputs: [2] }] },
  { uid: uid('com.montagemirage.test.clapmidi'), name: 'Mirage Stub CLAP MIDI', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'CLAP', category: 'instrument', layouts: [{ inputs: [], outputs: [2] }] },
]

test('scanner reports its formats', { skip: process.platform !== 'win32' || !existsSync(exe) ? 'scanner not built' : false }, () => {
  assert.ok(formats === 'VST3' || formats === 'VST3 CLAP', formats)
})

test('CLAP fixture: direct, sandboxed and Trusted scans list all four classes with hashed uids and layouts', { skip, timeout: 90000 }, async () => {
  await prepareStagingRoot(sb.stagingRoot)
  const dir = path.join(root, 'CLAP')
  mkdirSync(dir, { recursive: true })
  const p = path.join(dir, 'Mirage Stub.clap')
  copyFileSync(path.join(stubs, 'MirageStubClapGAIN.clap'), p)
  const direct = await runScanner(scanner, p, { timeoutMs: 20000 })
  const boxed = await runSandboxedScan(sb, p, { timeoutMs: 20000 })
  const trusted = await runTrustedScan(sb, p, { timeoutMs: 20000 })
  console.log('clap', JSON.stringify({ direct, boxed, trusted }))
  for (const r of [direct, boxed, trusted]) {
    assert.equal(r.kind, 'ok', JSON.stringify(r))
    if (r.kind === 'ok') {
      assert.deepEqual(r.plugins, expected)
      assert.ok(r.plugins.every((d) => CLAP_UID_RE.test(d.uid)))
    }
  }
  await sweepContainers(sb)
})

test('CLAP crash / hang / non-plugin files are quarantined, the pass survives, nothing staged is left', { skip, timeout: 90000 }, async () => {
  await prepareStagingRoot(sb.stagingRoot)
  const dir = path.join(root, 'CLAPQ')
  mkdirSync(dir, { recursive: true })
  copyFileSync(path.join(stubs, 'MirageStubClapCRASH.clap'), path.join(dir, 'Crashes On Scan.clap'))
  copyFileSync(path.join(stubs, 'MirageStubClapHANG.clap'), path.join(dir, 'Hangs On Scan.clap'))
  copyFileSync(path.join(stubs, 'MirageStubClapGAIN.clap'), path.join(dir, 'Good.clap'))
  writeFileSync(path.join(dir, 'Not A Plugin.clap'), 'this is text, not a DLL')
  assert.equal((await listPluginFiles([dir])).length, 0, 'CLAP discovery is off unless asked for')
  const files = await listPluginFiles([dir], undefined, { clap: true })
  assert.equal(files.length, 4)
  const started = Date.now()
  const { cache, scanned } = await scanPluginFiles(emptyScanCache(), files, (f, signal) => runSandboxedScan(sb, f, { timeoutMs: 4000, signal }), { concurrency: 2 })
  assert.equal(scanned, 4)
  assert.ok(Date.now() - started < 45000, 'the hang was cut off by the timeout')
  const rows = pluginRows(cache)
  const byName = Object.fromEntries(rows.map((r) => [r.name, [r.status, r.reason, r.detail, r.format]]))
  console.log('clap quarantine', byName)
  assert.deepEqual(byName['Crashes On Scan.clap'], ['quarantined', 'The scanner crashed while reading this plugin.', 'exit code 0xC0000005', 'CLAP'])
  assert.deepEqual(byName['Hangs On Scan.clap'].slice(0, 2), ['quarantined', 'Reading this plugin took too long.'])
  assert.deepEqual(byName['Not A Plugin.clap'].slice(0, 2), ['quarantined', 'No plugin was found in this file.'])
  assert.deepEqual(rows.filter((r) => r.status !== 'quarantined').map((r) => r.uid).sort(), expected.map((e) => e.uid).sort())
  await new Promise((r) => setTimeout(r, 500))
  assert.deepEqual(readdirSync(sb.stagingRoot).filter((n) => n !== 'containers.json'), [], 'no stage folder left')
  await sweepContainers(sb)
})
