// DAW-B2: device setup rules (pure) and the controller against the Node STUB's fake backend (test/fixtures/audio-service-stub.mjs).
// The stub is NOT the engine; the real native service is covered by `npm run test:native`.
import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import {
  bufferLatencyMs,
  bufferNote,
  buildDiagnostics,
  normalizeDevicePrefs,
  parseDeviceState,
  redactDiagnostics,
  resolveChoice,
  validDeviceId,
  validateChoice,
  type BackendInfo,
  type DeviceChoice,
  type DeviceList
} from '../src/shared/audioDevices'
import { validateRequest } from '../src/shared/audioProtocol'
import { DeviceController } from '../src/main/audioDevices'
import { AudioService } from '../src/main/audioService'

const good: DeviceChoice = { backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 512 }
const backends: BackendInfo[] = [
  { id: 'wasapi-shared', label: 'WASAPI (shared)', available: true },
  { id: 'asio', label: 'ASIO', available: false, reason: 'not available in this build' }
]
const dev = (id: string, isDefault = false, rates: number[] = []) => ({ id, name: id, isDefault, channels: 2, sampleRates: rates, bufferSizes: [] })
const list: DeviceList = { backend: 'wasapi-shared', outputs: [dev('Speakers', true, [44100, 48000]), dev('Headphones', false, [48000])], inputs: [dev('Mic', true)] }

test('validateChoice accepts a good choice and rejects bad ones', () => {
  assert.ok(validateChoice(good).ok)
  assert.ok(validateChoice({ ...good, inputId: 'Mic' }).ok)
  const bad: unknown[] = [
    null, [], 'x', { ...good, backend: 'nope' }, { ...good, sampleRate: 12345 }, { ...good, sampleRate: '48000' }, { ...good, bufferFrames: 100 },
    { ...good, outputId: '' }, { ...good, outputId: 'x'.repeat(129) }, { ...good, outputId: 'a\u0000b' }, { ...good, inputId: 5 }, { ...good, extra: 1 },
    { ...good, sampleRate: NaN }
  ]
  for (const b of bad) assert.equal(validateChoice(b).ok, false, JSON.stringify(b))
  assert.equal(validDeviceId('Speakers (Realtek(R) Audio)'), true)
  assert.equal(validDeviceId('line\nbreak'), false)
})

test('protocol: device requests validate; invalid open is rejected', () => {
  assert.ok(validateRequest({ type: 'listBackends', id: 1 }).ok)
  assert.ok(validateRequest({ type: 'listDevices', id: 2, backend: 'wasapi-shared' }).ok)
  assert.ok(validateRequest({ type: 'openDevice', id: 3, ...good }).ok)
  assert.ok(validateRequest({ type: 'testTone', id: 4, on: true }).ok)
  for (const b of [
    { type: 'listDevices', id: 1, backend: 'x' }, { type: 'listDevices', id: 1 }, { type: 'openDevice', id: 1, ...good, sampleRate: 1 },
    { type: 'openDevice', id: 1, ...good, bufferFrames: 7 }, { type: 'openDevice', id: 1 }, { type: 'testTone', id: 1, on: 'yes' },
    { type: 'closeDevice', id: 1, x: 1 }, { type: 'ping', id: 1, backend: 'wasapi-shared' }
  ]) assert.equal(validateRequest(b).ok, false, JSON.stringify(b))
})

test('fallback: a missing device uses the system default with a notice and never rewrites the saved choice', () => {
  const saved: DeviceChoice = { ...good, outputId: 'Unplugged USB DAC', inputId: 'Gone Mic' }
  const copy = JSON.stringify(saved)
  const r = resolveChoice(saved, backends, list)
  assert.equal(r.choice?.outputId, 'Speakers')
  assert.equal(r.choice?.inputId, undefined)
  assert.equal(r.usedFallback, true)
  assert.ok(r.notices.some((n) => /not connected/.test(n)))
  assert.equal(JSON.stringify(saved), copy, 'saved choice untouched')
  // nothing saved: the default, no notices
  const fresh = resolveChoice(undefined, backends, list)
  assert.equal(fresh.choice?.outputId, 'Speakers')
  assert.deepEqual(fresh.notices, [])
  // saved device present: used as is
  const same = resolveChoice({ ...good, outputId: 'Headphones' }, backends, list)
  assert.equal(same.choice?.outputId, 'Headphones')
  assert.equal(same.usedFallback, false)
})

