// NODE STUB -- NOT THE AUDIO ENGINE. It only speaks the control protocol so the supervisor (src/main/audioService.ts) can be
// tested. It makes no sound, opens no device and is never counted as the DAW engine (ADR §6). The native service
// (native/audio-service/) is not built yet: it waits for CMake + MSVC and for permission to run them unattended.
// Behaviour is chosen by MM_STUB_MODE: normal | badversion | silent | hangafterhello | dieafterhello | garbage | events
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

function handle(m) {
  if (mode === 'silent') return
  if (mode === 'hangafterhello' && hello) return
  switch (m.type) {
    case 'hello':
      hello = true
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: { version: mode === 'badversion' ? 999 : 1, engine: 'node-stub' } }))
      if (mode === 'dieafterhello') setTimeout(() => process.exit(1), 50)
      if (mode === 'garbage') sock.write(Buffer.from([0xff, 0xff, 0xff, 0x7f, 0, 1, 2]))
      if (mode === 'events') for (let k = 0; k < 50; k++) sock.write(frame({ type: 'event', name: 'meters', data: { level: k } }))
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
    case 'shutdown':
      sock.write(frame({ type: 'reply', id: m.id, ok: true, result: {} }), () => process.exit(0))
      break
    default:
      sock.write(frame({ type: 'reply', id: m.id, ok: false, error: 'unknown request' }))
  }
}
