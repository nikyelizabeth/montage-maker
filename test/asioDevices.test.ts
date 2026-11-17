// DAW-ASIO2 (docs/spec/2026-11-09-asio-integration.md §7, §9): pure fallback rule, dropouts per minute, protocol v9 control
// panel request, and the DeviceController's WASAPI fallback against a scripted fake service (no process, no driver).
import assert from 'node:assert/strict'
import test from 'node:test'
import { asioErrorFallsBack, asioFallbackChoice, parseDeviceState, xrunsPerMinute, PLATFORM_TABLE, type DeviceChoice, type DeviceList } from '../src/shared/audioDevices'
import { requiredVersion, validateRequest, PROTOCOL_VERSION } from '../src/shared/audioProtocol'
import { DeviceController, NO_LOOPBACK_MESSAGE, parseDeviceList, readRoundTripChunks } from '../src/main/audioDevices'
import { asioChannelSummary, outputPairs, parseChannelNames, validOutputChannelStart, validateChoice } from '../src/shared/audioDevices'
import { makeImpulse } from '../src/shared/audioRoundTrip'
import { measureConfirmText, measureOutputLabel, measureTipText, roundTripErrorText } from '../src/renderer/src/components/music/roundTripText'

test('FIX-DAW-ASIO2c row 1: round-trip texts name the open output (WASAPI / pair start 0 -> output 1, start 2 -> output 3)', () => {
  assert.equal(measureOutputLabel(undefined), 'output 1')
  assert.equal(measureOutputLabel(0), 'output 1')
  assert.equal(measureOutputLabel(2), 'output 3')
  assert.equal(measureTipText(0), 'Connect output 1 to input 1 with a cable, turn monitoring off, then measure.')
  assert.equal(measureTipText(2), 'Connect output 3 to input 1 with a cable, turn monitoring off, then measure.')
  assert.equal(measureConfirmText(0), 'Connect output 1 to input 1 with a cable and turn monitoring off. A short click plays on output 1.')
  assert.equal(measureConfirmText(2), 'Connect output 3 to input 1 with a cable and turn monitoring off. A short click plays on output 3.')
  assert.equal(roundTripErrorText(NO_LOOPBACK_MESSAGE, 0), NO_LOOPBACK_MESSAGE)
  assert.equal(roundTripErrorText(NO_LOOPBACK_MESSAGE, 2), 'No loopback signal found. Connect output 3 to input 1 and try again.')
  assert.equal(roundTripErrorText('Choose an input first.', 2), 'Choose an input first.')
})

test('§4 channel names: parsed for the open ASIO driver only, capped at 32 x 64, blank -> Channel N', () => {
  const long = 'y'.repeat(90)
  const raw = {
    backend: 'asio',
    outputs: [
      { id: 'Focusrite USB ASIO', name: 'Focusrite USB ASIO', isDefault: false, channels: 2, sampleRates: [48000], bufferSizes: [512], channelNames: ['Output 1', 'Output 2'] },
      { id: 'Realtek ASIO', name: 'Realtek ASIO', isDefault: false, channels: 0, sampleRates: [], bufferSizes: [] }
    ],
    inputs: [{ id: 'Focusrite USB ASIO', name: 'Focusrite USB ASIO', isDefault: false, channels: 2, sampleRates: [], bufferSizes: [], channelNames: ['Analogue 1', ' ', long, 7] }]
  }
  const l = parseDeviceList(raw)!
  assert.deepEqual(l.outputs[0]!.channelNames, ['Output 1', 'Output 2'])
  assert.equal('channelNames' in l.outputs[1]!, false, 'a driver that is not open has no names')
  assert.deepEqual(l.inputs[0]!.channelNames, ['Analogue 1', 'Channel 2', 'y'.repeat(64), 'Channel 4'])
  assert.equal(parseChannelNames(Array.from({ length: 40 }, (_, i) => `L${i}`))!.length, 32)
  assert.equal(parseChannelNames('nope'), undefined)
  // WASAPI lists carry no channelNames (native puts them only for asio).
  assert.equal('channelNames' in parseDeviceList({ backend: 'wasapi-shared', outputs: [{ id: 'S', name: 'S', channels: 2 }], inputs: [] })!.outputs[0]!, false)
})

