// MU-7b cp3: main-side tuner tap. A fake service plays the `tunerRead` reply for a generated tone; the reading must be within 3 cents.
import assert from 'node:assert/strict'
import test from 'node:test'
import { TunerTap, decodeTunerBlock } from '../src/main/audioTuner'
import { validateRequest } from '../src/shared/audioProtocol'

const SR = 48000
function tone(hz: number, frames: number, amp = 0.5): Buffer {
  const b = Buffer.alloc(frames * 4)
  for (let i = 0; i < frames; i++) b.writeFloatLE(amp * Math.sin((2 * Math.PI * hz * i) / SR), i * 4)
  return b
}
function fake(hz: number, amp = 0.5) {
  const sent: string[] = []
  let on = false
  return {
    sent,
    request: async (r: { type: string; on?: boolean; frames?: number }) => {
      sent.push(r.type + (r.on === undefined ? '' : `:${r.on}`))
      if (r.type === 'tunerTap') { on = !!r.on; return { ok: true as const, id: 1, result: {} } }
      const frames = on ? Math.min(r.frames ?? 0, 4096) : 0
      return { ok: true as const, id: 1, result: { on, sampleRate: SR, frames, position: frames, data: tone(hz, frames, amp).toString('base64') } }
    }
  }
}

test('tuner tap reads A4 within 3 cents and sends nothing while off', async () => {
  const svc = fake(440)
  const tap = new TunerTap(svc as never)
  assert.equal(await tap.read(), null)
  assert.deepEqual(svc.sent, [])
  assert.equal(await tap.start(), true)
  const r = await tap.read()
  assert.ok(r && r.pitch)
  assert.equal(r!.pitch!.name, 'A4')
  assert.ok(Math.abs(r!.pitch!.cents) <= 3, `cents ${r!.pitch!.cents}`)
  assert.ok(r!.level > 0.4 && r!.level <= 0.5001)
  await tap.stop()
  assert.equal(svc.sent.at(-1), 'tunerTap:false')
  assert.equal(await tap.read(), null)
})

test('tuner tap: a sharp E2 reads about +20 cents, silence reads null', async () => {
  const hz = 82.4069 * 2 ** (20 / 1200)
  const tap = new TunerTap(fake(hz) as never)
  await tap.start()
  const r = await tap.read()
  assert.equal(r!.pitch!.name, 'E2')
  assert.ok(Math.abs(r!.pitch!.cents - 20) <= 3, `cents ${r!.pitch!.cents}`)
  const quiet = new TunerTap(fake(440, 0) as never)
  await quiet.start()
  assert.equal((await quiet.read())!.pitch, null)
})

test('decodeTunerBlock refuses mismatching or oversized data; protocol validates tuner requests', () => {
  assert.equal(decodeTunerBlock('AAAA', 5).length, 0)
  assert.equal(decodeTunerBlock(42, 1).length, 0)
  assert.equal(decodeTunerBlock('', 100000).length, 0)
  assert.equal(validateRequest({ type: 'tunerTap', id: 1, on: true }).ok, true)
  assert.equal(validateRequest({ type: 'tunerTap', id: 1, on: 1 }).ok, false)
  assert.equal(validateRequest({ type: 'tunerRead', id: 1, frames: 4096 }).ok, true)
  assert.equal(validateRequest({ type: 'tunerRead', id: 1, frames: 4097 }).ok, false)
  assert.equal(validateRequest({ type: 'tunerRead', id: 1, frames: 10, extra: 1 }).ok, false)
})
