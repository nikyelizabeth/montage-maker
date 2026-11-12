// DAW-E2: pure scan contract (src/shared/plugins/scan.ts): scanner output validation, cache document, quarantine, rows.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MAX_PLUGINS_PER_FILE, MAX_SCANNER_OUTPUT, addFolder, removeFolder, applyScanOutcome, clearQuarantine, emptyScanCache, needsScan, parseScanCache,
  parseScannerOutput, pluginRows, pruneMissing, quarantineForHostCrash, trustedScanWarning, cleanClaimedVendor, type PluginDescription,
} from '../src/shared/plugins/scan'

const desc = (over: Partial<PluginDescription> = {}): PluginDescription => ({
  uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Test Synth', vendor: 'Acme', version: '1.2.0', format: 'VST3', category: 'instrument',
  layouts: [{ inputs: [], outputs: [2] }], ...over,
})
const out = (plugins: unknown[]): string => JSON.stringify({ v: 1, plugins })
const AT = '2026-11-10T12:00:00.000Z'

test('valid scanner output parses', () => {
  const r = parseScannerOutput(`  ${out([desc(), desc({ uid: 'X2', name: 'Verb', category: 'effect', layouts: [{ inputs: [2], outputs: [2] }, { inputs: [1], outputs: [1] }] })])}\r\n`)
  assert.ok(r.ok)
  assert.equal(r.plugins.length, 2)
  assert.equal(r.plugins[1].category, 'effect')
})

test('malformed scanner output is refused with a reason', () => {
  const bad: Array<[string, string]> = [
    ['', 'no output'],
    ['garbage{', 'output is not valid JSON'],
    [JSON.stringify({ v: 2, plugins: [] }), 'unexpected output shape'],
    [JSON.stringify({ v: 1, plugins: [], extra: 1 }), 'unexpected output shape'],
    [JSON.stringify([1, 2]), 'unexpected output shape'],
    [out([{ ...desc(), evil: true }]), 'a plugin description is invalid'],
    [out([desc({ name: '' })]), 'a plugin description is invalid'],
    [out([desc({ name: 'x'.repeat(300) })]), 'a plugin description is invalid'],
    [out([desc({ name: 'Evil\u202Egnp.exe' })]), 'a plugin description is invalid'],
    [out([desc({ name: 'line\nbreak' })]), 'a plugin description is invalid'],
    [out([desc({ uid: '../../x' })]), 'a plugin description is invalid'],
    [out([desc({ format: 'VST2' as 'VST3' })]), 'a plugin description is invalid'],
    [out([desc({ category: 'other' as 'effect' })]), 'a plugin description is invalid'],
    [out([desc({ layouts: [{ inputs: [2.5], outputs: [2] }] })]), 'a plugin description is invalid'],
    [out([desc({ layouts: [{ inputs: [999], outputs: [2] }] })]), 'a plugin description is invalid'],
    [out([desc({ layouts: [{ inputs: [-1], outputs: [2] }] })]), 'a plugin description is invalid'],
    [out([desc(), desc()]), 'duplicate plugin id'],
    [out(Array.from({ length: MAX_PLUGINS_PER_FILE + 1 }, (_, i) => desc({ uid: `u${i}` }))), 'unexpected plugin list'],
    [' '.repeat(MAX_SCANNER_OUTPUT + 1), 'output too large'],
    ['{"v":1,"plugins":[],"__proto__":{"x":1}}', 'unexpected output shape'],
  ]
  for (const [s, detail] of bad) {
    const r = parseScannerOutput(s)
    assert.equal(r.ok, false, s.slice(0, 60))
    if (!r.ok) assert.equal(r.detail, detail, s.slice(0, 60))
  }
})

