// DAW-E2: the real mm-plugin-scanner.exe against test-only stub plugins (native/audio-service/test/scan_stub.cpp):
// a plugin that crashes on scan, one that hangs past the timeout, and a file that is not a plugin. Each ends in
// quarantine with its reason; the scan pass (pool of children) survives and keeps scanning the rest.
// Skipped (with the reason) off Windows or when `npm run build:native` has not built the scanner.
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

const root = mkdtempSync(path.join(tmpdir(), 'mm-plugscan-native-'))
process.env.MM_STUB_USERDATA = path.join(root, 'data')
const { listPluginFiles, runScanner, scanPluginFiles } = await import('../../src/main/pluginScanner')
const { emptyScanCache, pluginRows } = await import('../../src/shared/plugins/scan')

const release = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release')
const exe = path.join(release, 'mm-plugin-scanner.exe')
const stubs = path.join(release, 'scan-stubs')
const skip = process.platform !== 'win32' ? 'Windows-only scanner' : existsSync(exe) && existsSync(path.join(stubs, 'StubCRASH.vst3')) ? false : 'plugin scanner not built (npm run build:native)'
const scanner = { command: exe, args: [] }

test('real scanner: crash, hang and non-plugin files are quarantined, the pool survives', { skip, timeout: 60000 }, async () => {
  const dir = path.join(root, 'VST3')
  mkdirSync(dir, { recursive: true })
  copyFileSync(path.join(stubs, 'StubCRASH.vst3'), path.join(dir, 'Crashes On Scan.vst3'))
  copyFileSync(path.join(stubs, 'StubHANG.vst3'), path.join(dir, 'Hangs On Scan.vst3'))
  writeFileSync(path.join(dir, 'Not A Plugin.vst3'), 'this is text, not a DLL')
  const files = await listPluginFiles([dir])
  assert.equal(files.length, 3)
  const started = Date.now()
  const { cache, scanned } = await scanPluginFiles(emptyScanCache(), files, (f, signal) => runScanner(scanner, f, { timeoutMs: 4000, signal }), { concurrency: 2 })
  assert.equal(scanned, 3, 'every file got a verdict')
  assert.ok(Date.now() - started < 30000, 'the hang was cut off by the timeout')
  const reasons = Object.fromEntries(pluginRows(cache).map((r) => [r.name, [r.status, r.reason, r.detail]]))
  console.log(reasons)
  assert.deepEqual(reasons['Crashes On Scan.vst3'], ['quarantined', 'The scanner crashed while reading this plugin.', 'exit code 0xC0000005'])
  assert.deepEqual(reasons['Hangs On Scan.vst3'].slice(0, 2), ['quarantined', 'Reading this plugin took too long.'])
  assert.deepEqual(reasons['Not A Plugin.vst3'].slice(0, 2), ['quarantined', 'No plugin was found in this file.'])
})

// Optional positive check with whatever free VST3 plugins happen to be installed (skipped when none are).
const common = process.env.CommonProgramFiles ? path.join(process.env.CommonProgramFiles, 'VST3') : ''
const installed = ['MeldaProduction\\Tools\\MUtility.vst3', 'TONEX.vst3'].map((p) => path.join(common, p)).filter((p) => common && existsSync(p))
test('real scanner: installed VST3 plugins produce descriptions that pass validation', { skip: skip || (installed.length ? false : 'no known VST3 plugin installed'), timeout: 120000 }, async () => {
  for (const p of installed) {
    const r = await runScanner(scanner, p, { timeoutMs: 60000 })
    console.log(path.basename(p), JSON.stringify(r).slice(0, 300))
    assert.equal(r.kind, 'ok', `${p}: ${JSON.stringify(r)}`)
    if (r.kind === 'ok') assert.ok(r.plugins.length >= 1 && r.plugins.every((d) => d.name && d.format === 'VST3'))
  }
})

test('real scanner: refuses anything but one absolute .vst3 path', { skip, timeout: 20000 }, async () => {
  const txt = path.join(root, 'x.txt')
  writeFileSync(txt, 'x')
  const r = await runScanner(scanner, txt, { timeoutMs: 5000 })
  assert.deepEqual(r, { kind: 'crash', detail: 'exit code 64' })
  const rel = await runScanner(scanner, 'relative.vst3', { timeoutMs: 5000 })
  assert.deepEqual(rel, { kind: 'crash', detail: 'exit code 64' })
})
