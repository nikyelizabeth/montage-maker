// R12a-G3-CLAP cp1 (shared part): the scan contract accepts CLAP descriptions next to VST3 ones without mixing them,
// quarantines CLAP files like VST3 files, and keeps CLAP classes out of slot choices until the CLAP host exists.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLAP_UID_RE, applyScanOutcome, emptyScanCache, parseScanCache, parseScannerOutput, pluginFormatForPath, pluginRows,
  type PluginDescription,
} from '../src/shared/plugins/scan'
import { installedFromRows } from '../src/shared/plugins/slotActions'

const CLAP_UID = 'CLAP-0123456789ABCDEF0123456789ABCDEF'
const clap = (over: Partial<PluginDescription> = {}): PluginDescription => ({
  uid: CLAP_UID, name: 'Clap Verb', vendor: 'Acme', version: '1.0.0', format: 'CLAP', category: 'effect',
  layouts: [{ inputs: [2], outputs: [2] }], ...over,
})
const vst3 = (over: Partial<PluginDescription> = {}): PluginDescription => ({
  uid: '0A0B0C0D-01020304', name: 'Vst Synth', vendor: 'Acme', version: '2.0', format: 'VST3', category: 'instrument',
  layouts: [{ inputs: [], outputs: [2] }], ...over,
})
const out = (plugins: unknown[]): string => JSON.stringify({ v: 1, plugins })
const AT = '2026-11-14T12:00:00.000Z'

test('format by file extension', () => {
  assert.equal(pluginFormatForPath('C:\\Program Files\\Common Files\\CLAP\\Verb.CLAP'), 'CLAP')
  assert.equal(pluginFormatForPath('C:\\VST3\\Synth.vst3'), 'VST3')
  assert.equal(pluginFormatForPath('C:\\x\\plugin.dll'), null)
  assert.equal(pluginFormatForPath('C:\\x\\clap'), null)
})

test('CLAP uid is the hashed-id shape only', () => {
  assert.ok(CLAP_UID_RE.test(CLAP_UID))
  for (const bad of ['com.acme.verb', 'CLAP-0123', 'clap-0123456789ABCDEF0123456789ABCDEF', `${CLAP_UID}0`, 'CLAP-0123456789abcdef0123456789abcdef']) {
    assert.ok(!CLAP_UID_RE.test(bad), bad)
  }
})

test('scanner output with CLAP descriptions parses; format and uid shape must agree', () => {
  const r = parseScannerOutput(out([clap(), clap({ uid: 'CLAP-FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF', name: 'Clap Synth', category: 'instrument' })]), 'CLAP')
  assert.ok(r.ok)
  assert.deepEqual(r.plugins.map((p) => p.format), ['CLAP', 'CLAP'])
  // A raw reverse-DNS id is never accepted as a uid (plugin-chosen text stays out of keys).
  assert.deepEqual(parseScannerOutput(out([clap({ uid: 'com.acme.verb' })])), { ok: false, detail: 'a plugin description is invalid' })
  // A VST3 record cannot borrow the CLAP uid shape, and a CLAP record cannot use a VST3 uid.
  assert.deepEqual(parseScannerOutput(out([vst3({ uid: CLAP_UID })])), { ok: false, detail: 'a plugin description is invalid' })
  assert.deepEqual(parseScannerOutput(out([clap({ uid: '0A0B0C0D-01020304' })])), { ok: false, detail: 'a plugin description is invalid' })
})

test('a scanner answer of the wrong format for the file is invalid output', () => {
  assert.deepEqual(parseScannerOutput(out([vst3()]), 'CLAP'), { ok: false, detail: 'plugin format does not match the file' })
  assert.deepEqual(parseScannerOutput(out([clap()]), 'VST3'), { ok: false, detail: 'plugin format does not match the file' })
  assert.ok(parseScannerOutput(out([vst3()])).ok, 'no expectation = previous behaviour')
})

test('cache keeps CLAP entries and quarantines; a format/path mismatch rejects the whole document', () => {
  let c = applyScanOutcome(emptyScanCache(), { path: 'C:\\CLAP\\Verb.clap', size: 5, mtimeMs: 1 }, { kind: 'ok', plugins: [clap()] }, AT)
  c = applyScanOutcome(c, { path: 'C:\\CLAP\\Crash.clap', size: 5, mtimeMs: 1 }, { kind: 'crash', detail: 'exit code 3221225477' }, AT)
  c = applyScanOutcome(c, { path: 'C:\\VST3\\Synth.vst3', size: 5, mtimeMs: 1 }, { kind: 'ok', plugins: [vst3()] }, AT)
  const back = parseScanCache(JSON.parse(JSON.stringify(c)))
  assert.deepEqual(back, c)

  const rows = pluginRows(c)
  const q = rows.find((r) => r.status === 'quarantined')
  assert.equal(q?.format, 'CLAP')
  assert.equal(q?.name, 'Crash.clap')
  assert.equal(rows.find((r) => r.uid === CLAP_UID)?.format, 'CLAP')

  const swapped = JSON.parse(JSON.stringify(c))
  swapped.entries.find((e: { path: string }) => e.path.endsWith('verb.clap')).plugins = [vst3()]
  assert.equal(parseScanCache(swapped), null)
  const swapped2 = JSON.parse(JSON.stringify(c))
  swapped2.entries.find((e: { path: string }) => e.path.endsWith('synth.vst3')).plugins = [clap()]
  assert.equal(parseScanCache(swapped2), null)
})

test('CLAP classes are not offered for slots yet', () => {
  let c = applyScanOutcome(emptyScanCache(), { path: 'C:\\CLAP\\Verb.clap', size: 5, mtimeMs: 1 }, { kind: 'ok', plugins: [clap()] }, AT)
  c = applyScanOutcome(c, { path: 'C:\\VST3\\Synth.vst3', size: 5, mtimeMs: 1 }, { kind: 'ok', plugins: [vst3()] }, AT)
  const installed = installedFromRows(pluginRows(c))
  assert.deepEqual(installed.map((d) => d.format), ['VST3'])
})
