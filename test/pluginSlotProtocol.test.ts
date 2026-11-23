// DAW-E3a2: protocol 13 hosted plugin slot requests and the pluginSlot event (src/shared/plugins/pluginSlotProtocol.ts).
import assert from 'node:assert/strict'
import test from 'node:test'
import { PROTOCOL_VERSION, requiredVersion, validateIncoming, validateRequest } from '../src/shared/audioProtocol'
import { validPluginPath, validatePluginSlotEvent } from '../src/shared/plugins/pluginSlotProtocol'

const add = (over: Record<string, unknown> = {}) => ({
  type: 'pluginSlotAdd', id: 1, track: 'a', slot: 0, path: 'C:\\Program Files\\Common Files\\VST3\\X.vst3', uid: 'ABC-123', trusted: true,
  container: '', memoryLimitMb: 1024, protectedProfile: false, size: 1000, mtimeMs: 1731300000000, bypass: false, mix: 1, ...over,
})

test('protocol 13: pluginSlot requests need version 13', () => {
  assert.ok(PROTOCOL_VERSION >= 35) // at least: 36 surround master + lanes; 35 multiband kind 16; 34 follower insert / master targets; 33 audio follower; 32 de-esser; 31 sidechain key; 30 strip stereo mode; 29 measureSweep; 28 convolution reverb user IR; 27 convolution reverb; 26 midiOutputSystem; 25 saturation/utility; 24 tempo map; 23 3589c parametricEq; 22 MX-2b; 21 DAW-G2 multi-output instruments; 20 DAW-E7c setAutomation; 19 DAW-E6b hostGroup; 18 DAW-E6c getPerf; 17 DAW-E6 getPdc; DAW-E4a: pluginState* (pluginStateProtocol.test.ts); 16 DAW-E5a pluginEditor
  for (const t of ['pluginSlotAdd', 'pluginSlotRemove', 'pluginSlotSet', 'pluginSlotStatus', 'pluginSlotUnlock', 'pluginSlotKill']) assert.equal(requiredVersion(t), 13, t)
  assert.equal(requiredVersion('pluginSlotAdd', add()), 13)
  assert.equal(requiredVersion('setEngineWorkers'), 12)
})

test('DAW-E6b protocol 19: optional hostGroup token, shared flag and host-shared reason', () => {
  assert.equal(requiredVersion('pluginSlotAdd', add({ hostGroup: 's' })), 19)
  assert.equal(requiredVersion('pluginSlotAdd', add({ hostGroup: '' })), 19, 'any hostGroup field needs 19 (older services refuse unknown fields)')
  for (const g of ['', 's', 't:3', 'g-1']) assert.ok(validateRequest(add({ hostGroup: g })).ok, g)
  for (const g of ['Track A', 'x'.repeat(49), 't/1', 3, null]) assert.ok(!validateRequest(add({ hostGroup: g })).ok, String(g))
  const ev = { track: 'a', slot: 0, epoch: 1, state: 'restarted', reason: 'host-shared', latency: 512, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false, shared: true }
  assert.ok(validatePluginSlotEvent(ev).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, shared: false }).ok, 'shared is only ever true')
  assert.ok(!validatePluginSlotEvent({ ...ev, shared: 'yes' }).ok)
})

test('DAW-G2 protocol 21: instrument slot outputs, linked output tracks, event outputs', () => {
  assert.equal(requiredVersion('pluginSlotAdd', add({ slot: -1, outputs: 3 })), 21)
  for (const n of [1, 2, 8]) assert.ok(validateRequest(add({ slot: -1, outputs: n })).ok, String(n))
  for (const n of [0, 9, 1.5, '2']) assert.ok(!validateRequest(add({ slot: -1, outputs: n })).ok, String(n))
  assert.ok(!validateRequest(add({ slot: 0, outputs: 2 })).ok, 'effect slots have no outputs')
  const prep = (outputs: unknown, extra: Record<string, unknown> = { plugin: true }) =>
    ({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'a', track: 1, ...extra, outputs }] })
  const ok = prep([{ id: 'k', bus: 1 }, { id: 's', bus: 2 }])
  assert.ok(validateRequest(ok).ok)
  assert.equal(requiredVersion('instrumentPrepare', ok), 21)
  assert.equal(requiredVersion('instrumentPrepare', { type: 'instrumentPrepare', id: 1, tracks: [{ id: 'a', track: 1, plugin: true }] }), 14)
  for (const bad of [[], [{ id: 'k', bus: 0 }], [{ id: 'k', bus: 8 }], [{ id: 'a', bus: 1 }], [{ id: 'k', bus: 1 }, { id: 'k', bus: 2 }],
    [{ id: 'k', bus: 1 }, { id: 's', bus: 1 }], [{ id: 'k', bus: 1, gain: 1 }], 'k'])
    assert.ok(!validateRequest(prep(bad)).ok, JSON.stringify(bad))
  assert.ok(!validateRequest(prep([{ id: 'k', bus: 1 }], {})).ok, 'outputs need a plugin instrument track')
  const ev = { track: 'a', slot: -1, epoch: 1, state: 'ready', latency: 512, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false, outputs: 3 }
  assert.ok(validatePluginSlotEvent(ev).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, outputs: 9 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, slot: 0 }).ok, 'outputs only on the instrument slot')
})