test('fallback: unavailable backend, unsupported rate, no devices', () => {
  const asio = resolveChoice({ ...good, backend: 'asio' }, backends, list)
  assert.equal(asio.choice?.backend, 'wasapi-shared')
  assert.ok(asio.notices.some((n) => /ASIO is not available/.test(n)))
  const rate = resolveChoice({ ...good, outputId: 'Headphones', sampleRate: 44100 }, backends, list)
  assert.equal(rate.choice?.sampleRate, 48000)
  assert.ok(rate.notices.some((n) => /44100/.test(n)))
  const none = resolveChoice(good, backends, { ...list, outputs: [] })
  assert.equal(none.choice, null)
  assert.equal(resolveChoice(good, [], null).choice, null)
})

test('high rates: 176.4/192 kHz are accepted, filtered to the device, fall back to the nearest with a notice; ms at 192000', () => {
  assert.ok(validateChoice({ ...good, sampleRate: 176400 }).ok)
  assert.ok(validateChoice({ ...good, sampleRate: 192000 }).ok)
  assert.equal(validateChoice({ ...good, sampleRate: 384000 }).ok, false)
  const hi = { ...list, outputs: [dev('Speakers', true, [44100, 48000, 96000]), dev('Studio', false, [48000, 176400, 192000])] }
  // device without 192 kHz: nearest supported rate (96000) and a notice
  const fb = resolveChoice({ ...good, sampleRate: 192000 }, backends, hi)
  assert.equal(fb.choice?.sampleRate, 96000)
  assert.equal(fb.usedFallback, true)
  assert.ok(fb.notices.some((n) => /192000/.test(n) && /96000/.test(n)))
  // device that has it: used as is, no notice
  const ok = resolveChoice({ ...good, outputId: 'Studio', sampleRate: 192000 }, backends, hi)
  assert.equal(ok.choice?.sampleRate, 192000)
  assert.deepEqual(ok.notices, [])
  // 176.4 saved on a 48k-only device: falls to 48000
  const low = resolveChoice({ ...good, outputId: 'Headphones', sampleRate: 176400 }, backends, list)
  assert.equal(low.choice?.sampleRate, 48000)
  // ms text at 192 kHz: 4096 frames = 21.3 ms; 32 frames = 0.2 ms
  assert.ok(Math.abs(bufferLatencyMs(4096, 192000) - 21.333) < 0.01)
  assert.match(bufferNote(4096, 192000) ?? '', /about 21 ms at 192000 Hz/)
  assert.match(bufferNote(32, 192000) ?? '', /0\.2 ms/)
})

test('preferences round trip through JSON; junk becomes "no saved choice"', () => {
  const c: DeviceChoice = { ...good, inputId: 'Mic', bufferFrames: 256 }
  assert.deepEqual(normalizeDevicePrefs(JSON.parse(JSON.stringify(c))), c)
  assert.equal(normalizeDevicePrefs({ ...c, sampleRate: 7 }), undefined)
  assert.equal(normalizeDevicePrefs('x'), undefined)
  assert.equal(normalizeDevicePrefs(undefined), undefined)
})

