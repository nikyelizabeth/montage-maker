// NODE STUB -- NOT THE AUDIO ENGINE. It only speaks the control protocol so the supervisor (src/main/audioService.ts) can be
// tested. It makes no sound, opens no device and is never counted as the DAW engine (ADR §6). The native service
// (native/audio-service/) is not built yet: it waits for CMake + MSVC and for permission to run them unattended.
// Behaviour is chosen by MM_STUB_MODE: normal | badversion | silent | hangafterhello | dieafterhello | garbage | events | clipacks
import net from 'node:net'

const i = process.argv.indexOf('--pipe')
const pipe = i >= 0 ? process.argv[i + 1] : undefined
const mode = process.env.MM_STUB_MODE || 'normal'
if (!pipe) process.exit(2)

const frame = (obj) => {
  const body = Buffer.from(JSON.stringify(obj))
  const out = Buffer.alloc(5 + body.length)
  out.writeUInt32LE(body.length + 1, 0)
  out[4] = 0
  body.copy(out, 5)
  return out
}

const sock = net.connect(pipe)
let buf = Buffer.alloc(0)
let hello = false
sock.on('error', () => process.exit(3))
sock.on('close', () => process.exit(0))
sock.on('data', (d) => {
  buf = Buffer.concat([buf, d])
  while (buf.length >= 5) {
    const len = buf.readUInt32LE(0)
    if (buf.length < 4 + len) break
    const msg = JSON.parse(buf.subarray(5, 4 + len).toString())
    buf = buf.subarray(4 + len)
    handle(msg)
  }
})

const testHooks = process.argv.includes('--test-hooks')
const FAKE_OUT = [
  { id: 'Fake Speakers', name: 'Fake Speakers', isDefault: true, channels: 2, sampleRates: [44100, 48000], bufferSizes: [128, 256, 512] },
  { id: 'Fake Headphones', name: 'Fake Headphones', isDefault: false, channels: 2, sampleRates: [48000], bufferSizes: [256, 512] }
]
const FAKE_IN = [{ id: 'Fake Mic', name: 'Fake Mic', isDefault: true, channels: 1, sampleRates: [], bufferSizes: [] }]
let dev = null
let unplugged = false
const ok = (m, result) => sock.write(frame({ type: 'reply', id: m.id, ok: true, result }))
const err = (m, error) => sock.write(frame({ type: 'reply', id: m.id, ok: false, error }))
const devState = () =>
  dev
    ? { state: dev.state, backend: 'wasapi-shared', outputId: dev.outputId, ...(dev.inputId ? { inputId: dev.inputId } : {}), sampleRate: dev.sampleRate, bufferFrames: dev.bufferFrames, xruns: 0, outputLatencyMs: (dev.bufferFrames / dev.sampleRate) * 1000, tone: dev.tone, ...(dev.state === 'disconnected' ? { reason: 'device removed (simulated)' } : {}) }
    : { state: 'closed', sampleRate: 0, bufferFrames: 0, xruns: 0, tone: false }
const push = () => sock.write(frame({ type: 'event', name: 'deviceState', data: devState() }))

let busyUntil = 0
function handle(m) {
  // slowenum: like the real service, one request thread; later requests (pings too) queue behind a slow enumeration.
  if (mode === 'slowenum' && Date.now() < busyUntil) return void setTimeout(() => handle(m), busyUntil - Date.now() + 1)
  if (mode === 'silent') return
  if (mode === 'hangafterhello' && hello) return
  switch (m.type) {
    case 'hello':
      hello = true
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: { version: mode === 'badversion' ? 999 : 1, engine: 'node-stub' } }))
      if (mode === 'dieafterhello') setTimeout(() => process.exit(1), 50)
      if (mode === 'garbage') sock.write(Buffer.from([0xff, 0xff, 0xff, 0x7f, 0, 1, 2]))
      if (mode === 'events') for (let k = 0; k < 50; k++) sock.write(frame({ type: 'event', name: 'meters', data: { level: k } }))
      if (mode === 'clipacks') for (let k = 0; k < 50; k++) sock.write(frame({ type: 'event', name: 'clipAck', data: { handle: 1, offset: k * 1024, frames: 1024, ok: true } }))
      break
    case 'ping':
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: {} }))
      break
    case 'getState':
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: { engine: 'node-stub', headless: true } }))
      break
    case 'selfTest':
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: { tone: 'none (stub)' } }))
      break
    // ---- fake device backend (DAW-B2 tests): two outputs, one input; no sound. It stands in for 'wasapi-shared'. ----
    case 'listBackends':
      ok(m, { backends: [
        { id: 'wasapi-shared', label: 'WASAPI (shared)', available: true },
        { id: 'asio', label: 'ASIO', available: false, reason: 'not available in this build: the Steinberg ASIO licence agreement is not signed' }
      ] })
      break
    case 'listDevices':
      if (m.backend !== 'wasapi-shared') return err(m, 'not available in this build')
    {
      const reply = () => ok(m, { backend: m.backend, outputs: FAKE_OUT.filter((d) => !(unplugged && d.id === dev?.outputId)), inputs: FAKE_IN })
      // slowenum: a late (not hung) enumeration reply that blocks the request thread.
      if (mode === 'slowenum') {
        busyUntil = Date.now() + 700
        setTimeout(reply, 700)
      } else reply()
      break
    }
    case 'openDevice': {
      if (m.backend !== 'wasapi-shared') return err(m, 'not available in this build')
      if (!FAKE_OUT.some((d) => d.id === m.outputId)) return err(m, 'output device not found')
      if (m.inputId && !FAKE_IN.some((d) => d.id === m.inputId)) return err(m, 'input device not found')
      if (m.sampleRate === 96000) return err(m, 'the device does not support 96000 Hz')
      dev = { outputId: m.outputId, inputId: m.inputId, sampleRate: m.sampleRate, bufferFrames: m.bufferFrames, state: 'open', tone: false }
      unplugged = false
      ok(m, devState())
      push()
      break
    }
    case 'closeDevice':
      dev = null
      ok(m, devState())
      push()
      break
    case 'getDeviceState':
      ok(m, devState())
      break
    case 'testTone':
      if (!dev || dev.state !== 'open') return err(m, 'no device is open')
      dev.tone = m.on
      ok(m, devState())
      push()
      break
    case 'debugUnplug':
      if (!testHooks) return err(m, 'test hooks are off')
      unplugged = !m.plugged
      if (dev) dev.state = unplugged ? 'disconnected' : 'open'
      if (dev && dev.state === 'disconnected') dev.tone = false
      ok(m, devState())
      push()
      break
    case 'shutdown':
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: {} }), () => process.exit(0))
      break
    default:
      sock.write(frame({ type: 'reply', id: m.id, ok: false, error: 'unknown request' }))
  }
}