test('§4 channel summary: first two outputs in use, first input; others listed; none -> null', () => {
  assert.deepEqual(asioChannelSummary(['O1', 'O2', 'O3', 'O4'], 'output'), { inUse: ['O1', 'O2'], others: ['O3', 'O4'] })
  assert.deepEqual(asioChannelSummary(['Mono out'], 'output'), { inUse: ['Mono out'], others: [] })
  assert.deepEqual(asioChannelSummary(['In 1', 'In 2'], 'input'), { inUse: ['In 1'], others: ['In 2'] })
  assert.equal(asioChannelSummary([], 'input'), null)
  assert.equal(asioChannelSummary(undefined, 'output'), null)
})

const dev = (id: string, isDefault = false, rates: number[] = [], sizes: number[] = []) => ({ id, name: id, isDefault, channels: 2, sampleRates: rates, bufferSizes: sizes })
const wasapi: DeviceList = { backend: 'wasapi-shared', outputs: [dev('Speakers', true, [44100, 48000]), dev('Headphones', false, [48000])], inputs: [dev('Mic', true)] }
const asio: DeviceChoice = { backend: 'asio', outputId: 'Focusrite USB ASIO', inputId: 'Focusrite USB ASIO', sampleRate: 96000, bufferFrames: 64 }

test('fallback: last working WASAPI setup is preferred, its input kept when it still exists', () => {
  const last: DeviceChoice = { backend: 'wasapi-shared', outputId: 'Headphones', inputId: 'Mic', sampleRate: 48000, bufferFrames: 256 }
  const fb = asioFallbackChoice(asio, last, wasapi)
  assert.deepEqual(fb?.choice, last)
  assert.match(fb!.notice, /Focusrite USB ASIO/)
  assert.match(fb!.notice, /WASAPI \(shared\) with Headphones/)
  assert.match(fb!.notice, /tried again next time/)
})

test('fallback: no last WASAPI setup -> system default output at the nearest rate it offers, input off', () => {
  const fb = asioFallbackChoice(asio, undefined, wasapi)
  assert.deepEqual(fb?.choice, { backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 64 })
})

test('fallback: nothing to fall back to', () => {
  assert.equal(asioFallbackChoice(asio, undefined, null), null)
  assert.equal(asioFallbackChoice(asio, undefined, { ...wasapi, outputs: [] }), null)
  assert.equal(asioFallbackChoice(asio, undefined, { ...wasapi, backend: 'wasapi-exclusive' }), null)
})

test('only driver failures fall back; not-built / no driver / bad pairing are shown as they are', () => {
  assert.equal(asioErrorFallsBack('The ASIO driver "X" is in use by another application or failed to open'), true)
  assert.equal(asioErrorFallsBack('not available in this build (ASIO is enabled in internal builds only)'), false)
  assert.equal(asioErrorFallsBack('no ASIO driver installed'), false)
  assert.equal(asioErrorFallsBack('ASIO uses one driver for input and output: choose the same driver for both'), false)
})

test('dropouts per minute: needs 5 s of samples; counter resets never go negative', () => {
  assert.equal(xrunsPerMinute([{ t: 0, xruns: 0 }], 0), null)
  assert.equal(xrunsPerMinute([{ t: 0, xruns: 0 }, { t: 3000, xruns: 2 }], 3000), null)
  assert.equal(xrunsPerMinute([{ t: 0, xruns: 0 }, { t: 30_000, xruns: 3 }], 30_000), 6)
  assert.equal(xrunsPerMinute([{ t: 0, xruns: 9 }, { t: 30_000, xruns: 0 }], 30_000), 0)
  assert.equal(xrunsPerMinute([{ t: 0, xruns: 0 }, { t: 70_000, xruns: 5 }, { t: 80_000, xruns: 5 }], 80_000), 0, 'samples older than a minute are ignored')
})

