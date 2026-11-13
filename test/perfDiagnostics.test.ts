// DAW-E6c: performance panel rows and dropout attribution (synthetic overload fixtures).
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPerfRows, classifyDropout, dropoutTime, nextBuffer, pushDropout, sortPerfRows, validPerfReport,
  type PerfReport, type PluginLate,
} from '../src/shared/music/perfDiagnostics'

const report = (over: Partial<PerfReport> = {}): PerfReport => ({
  windowMs: 500, sampleRate: 48000, bufferFrames: 256, workers: 3, cpuLoad: 0.3, xruns: 0, callbackOverruns: 0, lateCommands: 0,
  missingFrames: 0, playing: true, position: 48000 * 62 + 16560, timing: true,
  nodes: [{ track: 'a', load: 0.05, peak: 0.08 }, { track: 'b', load: 0.1, peak: 0.12 }, { track: 'bus', load: 0.02, peak: 0.03 }],
  master: { load: 0.01, peak: 0.02 }, cores: [0.3, 0.1, 0.05, 0.0], ...over,
})
const names = new Map([['a', 'Drums'], ['b', 'Vocals'], ['bus', 'Group']])
const plug = (track: string, hostLate: number, cpu = 0.1, name = 'Comp'): PluginLate => ({ track, slotId: 's1', name, hostLate, cpu })
const NOW = 1_700_000_000_000

test('validPerfReport accepts a service reply and refuses bad shapes', () => {
  const ok = validPerfReport({ ...report(), extra: 1 })
  assert.ok(ok)
  assert.equal(ok!.nodes.length, 3)
  assert.equal(validPerfReport({ ...report(), timing: false })!.timing, false)
  assert.equal(validPerfReport({ ...report(), cpuLoad: -1 }), null)
  assert.equal(validPerfReport({ ...report(), cores: [] }), null)
  assert.equal(validPerfReport({ ...report(), nodes: [{ track: '', load: 0, peak: 0 }] }), null)
  assert.equal(validPerfReport({ ...report(), nodes: [{ track: 'a', load: Number.NaN, peak: 0 }] }), null)
  assert.equal(validPerfReport({ ...report(), xruns: 1.5 }), null)
  assert.equal(validPerfReport({ ...report(), workers: 16 }), null)
  assert.equal(validPerfReport(null), null)
  assert.equal(validPerfReport([]), null)
})

test('rows: tracks, buses, master and plugins; sorted by cost with unknown figures last', () => {
  const r = report()
  const rows = buildPerfRows(r, [{ id: 'a', name: 'Drums', bus: false }, { id: 'b', name: 'Vocals', bus: false }, { id: 'bus', name: 'Group', bus: true }, { id: 'c', name: 'Silent', bus: false }],
    [{ track: 'b', slotId: 's1', name: 'Comp', load: { cpu: 0.95, peakCpu: 1.2, memoryMb: 4, underruns: 0, hostLate: 0 }, latencySamples: 1472 },
      { track: '@master', slotId: 's1', name: 'Limiter', load: null, latencySamples: 0 }], { b: 1472 })
  assert.equal(rows.length, 7)
  assert.equal(rows.find((x) => x.key === 't:bus')!.kind, 'bus')
  assert.equal(rows.find((x) => x.key === 't:c')!.load, null, 'a track the engine did not report has no figure')
  const p = rows.find((x) => x.key === 'p:b#s1')!
  assert.equal(p.parent, 'Vocals')
  assert.equal(p.overload, true)
  assert.equal(rows.find((x) => x.key === 'p:@master#s1')!.parent, 'Master')
  assert.equal(rows.find((x) => x.key === 't:b')!.latencySamples, 1472)
  const byLoad = sortPerfRows(rows, 'load').map((x) => x.key)
  assert.deepEqual(byLoad.slice(0, 3), ['p:b#s1', 't:b', 't:a'])
  assert.deepEqual(byLoad.slice(-2).sort(), ['p:@master#s1', 't:c'])
  assert.equal(sortPerfRows(rows, 'peak')[0].key, 'p:b#s1')
  assert.deepEqual(sortPerfRows(rows, 'name').map((x) => x.name).slice(0, 3), ['Comp', 'Drums', 'Group'])
  // first reply after a pause: no per-node figures yet
  assert.equal(buildPerfRows({ ...r, timing: false }, [{ id: 'a', name: 'Drums', bus: false }], []).every((x) => x.load === null), true)
})