test('DAW-E3b protocol 14: instrument slot -1 and instrument track `plugin: true`', () => {
  assert.equal(requiredVersion('pluginSlotAdd', add({ slot: -1 })), 14)
  assert.equal(requiredVersion('pluginSlotKill', { track: 'a', slot: -1 }), 14)
  assert.ok(validateRequest(add({ slot: -1 })).ok)
  const master = validateRequest(add({ slot: -1, track: '@master' }))
  assert.ok(!master.ok && /master has no instrument/.test(master.error))
  assert.ok(!validateRequest(add({ slot: -5 })).ok) // MX-racksd: slots -2 .. -4 are the extra rack instruments (protocol 42), -5 is out of range
  assert.ok(validateRequest(add({ slot: -2 })).ok)
  assert.equal(requiredVersion('pluginSlotAdd', add({ slot: -2 })), 42)
  assert.ok(validateRequest({ type: 'pluginSlotSet', id: 1, track: 'a', slot: -1, bypass: false }).ok)
  const prep = { type: 'instrumentPrepare', id: 1, tracks: [{ id: 'a', track: 1, plugin: true }] }
  assert.ok(validateRequest(prep).ok)
  assert.equal(requiredVersion('instrumentPrepare', prep), 14)
  assert.equal(requiredVersion('instrumentPrepare', { tracks: [{ id: 'a', track: 1 }] }), 7)
  for (const bad of [{ plugin: false }, { plugin: 'yes' }, { plugin: true, voice: {} }, { plugin: true, sampler: { zones: [] } }]) {
    const r = validateRequest({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'a', track: 1, ...bad }] })
    assert.ok(!r.ok, JSON.stringify(bad))
  }
  const render = { type: 'renderOffline', id: 1, sampleRate: 48000, startSample: 0, lengthSamples: 100, format: 'wav', bitDepth: 32, dither: 'none', seed: 1,
    instruments: { tracks: [{ id: 'a', track: 1, plugin: true }], score: [] } }
  assert.ok(validateRequest(render).ok)
  assert.equal(requiredVersion('renderOffline', render), 14)
  const ev = { track: 'a', slot: -1, epoch: 1, state: 'ready', latency: 256, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false }
  assert.ok(validatePluginSlotEvent(ev).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, track: '@master' }).ok)
})

test('pluginSlotAdd: valid trusted and sandboxed requests pass; every field checked; unknown fields refused', () => {
  assert.ok(validateRequest(add()).ok)
  assert.ok(validateRequest(add({ trusted: false, container: 'MontageMirage.Plugin.0123456789abcdef' })).ok)
  assert.ok(validateRequest(add({ track: '@master', slot: 3 })).ok)
  const refused: [Record<string, unknown>, RegExp][] = [
    [{ slot: 4 }, /slot out of range/],
    [{ slot: -5 }, /slot out of range/],
    [{ track: '' }, /track id/],
    [{ uid: 'a b' }, /uid/],
    [{ uid: '' }, /uid/],
    [{ trusted: 'yes' }, /trust/],
    [{ trusted: false, container: '' }, /container/],
    [{ trusted: false, container: 'Other.Name' }, /container/],
    [{ trusted: true, container: 'MontageMirage.X' }, /container/],
    [{ memoryLimitMb: 32 }, /memory/],
    [{ size: 0 }, /size/],
    [{ mtimeMs: -1 }, /mtime/],
    [{ mix: 1.5 }, /dry\/wet/],
    [{ bypass: undefined }, /dry\/wet|bypass/],
    [{ path: 'relative\\x.vst3' }, /path/],
  ]
  for (const [over, re] of refused) {
    const r = validateRequest(add(over))
    assert.ok(!r.ok && re.test(r.error), `${JSON.stringify(over)} -> ${JSON.stringify(r)}`)
  }
  const extra = validateRequest({ ...add(), env: 'x' })
  assert.ok(!extra.ok && /unexpected field/.test(extra.error))
  const nan = validateRequest(add({ mix: Number.NaN }))
  assert.ok(!nan.ok)
})