test('device state: controlPanel and asioFallback are read defensively', () => {
  const s = parseDeviceState({ state: 'open', backend: 'asio', sampleRate: 48000, bufferFrames: 64, xruns: 0, controlPanel: true, asioFallback: 'x'.repeat(500) })
  assert.equal(s.controlPanel, true)
  assert.equal(s.asioFallback?.length, 240)
  assert.equal(parseDeviceState({ state: 'open', controlPanel: 'yes' }).controlPanel, undefined)
})

test('protocol 9: deviceControlPanel takes no fields', () => {
  assert.ok(PROTOCOL_VERSION >= 35) // at least: 36: surround master + lanes; 35: multiband kind 16; 34: follower insert / master targets; 33: graph track `follow` (audio follower); 32: de-esser kind 15; 31: sidechain key; 30: strip stereo mode; 29: measureSweep; 28: convolution reverb user IR; 27: convolution reverb kind 14; 26: midiOutputSystem (MTC send); 25: saturation/utility kinds 10/11; 24: graph tempo map + chorus/flanger; 23: 3589c parametricEq / 32 insert params; 22: MX-2b monitoring; 21: DAW-G2 multi-output instruments; 20: DAW-E7c setAutomation; 19: DAW-E6b hostGroup; 18: DAW-E6c getPerf; 17: DAW-E6 getPdc; 13: DAW-E3a2 pluginSlot*; 14: DAW-E3b instrument slot -1 + instrument track `plugin`; 15: DAW-E4a pluginState*; 16: DAW-E5a pluginEditor
  assert.equal(requiredVersion('deviceControlPanel'), 9)
  assert.equal(validateRequest({ type: 'deviceControlPanel', id: 1 }).ok, true)
  assert.equal(validateRequest({ type: 'deviceControlPanel', id: 1, path: 'x' }).ok, false)
})

test('platform table no longer says the ASIO agreement is unsigned', () => {
  const row = PLATFORM_TABLE.find((r) => r.backend === 'ASIO')
  assert.equal(row?.support, 'not in this build')
  assert.doesNotMatch(row?.note ?? '', /not signed/)
})

// ---- controller with a scripted fake service ----
type Req = Record<string, unknown> & { type: string }
function fakeSvc(script: (r: Req) => { ok: true; result: Record<string, unknown> } | { ok: false; error: string }) {
  const sent: Req[] = []
  return {
    sent,
    svc: { status: 'ready' as const, ensureStarted: async () => true, request: async (r: unknown) => { sent.push(r as Req); return script(r as Req) } }
  }
}
const openState = (r: Req) => ({ state: 'open', backend: r['backend'], outputId: r['outputId'], sampleRate: r['sampleRate'], bufferFrames: r['bufferFrames'], xruns: 0 })

test('controller: an ASIO driver that fails to open falls back to WASAPI (shared); the choice asked for stays ASIO', async () => {
  const { svc, sent } = fakeSvc((r) => {
    if (r.type === 'openDevice' && r['backend'] === 'asio') return { ok: false, error: 'The ASIO driver "Focusrite USB ASIO" is in use by another application or failed to open' }
    if (r.type === 'openDevice') return { ok: true, result: openState(r) }
    if (r.type === 'listDevices') return { ok: true, result: { backend: 'wasapi-shared', outputs: [dev('Speakers', true, [48000])], inputs: [] } }
    return { ok: false, error: 'unexpected' }
  })
  const ctl = new DeviceController(svc as never, 'fake')
  const pushed: string[] = []
  ctl.onState = (s) => pushed.push(s.backend ?? '')
  const r = await ctl.open(asio)
  assert.equal(r.ok, true)
  if (r.ok) {
    assert.equal(r.value.backend, 'wasapi-shared')
    assert.equal(r.value.outputId, 'Speakers')
    assert.match(r.value.asioFallback ?? '', /in use by another application/)
  }
  assert.deepEqual(sent.map((x) => `${x.type}:${x['backend'] ?? ''}`), ['openDevice:asio', 'listDevices:wasapi-shared', 'openDevice:wasapi-shared'])
  assert.deepEqual(pushed, ['wasapi-shared'])
  // The service's own deviceState for the WASAPI device keeps the notice until the person opens something.
  ctl.handleEvent('deviceState', { state: 'open', backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 64, xruns: 0 })
  assert.match(ctl.state.asioFallback ?? '', /could not be used/)
  await ctl.open({ backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 512 })
  ctl.handleEvent('deviceState', { state: 'open', backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 512, xruns: 0 })
  assert.equal(ctl.state.asioFallback, undefined)
})