test('no new xruns or overruns: no log entry', () => {
  assert.equal(classifyDropout(report(), report({ cpuLoad: 0.95 }), [], [], names, NOW), null)
})

test('culprit: a hosted plugin late for its block wins (isolation, freeze, buffer)', () => {
  const e = classifyDropout(report(), report({ xruns: 1, nodes: [{ track: 'a', load: 0.4, peak: 0.9 }] }),
    [plug('b', 3), plug('a', 0, 0.2, 'Synth')], [plug('b', 5), plug('a', 0, 0.2, 'Synth')], names, NOW)!
  assert.equal(e.culprit, 'plugin-host')
  assert.equal(e.track, 'b')
  assert.match(e.text, /"Comp" on Vocals/)
  assert.deepEqual(e.suggestions.map((s) => s.kind), ['isolation', 'freeze-track', 'raise-buffer'])
  assert.equal(e.count, 1)
})

test('culprit: missing frames rose = disk', () => {
  const e = classifyDropout(report({ missingFrames: 10 }), report({ xruns: 2, missingFrames: 900 }), [], [], names, NOW)!
  assert.equal(e.culprit, 'disk')
  assert.equal(e.suggestions[0].kind, 'disk')
})

test('culprit: one node over budget names the track and its heaviest plugin', () => {
  const e = classifyDropout(report(), report({ callbackOverruns: 3, cpuLoad: 0.9, nodes: [{ track: 'a', load: 0.3, peak: 0.85 }, { track: 'b', load: 0.1, peak: 0.6 }] }),
    [plug('a', 0, 0.5, 'Synth')], [plug('a', 0, 0.5, 'Synth')], names, NOW)!
  assert.equal(e.culprit, 'node')
  assert.equal(e.track, 'a')
  assert.match(e.text, /^Drums took 85 % of a block$/)
  assert.deepEqual(e.suggestions.map((s) => s.kind), ['freeze-track', 'raise-buffer', 'isolation'])
  assert.equal(e.count, 3)
  // the master chain can be the culprit too (no freeze suggestion for it)
  const m = classifyDropout(report(), report({ xruns: 1, master: { load: 0.4, peak: 0.7 } }), [], [], names, NOW)!
  assert.equal(m.culprit, 'node')
  assert.equal(m.track, '@master')
  assert.equal(m.suggestions.some((s) => s.kind === 'freeze-track'), false)
})

test('culprit: busy engine without a dominant node = buffer too small (next size suggested)', () => {
  const e = classifyDropout(report(), report({ xruns: 1, cpuLoad: 0.82 }), [], [], names, NOW)!
  assert.equal(e.culprit, 'buffer')
  assert.equal(e.suggestions[0].bufferFrames, 512)
  const small = classifyDropout(report({ bufferFrames: 64 }), report({ bufferFrames: 64, xruns: 1, cpuLoad: 0.2 }), [], [], names, NOW)!
  assert.equal(small.culprit, 'buffer')
  assert.equal(small.suggestions[0].bufferFrames, 128)
})

test('culprit: idle engine = system (driver / other software)', () => {
  const e = classifyDropout(report(), report({ xruns: 4, cpuLoad: 0.1 }), [], [], names, NOW)!
  assert.equal(e.culprit, 'system')
  assert.equal(e.suggestions[0].kind, 'close-apps')
  assert.equal(e.count, 4)
})

test('a node figure from a reply without timing never blames a node', () => {
  const e = classifyDropout(report(), report({ xruns: 1, timing: false, nodes: [{ track: 'a', load: 0, peak: 0.9 }] }), [], [], names, NOW)!
  assert.equal(e.culprit, 'system')
})

test('log helpers: newest first, bounded; transport time; buffer steps', () => {
  const e = classifyDropout(report(), report({ xruns: 1 }), [], [], names, NOW)!
  let log = pushDropout([], e, 3)
  for (let i = 0; i < 5; i++) log = pushDropout(log, { ...e, at: NOW + i }, 3)
  assert.equal(log.length, 3)
  assert.equal(log[0].at, NOW + 4)
  assert.equal(dropoutTime(e), '1:02.345')
  assert.equal(dropoutTime({ ...e, playing: false }), '–')
  assert.equal(nextBuffer(256), 512)
  assert.equal(nextBuffer(4096), 2048)
})