test('plugin path rules: absolute drive path, backslashes, no traversal/UNC/device/quotes, .vst3', () => {
  for (const p of ['C:\\VST3\\A.vst3', 'D:\\Some Folder\\Plug (x64).VST3', 'C:\\VST3\\Bundle.vst3']) assert.ok(validPluginPath(p), p)
  for (const p of ['\\\\server\\share\\a.vst3', '\\\\?\\C:\\a.vst3', 'C:/VST3/a.vst3', 'C:\\VST3\\..\\a.vst3', 'C:\\VST3\\.\\a.vst3', 'C:\\VST3\\\\a.vst3',
    'C:\\VST3\\a.dll', 'C:\\VST3\\a"b.vst3', 'C:\\VST3\\a\u0001.vst3', 'C:\\VST3\\a:stream.vst3', 'C:\\VST3\\*.vst3', `C:\\${'x'.repeat(1100)}.vst3`, 'x.vst3'])
    assert.ok(!validPluginPath(p), p)
})

test('pluginSlotRemove / Set / Status / Kill shapes', () => {
  assert.ok(validateRequest({ type: 'pluginSlotRemove', id: 1, track: 'a', slot: 1 }).ok)
  assert.ok(validateRequest({ type: 'pluginSlotRemove', id: 1, all: true }).ok)
  assert.ok(!validateRequest({ type: 'pluginSlotRemove', id: 1, all: false }).ok)
  assert.ok(!validateRequest({ type: 'pluginSlotRemove', id: 1, all: true, track: 'a' }).ok)
  assert.ok(validateRequest({ type: 'pluginSlotSet', id: 1, track: 'a', slot: 0, bypass: false }).ok)
  assert.ok(validateRequest({ type: 'pluginSlotSet', id: 1, track: 'a', slot: 0, mix: 0.25 }).ok)
  const nothing = validateRequest({ type: 'pluginSlotSet', id: 1, track: 'a', slot: 0 })
  assert.ok(!nothing.ok && /nothing to set/.test(nothing.error))
  assert.ok(validateRequest({ type: 'pluginSlotStatus', id: 1 }).ok)
  assert.ok(validateRequest({ type: 'pluginSlotUnlock', id: 1 }).ok)
  assert.ok(validateRequest({ type: 'pluginSlotKill', id: 1, track: 'a', slot: 0 }).ok)
  assert.ok(!validateRequest({ type: 'pluginSlotStatus', id: 1, track: 'a' }).ok)
})

test('pluginSlot event: strict schema (states, reasons, counters, unknown keys)', () => {
  const ev = { track: 'a', slot: 0, epoch: 1, state: 'restarted', latency: 512, crashes: 1, restarts: 1, hostLate: 3, sanitised: 0, forcedBypass: true }
  assert.ok(validatePluginSlotEvent(ev).ok)
  assert.ok(validatePluginSlotEvent({ ...ev, state: 'refused', reason: 'load-failed' }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, state: 'exploded' }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, reason: 'C:\\secret\\path' }).ok, 'free text never accepted as a reason')
  assert.ok(!validatePluginSlotEvent({ ...ev, crashes: -1 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, epoch: 0 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, name: 'Plugin' }).ok)
  // DAW-E6-2: optional CPU fractions of the block budget (0..1000)
  assert.ok(validatePluginSlotEvent({ ...ev, cpu: 0.187, peakCpu: 0.25 }).ok)
  assert.ok(validatePluginSlotEvent({ ...ev, cpu: 0, peakCpu: 1000 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, cpu: -0.1 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, peakCpu: 1000.5 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, cpu: '0.2' }).ok)
  // DAW-E6-2 cp4: host memory (MiB) and device underruns since ready, optional whole numbers
  assert.ok(validatePluginSlotEvent({ ...ev, memoryMb: 37, underruns: 0 }).ok)
  assert.ok(validatePluginSlotEvent({ ...ev, memoryMb: 0, underruns: 12 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, memoryMb: 1.5 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, memoryMb: 2 ** 20 + 1 }).ok)
  assert.ok(!validatePluginSlotEvent({ ...ev, underruns: -1 }).ok)
  assert.ok(validateIncoming({ type: 'event', name: 'pluginSlot', data: ev }).ok, 'event name known to the transport')
})