test('device state parsing is defensive', () => {
  const s = parseDeviceState({ state: 'open', backend: 'wasapi-shared', outputId: 'A', sampleRate: 48000, bufferFrames: 256, xruns: 3, outputLatencyMs: 5.3, tone: true })
  assert.equal(s.state, 'open')
  assert.equal(s.xruns, 3)
  assert.equal(s.inputLatencyMs, null)
  assert.equal(parseDeviceState({ state: 'weird', xruns: -4, sampleRate: NaN }).state, 'closed')
  assert.equal(parseDeviceState(null).state, 'closed')
})

test('diagnostics: no file paths, e-mail or profile names; says round trip is not measured', () => {
  const text = buildDiagnostics({
    engine: 'test', engineStatus: 'ready', platform: 'Windows', backends, list,
    state: { state: 'open', backend: 'wasapi-shared', outputId: 'Speakers', sampleRate: 48000, bufferFrames: 512, xruns: 2, outputLatencyMs: 11.5, inputLatencyMs: null, tone: false },
    notices: ['Saved device missing, see C:\\Users\\nickh\\Videos\\Holiday montage\\a.wav or /home/nick/x.wav, mail nick@example.com, profile Alexandra'],
    privateNames: ['Alexandra', 'Holiday montage']
  })
  assert.doesNotMatch(text, /C:\\|\/home\/|nick@|Alexandra|Holiday|Users/)
  assert.match(text, /Round-trip latency: not measured/)
  assert.match(text, /Dropouts \(xruns\): 2/)
  assert.match(text, /ASIO: not available/)
  assert.equal(redactDiagnostics('\\\\server\\share\\x'), '[path]')
})

// ---- controller against the stub's fake backend ----
const STUB = path.join(process.cwd(), 'test', 'fixtures', 'audio-service-stub.mjs')
function setup(hooks = true): { svc: AudioService; ctl: DeviceController; states: string[] } {
  const states: string[] = []
  let ctl: DeviceController
  const svc = new AudioService({
    command: process.execPath,
    args: [STUB, ...(hooks ? ['--test-hooks'] : [])],
    startTimeoutMs: 3000,
    requestTimeoutMs: 1000,
    pingIntervalMs: 500,
    eventCoalesceMs: 5,
    onEvent: (e) => ctl.handleEvent(e.name, e.data)
  })
  ctl = new DeviceController(svc, 'node stub')
  ctl.onState = (s) => states.push(s.state)
  return { svc, ctl, states }
}
const until = async (f: () => boolean, ms = 3000): Promise<void> => {
  const t = Date.now()
  while (!f()) {
    if (Date.now() - t > ms) throw new Error('timed out waiting')
    await new Promise((r) => setTimeout(r, 10))
  }
}

test('controller: nothing starts until asked; backends show ASIO as not available with the reason', async () => {
  const { svc, ctl } = setup()
  try {
    assert.equal(svc.status, 'idle')
    const b = await ctl.backends()
    assert.ok(b.ok)
    if (b.ok) {
      assert.equal(b.value.find((x) => x.id === 'wasapi-shared')?.available, true)
      const asio = b.value.find((x) => x.id === 'asio')
      assert.equal(asio?.available, false)
      assert.match(asio?.reason ?? '', /not available in this build/)
    }
    const bad = await ctl.devices('asio')
    assert.equal(bad.ok, false)
    if (!bad.ok) assert.match(bad.error, /not available/)
    assert.equal((await ctl.devices('bogus')).ok, false)
  } finally {
    await svc.stop()
  }
})