test('cache round trip and quarantine rules', () => {
  const stamp = { path: 'C:\\Program Files\\Common Files\\VST3\\Synth.vst3', size: 100, mtimeMs: 5 }
  let cache = applyScanOutcome(emptyScanCache(), stamp, { kind: 'ok', plugins: [desc()] }, AT)
  const crash = { path: 'C:\\VST\\Crash.vst3', size: 10, mtimeMs: 1 }
  cache = applyScanOutcome(cache, crash, { kind: 'crash', detail: 'exit code 3221225477' }, AT)
  cache = applyScanOutcome(cache, { path: 'C:\\VST\\Hang.vst3', size: 10, mtimeMs: 1 }, { kind: 'timeout', detail: 'over 30 s' }, AT)
  cache = applyScanOutcome(cache, { path: 'C:\\VST\\Empty.vst3', size: 10, mtimeMs: 1 }, { kind: 'ok', plugins: [] }, AT)

  const back = parseScanCache(JSON.parse(JSON.stringify(cache)))
  assert.deepEqual(back, cache)

  assert.equal(needsScan(cache, stamp), false, 'unchanged ok file not rescanned')
  assert.equal(needsScan(cache, { ...stamp, mtimeMs: 6 }), true, 'changed file rescanned')
  assert.equal(needsScan(cache, crash), false, 'unchanged quarantined file stays quarantined')
  assert.equal(needsScan(cache, { ...crash, size: 11 }), true, 'an updated quarantined file is scanned again')
  assert.equal(needsScan(cache, { path: 'c:\\vst\\new.vst3', size: 1, mtimeMs: 1 }), true)

  const cleared = clearQuarantine(cache, 'c:/vst/CRASH.vst3')
  assert.equal(needsScan(cleared, crash), true, 'cleared quarantine is scanned again')
  assert.equal(cleared.entries.length, cache.entries.length - 1)
  assert.equal(clearQuarantine(cache, stamp.path).entries.length, cache.entries.length, 'clearing an ok file does nothing')

  const host = quarantineForHostCrash(cache, stamp.path, 'host died', AT)
  assert.equal(host.entries.find((e) => e.displayPath === stamp.path)?.quarantine?.reason, 'host-crash')

  const pruned = pruneMissing(cache, new Set(['c:\\program files\\common files\\vst3\\synth.vst3']))
  assert.equal(pruned.cache.entries.length, 1)
  assert.equal(pruned.removed.length, 3)
})

test('corrupt or tampered cache documents are rejected as a whole', () => {
  const good = applyScanOutcome(emptyScanCache(), { path: 'C:\\VST\\A.vst3', size: 1, mtimeMs: 1 }, { kind: 'ok', plugins: [desc()] }, AT)
  const j = (): Record<string, any> => JSON.parse(JSON.stringify(good))
  const bad: unknown[] = [
    null, 'x', [], {}, { version: 2, entries: [] }, { version: 1, entries: {} },
    { ...j(), extra: 1 },
    (() => { const d = j(); d.entries[0].path = 'C:\\VST\\A.vst3'; return d })(), // not normalised
    (() => { const d = j(); d.entries[0].path = '\\\\server\\share\\a.vst3'; return d })(),
    (() => { const d = j(); d.entries[0].displayPath = 'C:\\Other.vst3'; return d })(),
    (() => { const d = j(); d.entries[0].size = -1; return d })(),
    (() => { const d = j(); d.entries[0].plugins[0].name = 7; return d })(),
    (() => { const d = j(); d.entries[0].quarantine = { reason: 'bogus', detail: '', at: AT }; return d })(),
    (() => { const d = j(); d.entries.push(d.entries[0]); return d })(),
  ]
  for (const b of bad) assert.equal(parseScanCache(b), null, JSON.stringify(b)?.slice(0, 80))
})

