// DAW-ASIO2 (docs/spec/2026-11-09-asio-integration.md §7, §9): pure fallback rule, dropouts per minute, protocol v9 control
// panel request, and the DeviceController's WASAPI fallback against a scripted fake service (no process, no driver).
import assert from 'node:assert/strict'
import test from 'node:test'
import { asioErrorFallsBack, asioFallbackChoice, parseDeviceState, xrunsPerMinute, PLATFORM_TABLE, type DeviceChoice, type DeviceList } from '../src/shared/audioDevices'
import { requiredVersion, validateRequest, PROTOCOL_VERSION } from '../src/shared/audioProtocol'
import { DeviceController, parseDeviceList } from '../src/main/audioDevices'
import { asioChannelSummary, parseChannelNames } from '../src/shared/audioDevices'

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
  assert.equal(PROTOCOL_VERSION, 10)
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