test('controller: enumerate, open, change buffer, close; invalid and unsupported combinations return a reason', async () => {
  const { svc, ctl } = setup()
  try {
    const l = await ctl.devices('wasapi-shared')
    assert.ok(l.ok)
    if (l.ok) assert.deepEqual(l.value.outputs.map((d) => d.id), ['Fake Speakers', 'Fake Headphones'])
    const o = await ctl.open({ ...good, outputId: 'Fake Speakers', inputId: 'Fake Mic', bufferFrames: 512 })
    assert.ok(o.ok)
    if (o.ok) {
      assert.equal(o.value.state, 'open')
      assert.equal(o.value.bufferFrames, 512)
      assert.ok((o.value.outputLatencyMs ?? 0) > 0)
    }
    const o2 = await ctl.open({ ...good, outputId: 'Fake Speakers', bufferFrames: 128 })
    assert.ok(o2.ok && o2.value.bufferFrames === 128 && o2.value.inputId === undefined)
    // rejected before it reaches the service
    const badRate = await ctl.open({ ...good, outputId: 'Fake Speakers', sampleRate: 12345 })
    assert.ok(!badRate.ok && /sample rate/.test(badRate.error))
    const badBuf = await ctl.open({ ...good, outputId: 'Fake Speakers', bufferFrames: 100 })
    assert.ok(!badBuf.ok && /buffer/.test(badBuf.error))
    // rejected by the device with a reason
    const hi = await ctl.open({ ...good, outputId: 'Fake Speakers', sampleRate: 96000 })
    assert.ok(!hi.ok && /96000/.test(hi.error))
    const missing = await ctl.open({ ...good, outputId: 'No such device' })
    assert.ok(!missing.ok && /not found/.test(missing.error))
    const asio = await ctl.open({ ...good, backend: 'asio' })
    assert.ok(!asio.ok && /not available/.test(asio.error))
    const c = await ctl.close()
    assert.ok(c.ok && c.value.state === 'closed')
  } finally {
    await svc.stop()
  }
})

test('controller: test tone needs an open device; tone state reaches the UI as an event', async () => {
  const { svc, ctl, states } = setup()
  try {
    assert.ok(!(await ctl.tone(true)).ok)
    assert.ok((await ctl.open({ ...good, outputId: 'Fake Speakers' })).ok)
    const t = await ctl.tone(true)
    assert.ok(t.ok && t.value.tone)
    await until(() => states.includes('open'))
    assert.equal((await ctl.tone('yes')).ok, false)
  } finally {
    await svc.stop()
  }
})

test('disconnect while open: state event reaches the UI, the service stays alive, re-plugging resumes', async () => {
  const { svc, ctl, states } = setup()
  try {
    assert.ok((await ctl.open({ ...good, outputId: 'Fake Speakers' })).ok)
    assert.ok((await ctl.tone(true)).ok)
    const pid = svc.pid
    assert.ok((await ctl.debugUnplug(false)).ok)
    await until(() => states.includes('disconnected'))
    assert.equal(ctl.state.state, 'disconnected')
    assert.equal(ctl.state.tone, false, 'tone stopped')
    assert.match(ctl.state.reason ?? '', /removed/)
    assert.equal(svc.status, 'ready')
    assert.equal(svc.pid, pid, 'same process')
    assert.equal((await svc.request({ type: 'ping' })).ok, true)
    // choosing another device resumes without an app restart
    const other = await ctl.open({ ...good, outputId: 'Fake Headphones' })
    assert.ok(other.ok && other.value.state === 'open')
    await ctl.debugUnplug(true)
    assert.equal((await ctl.refreshState()).state, 'open')
  } finally {
    await svc.stop()
  }
})

test('the unplug test hook is refused unless the service was started with --test-hooks', async () => {
  const { svc, ctl } = setup(false)
  try {
    const r = await ctl.debugUnplug(false)
    assert.ok(!r.ok && /test hooks are off/.test(r.error))
  } finally {
    await svc.stop()
  }
})

test('saved choice is resolved against the live device list', async () => {
  const { svc, ctl } = setup()
  try {
    const r = await ctl.resolveSaved({ ...good, outputId: 'Gone USB DAC' })
    assert.ok(r.ok)
    if (r.ok) {
      assert.equal(r.value.choice?.outputId, 'Fake Speakers')
      assert.ok(r.value.notices.length > 0)
    }
    const text = await ctl.diagnostics('Windows', null, [])
    assert.match(text, /Backends:/)
  } finally {
    await svc.stop()
  }
})