test('DAW-E2c cache fields: trustedScan and scannerSha256 round trip, old caches load, hostile values handled', () => {
  const H = 'c'.repeat(64)
  let c = applyScanOutcome(emptyScanCache(), { path: 'C:\\VST\\R.vst3', size: 1, mtimeMs: 1 }, { kind: 'sandbox-refused', detail: 'x' }, AT, { scannerSha256: H })
  c = applyScanOutcome(c, { path: 'C:\\VST\\T.vst3', size: 1, mtimeMs: 1 }, { kind: 'ok', plugins: [desc()] }, AT, { trusted: true, scannerSha256: H })
  c = applyScanOutcome(c, { path: 'C:\\VST\\X.vst3', size: 1, mtimeMs: 1 }, { kind: 'crash', detail: 'x' }, AT, { scannerSha256: H })
  assert.equal(c.entries[0].scannerSha256, H)
  assert.equal(c.entries[1].trustedScan, true)
  assert.equal(c.entries[1].scannerSha256, undefined, 'a Trusted result stores no scanner hash')
  assert.equal(c.entries[2].scannerSha256, undefined, 'only sandbox-refused stores the hash')
  assert.deepEqual(parseScanCache(JSON.parse(JSON.stringify(c))), c)
  const old = { version: 1, entries: [{ path: 'c:\\vst\\r.vst3', displayPath: 'C:\\VST\\R.vst3', size: 1, mtimeMs: 1, scannedAt: AT, plugins: [], quarantine: { reason: 'sandbox-refused', detail: '', at: AT } }], folders: [] }
  assert.ok(parseScanCache(old), 'a DAW-E2b cache still loads')
  const withField = (k: string, v: unknown) => ({ ...old, entries: [{ ...old.entries[0], [k]: v }] })
  assert.equal(parseScanCache(withField('trustedScan', false)), null)
  assert.equal(parseScanCache(withField('trustedScan', 'yes')), null)
  assert.equal(parseScanCache(withField('scannerSha256', 'not-a-hash'))?.entries[0].scannerSha256, undefined, 'a malformed hash is dropped (counts as changed)')
  const rows = pluginRows(c)
  assert.deepEqual(rows.map((r) => [r.name, r.canScanTrusted, r.trustedScan]), [['R.vst3', true, false], ['Test Synth', false, true], ['X.vst3', false, false]])
  assert.match(trustedScanWarning('C:\\VST\\R.vst3', 'abcdef012345', null), /^C:\\VST\\R\.vst3 \(SHA-256 abcdef012345…\)\. The plugin does not name its vendor\./)
  assert.equal(cleanClaimedVendor('  A\u200bcme \u202eAudio '), 'Acme Audio')
  assert.equal(cleanClaimedVendor(5), null)
})

test('user scan folders: kept in the cache, deduplicated, validated on load', () => {
  let c = addFolder(emptyScanCache(), 'E:\\Audio\\VST3')
  c = addFolder(c, 'e:/audio/vst3/')
  assert.deepEqual(c.folders, ['E:\\Audio\\VST3'])
  assert.throws(() => addFolder(c, 'E:\\'))
  assert.throws(() => addFolder(c, '\\\\srv\\share'))
  assert.deepEqual(parseScanCache(JSON.parse(JSON.stringify(c))), c)
  assert.equal(parseScanCache({ ...c, folders: ['C:\\'] }), null)
  assert.equal(parseScanCache({ ...c, folders: ['relative'] }), null)
  assert.deepEqual(parseScanCache({ version: 1, entries: [] }), emptyScanCache(), 'older document without folders still loads')
  assert.deepEqual(removeFolder(c, 'E:/AUDIO/VST3').folders, [])
})

test('browser rows: searchable, quarantined entries shown with reasons', () => {
  let cache = applyScanOutcome(emptyScanCache(), { path: 'C:\\VST\\Synth.vst3', size: 1, mtimeMs: 1 }, { kind: 'ok', plugins: [desc(), desc({ uid: 'V', name: 'Acme Verb', category: 'effect' })] }, AT)
  cache = applyScanOutcome(cache, { path: 'C:\\VST\\Bad.vst3', size: 1, mtimeMs: 1 }, { kind: 'invalid-output', detail: 'a plugin description is invalid' }, AT)
  const all = pluginRows(cache)
  assert.deepEqual(all.map((r) => r.name), ['Acme Verb', 'Bad.vst3', 'Test Synth'])
  const q = all.find((r) => r.status === 'quarantined')!
  assert.equal(q.reason, 'This plugin returned an invalid description.')
  assert.equal(q.detail, 'a plugin description is invalid')
  assert.deepEqual(pluginRows(cache, 'acme').map((r) => r.name), ['Acme Verb', 'Test Synth'])
  assert.deepEqual(pluginRows(cache, '', 'effect').map((r) => r.name), ['Acme Verb'])
  assert.deepEqual(pluginRows(cache, '', 'quarantined').map((r) => r.name), ['Bad.vst3'])
})
