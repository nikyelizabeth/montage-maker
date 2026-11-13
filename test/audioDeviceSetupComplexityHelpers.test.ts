import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  actualBufferNote,
  asReply,
  buildDeviceChoice,
  deviceStatusText,
  driverSelectOptions,
  inputSelectOptions,
  mergeMeasuredRoundTrip,
  outputSelectOptions,
  parseList,
  previewAsioFixture,
  previewMeasuredRow,
  roundTripDisplayText,
  selectedOutputPairStart,
  toDb
} from '../src/renderer/src/components/music/audioDeviceSetupComplexityHelpers'
import { CLOSED_STATE, type DeviceState } from '../src/shared/audioDevices'
import type { MeasuredRoundTrip } from '../src/shared/audioRoundTrip'

test('asReply / parseList / toDb preserve engine reply rules', () => {
  assert.equal(asReply(null).ok, false)
  assert.match(String(asReply(null).error), /No answer/)
  assert.equal(parseList({ ok: false }), null)
  assert.equal(parseList({ ok: true, value: { backend: 'nope', outputs: [], inputs: [] } }), null)
  const list = parseList({ ok: true, value: { backend: 'wasapi-shared', outputs: [], inputs: [] } })
  assert.equal(list?.backend, 'wasapi-shared')
  assert.equal(toDb(0), -Infinity)
  assert.ok(toDb(1) > -0.1 && toDb(1) < 0.1)
})

test('deviceStatusText covers open / disconnected / closed', () => {
  assert.match(deviceStatusText({ ...CLOSED_STATE, state: 'open', sampleRate: 48000, bufferFrames: 256 }), /Open: 48000 Hz, 256 frames/)
  assert.match(deviceStatusText({ ...CLOSED_STATE, state: 'disconnected', reason: 'gone' }), /Disconnected: gone/)
  assert.match(deviceStatusText({ ...CLOSED_STATE, state: 'closed', reason: 'ok' }), /Closed: ok/)
})

test('roundTripDisplayText prefers Measured then Reported then not measured', () => {
  const measured: MeasuredRoundTrip = {
    backend: 'asio',
    driver: 'drv',
    bufferFrames: 128,
    sampleRate: 48000,
    samples: 480,
    measuredAt: '2026-01-02T00:00:00.000Z'
  }
  assert.match(roundTripDisplayText(measured, true, CLOSED_STATE), /^Measured: 10 ms/)
  const reported: DeviceState = {
    ...CLOSED_STATE,
    state: 'open',
    inputId: 'in',
    outputLatencyMs: 5.2,
    inputLatencyMs: 4.8
  }
  assert.equal(roundTripDisplayText(undefined, true, reported), 'Reported: 10 ms')
  assert.equal(roundTripDisplayText(undefined, false, CLOSED_STATE), 'not measured')
})

test('actualBufferNote / select options / pair start', () => {
  assert.equal(actualBufferNote('wasapi-shared', 480, 512), '(the driver chose this; shared mode fixes the buffer size)')
  assert.equal(actualBufferNote('asio', 256, 512), '(the driver chose this)')
  assert.equal(actualBufferNote('asio', 512, 512), null)
  assert.equal(driverSelectOptions([])[0].value, 'wasapi-shared')
  assert.deepEqual(outputSelectOptions(null), [{ value: '', label: 'No output devices' }])
  assert.equal(inputSelectOptions(null)[0].label, 'None')
  assert.equal(selectedOutputPairStart([{ start: 2 }, { start: 4 }], 4), 4)
  assert.equal(selectedOutputPairStart([{ start: 2 }], 9), 0)
})

test('buildDeviceChoice / mergeMeasuredRoundTrip / preview fixtures', () => {
  const c = buildDeviceChoice({ backend: 'asio', outputId: 'o', inputId: 'i', sampleRate: 44100, bufferFrames: 128, outStart: 2 })
  assert.equal(c.outputChannelStart, 2)
  assert.equal(c.inputId, 'i')
  const noIn = buildDeviceChoice({ backend: 'wasapi-shared', outputId: 'o', inputId: '', sampleRate: 48000, bufferFrames: 256, outStart: 0 })
  assert.equal('inputId' in noIn, false)
  assert.equal('outputChannelStart' in noIn, false)

  const row: MeasuredRoundTrip = {
    backend: 'asio',
    driver: 'd',
    bufferFrames: 64,
    sampleRate: 48000,
    samples: 100,
    measuredAt: '2026-01-01T00:00:00.000Z'
  }
  const merged = mergeMeasuredRoundTrip([row, { ...row, samples: 50 }], { ...row, samples: 200 })
  assert.equal(merged.length, 1)
  assert.equal(merged[0].samples, 200)

  const fx = previewAsioFixture()
  assert.equal(fx.driver, 'Focusrite USB ASIO')
  assert.equal(fx.list.backend, 'asio')
  assert.equal(fx.state.backend, 'asio')
  assert.ok(fx.state.asioFallback)

  const open: DeviceState = {
    ...CLOSED_STATE,
    state: 'open',
    backend: 'asio',
    outputId: 'Focusrite USB ASIO',
    bufferFrames: 512,
    sampleRate: 44100
  }
  const preview = previewMeasuredRow(open, '2026-02-01T00:00:00.000Z')
  assert.ok(preview)
  assert.equal(preview?.samples, Math.round(44100 * 0.0112))
  assert.equal(previewMeasuredRow(CLOSED_STATE, 'x'), null)
})