test('controller (DAW-MC2): the resolved graph worker count is sent right before every device open; none without a resolver', async () => {
  const { svc, sent } = fakeSvc((r) => {
    if (r.type === 'openDevice') return { ok: true, result: openState(r) }
    if (r.type === 'setEngineWorkers') return { ok: true, result: { workers: r['workers'], requested: r['workers'] } }
    return { ok: false, error: 'unexpected' }
  })
  const ctl = new DeviceController(svc as never, 'fake')
  const choice = { backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 128 } as const
  assert.equal((await ctl.open(choice)).ok, true)
  assert.deepEqual(sent.map((x) => x.type), ['openDevice'])
  const asked: number[] = []
  ctl.workersFor = (bf) => { asked.push(bf); return 3 }
  assert.equal((await ctl.open(choice)).ok, true)
  assert.deepEqual(sent.slice(1).map((x) => `${x.type}:${x['workers'] ?? ''}`), ['setEngineWorkers:3', 'openDevice:'])
  assert.deepEqual(asked, [128])
  // An older service refuses the request: the device still opens (single thread).
  const old = fakeSvc((r) => (r.type === 'openDevice' ? { ok: true, result: openState(r) } : { ok: false, error: 'needs protocol 12' }))
  const c2 = new DeviceController(old.svc as never, 'fake')
  c2.workersFor = () => 2
  assert.equal((await c2.open(choice)).ok, true)
})

test('controller: an ASIO driver that disappears falls back automatically, but never while a take is open', async () => {
  const { svc, sent } = fakeSvc((r) => {
    if (r.type === 'openDevice') return { ok: true, result: openState(r) }
    if (r.type === 'listDevices') return { ok: true, result: { backend: 'wasapi-shared', outputs: [dev('Speakers', true)], inputs: [] } }
    return { ok: false, error: 'unexpected' }
  })
  const ctl = new DeviceController(svc as never, 'fake')
  assert.equal((await ctl.open(asio)).ok, true)
  let takeOpen = true
  ctl.allowAutoFallback = () => !takeOpen
  const lost = { state: 'disconnected', backend: 'asio', outputId: asio.outputId, sampleRate: 96000, bufferFrames: 64, xruns: 0, reason: 'device removed' }
  ctl.handleEvent('deviceState', lost)
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(sent.filter((x) => x.type === 'openDevice').length, 1, 'no fallback during a take')
  takeOpen = false
  ctl.handleEvent('deviceState', lost)
  await new Promise((r) => setTimeout(r, 20))
  const opens = sent.filter((x) => x.type === 'openDevice')
  assert.equal(opens.length, 2)
  assert.equal(opens[1]!['backend'], 'wasapi-shared')
  assert.equal(ctl.state.backend, 'wasapi-shared')
  assert.match(ctl.state.asioFallback ?? '', /device removed/)
})

test('controller: a driver that crashed the engine is not loaded again this session; WASAPI is used instead', async () => {
  const { svc, sent } = fakeSvc((r) => {
    if (r.type === 'openDevice' && r['backend'] === 'asio') return { ok: false, error: 'engine stopped' }
    if (r.type === 'openDevice') return { ok: true, result: openState(r) }
    if (r.type === 'listDevices') return { ok: true, result: { backend: 'wasapi-shared', outputs: [dev('Speakers', true)], inputs: [] } }
    return { ok: false, error: 'unexpected' }
  })
  const ctl = new DeviceController(svc as never, 'fake')
  const bad: DeviceChoice = { backend: 'asio', outputId: 'ASIO4ALL v2', sampleRate: 48000, bufferFrames: 256 }
  assert.equal((await ctl.open(bad)).ok, true)
  const second = await ctl.open(bad)
  assert.equal(second.ok, true)
  if (second.ok) assert.match(second.value.asioFallback ?? '', /stopped the audio engine earlier/)
  assert.equal(sent.filter((x) => x.type === 'openDevice' && x['backend'] === 'asio').length, 1, 'the crashing driver was asked for once')
})

// DAW-ASIO2c §5: the controller reads the chunked recording, correlates it and stores per backend + driver + buffer + rate.
function scriptedRecording(delay: number | null, total = 48064): (r: Req) => { ok: true; result: Record<string, unknown> } | { ok: false; error: string } {
  const rec = new Float32Array(total)
  if (delay !== null) makeImpulse(64).forEach((v, i) => (rec[delay + i] = v * 0.4))
  return (r) => {
    if (r.type === 'openDevice') return { ok: true, result: { ...openState(r), inputId: r['inputId'] } }
    if (r.type !== 'measureRoundTrip') return { ok: false, error: 'unexpected' }
    const off = (r['offset'] as number | undefined) ?? 0
    const n = Math.min(8000, total - off)
    return { ok: true, result: { frames: total, sampleRate: 48000, offset: off, count: n, data: Buffer.from(rec.buffer, off * 4, n * 4).toString('base64') } }
  }
}
const memStore = () => {
  const box: { list: unknown; writes: number } = { list: null, writes: 0 }
  return { box, store: { read: async () => box.list, write: async (l: unknown[]) => { box.list = l; box.writes++ } } }
}
const scarlett: DeviceChoice = { backend: 'asio', outputId: 'Focusrite USB ASIO', inputId: 'Focusrite USB ASIO', sampleRate: 48000, bufferFrames: 256 }

test('controller round trip: success is stored for this backend + driver + buffer + rate (chunks reassembled)', async () => {
  const { svc, sent } = fakeSvc(scriptedRecording(300))
  const ctl = new DeviceController(svc as never, 'fake')
  const { box, store } = memStore()
  ctl.roundTripStore = store
  assert.equal((await ctl.open(scarlett)).ok, true)
  const r = await ctl.measureRoundTrip(new Date('2026-11-11T10:00:00Z'))
  assert.equal(r.ok, true, JSON.stringify(r))
  if (r.ok) assert.deepEqual(r.value, { backend: 'asio', driver: 'Focusrite USB ASIO', bufferFrames: 256, sampleRate: 48000, samples: 300, measuredAt: '2026-11-11T10:00:00.000Z' })
  assert.equal(sent.filter((x) => x.type === 'measureRoundTrip').length, 7, '48064 frames = 7 chunks of at most 8000')
  assert.equal(box.writes, 1)
  assert.deepEqual(await ctl.roundTrips(), [r.ok ? r.value : null])
})

test('controller round trip: no loopback stores nothing; refused during a take, without a device or without an input', async () => {
  const { svc, sent } = fakeSvc(scriptedRecording(null))
  const ctl = new DeviceController(svc as never, 'fake')
  const { box, store } = memStore()
  ctl.roundTripStore = store
  const none = await ctl.measureRoundTrip()
  assert.ok(!none.ok && /Open an audio device/.test(none.error))
  await ctl.open({ ...scarlett, inputId: undefined } as DeviceChoice)
  const noIn = await ctl.measureRoundTrip()
  assert.ok(!noIn.ok && /Choose an input/.test(noIn.error))
  await ctl.open(scarlett)
  const silent = await ctl.measureRoundTrip()
  assert.deepEqual(silent, { ok: false, error: NO_LOOPBACK_MESSAGE })
  assert.equal(NO_LOOPBACK_MESSAGE, 'No loopback signal found. Connect output 1 to input 1 and try again.')
  assert.equal(box.writes, 0, 'a failed measurement stores nothing')
  let take = true
  ctl.allowMeasure = () => !take
  const before = sent.length
  const during = await ctl.measureRoundTrip()
  assert.ok(!during.ok && /Stop recording/.test(during.error))
  assert.equal(sent.length, before, 'nothing sent to the service during a take')
  take = false
  assert.equal((await ctl.measureRoundTrip()).ok, false)
})

test('round-trip chunks: inconsistent replies are refused (untrusted service data)', () => {
  const data = Buffer.alloc(8).toString('base64')
  assert.ok(readRoundTripChunks({ frames: 2, offset: 0, count: 2, data }))
  assert.equal(readRoundTripChunks({ frames: 2, offset: 1, count: 2, data }), null)
  assert.equal(readRoundTripChunks({ frames: 2, offset: 0, count: 3, data }), null)
  assert.equal(readRoundTripChunks({ frames: 10_000_000, offset: 0, count: 2, data }), null)
  const nan = Buffer.alloc(8); nan.writeFloatLE(NaN, 0)
  assert.equal(readRoundTripChunks({ frames: 2, offset: 0, count: 2, data: nan.toString('base64') }), null)
})

test('§4 output pair: saved choice validated (even, ASIO only, absent = 0), pairs listed from the open driver, WASAPI unchanged', async () => {
  assert.equal(validOutputChannelStart(2, 'asio'), true)
  assert.equal(validOutputChannelStart(0, 'wasapi-shared'), true)
  for (const bad of [1, 3, -2, 32, 2.5, '2']) assert.equal(validOutputChannelStart(bad, 'asio'), false, String(bad))
  assert.equal(validOutputChannelStart(2, 'wasapi-shared'), false)
  assert.equal(validateChoice({ ...scarlett, outputChannelStart: 3 }).ok, false)
  assert.equal(validateChoice({ backend: 'wasapi-shared', outputId: 'S', sampleRate: 48000, bufferFrames: 256, outputChannelStart: 2 }, 'any').ok, false)
  const kept = validateChoice({ ...scarlett, outputChannelStart: 2 }, 'any')
  assert.ok(kept.ok && kept.value.outputChannelStart === 2)
  const zero = validateChoice({ ...scarlett, outputChannelStart: 0 }, 'any')
  assert.ok(zero.ok && !('outputChannelStart' in zero.value), 'absent = 0 (the saved file stays as before)')
  assert.deepEqual(outputPairs(['Output 1', 'Output 2', 'Line 3', 'Line 4', 'S/PDIF']), [{ start: 0, label: 'Output 1 / Output 2' }, { start: 2, label: 'Line 3 / Line 4' }, { start: 4, label: 'S/PDIF' }])
  assert.deepEqual(outputPairs([]), [])
  // The controller sends the pair only when it is not the first one: WASAPI requests are byte-identical to before.
  const { svc, sent } = fakeSvc((r) => ({ ok: true, result: openState(r) }))
  const ctl = new DeviceController(svc as never, 'fake')
  await ctl.open({ backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 256 })
  await ctl.open({ ...scarlett, outputChannelStart: 2 })
  assert.deepEqual(Object.keys(sent[0]!).sort(), ['backend', 'bufferFrames', 'outputId', 'sampleRate', 'type'])
  assert.equal(sent[1]!['outputChannelStart'], 2)
  assert.equal(parseDeviceState({ state: 'open', outputChannelStart: 2 }).outputChannelStart, 2)
  assert.equal(parseDeviceState({ state: 'open', outputChannelStart: 99 }).outputChannelStart, undefined)
})

test('controller: driver settings only for an open ASIO device', async () => {
  const { svc, sent } = fakeSvc((r) => (r.type === 'openDevice' ? { ok: true, result: openState(r) } : r.type === 'deviceControlPanel' ? { ok: true, result: { state: 'open', backend: 'asio', outputId: asio.outputId, sampleRate: 96000, bufferFrames: 128, xruns: 0, controlPanel: true } } : { ok: false, error: 'unexpected' }))
  const ctl = new DeviceController(svc as never, 'fake')
  assert.equal((await ctl.controlPanel()).ok, false)
  await ctl.open(asio)
  const r = await ctl.controlPanel()
  assert.equal(r.ok, true)
  if (r.ok) assert.equal(r.value.bufferFrames, 128)
  assert.equal(sent.at(-1)?.type, 'deviceControlPanel')
})
