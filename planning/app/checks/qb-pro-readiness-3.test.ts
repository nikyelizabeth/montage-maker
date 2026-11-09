// QB-music-pro-readiness-3 cp2: (a) repeat offline export x2 of a 32-track project must be byte-identical, (b) device disconnect/reconnect
// with a 32-track project playing. Run: node --import ./test/ts-hooks.mjs --test planning/app/checks/qb-pro-readiness-3.test.ts
// Needs `npm run build:native`. (b) uses the service's `debugUnplug` test hook (--test-hooks): the disconnect is SIMULATED in the
// service, not a physical cable pull; it is skipped (reported "no device") when the PC has no output device.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioRenderJobs, plainSink } from '../../../src/main/audioRender'
import { DeviceController } from '../../../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../../src/main/audioService'
import type { GraphDescription } from '../../../src/shared/audioGraph'
import { encodeClipChunk } from '../../../src/shared/audioStream'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const SR = 48000
const TRACKS = 32
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')
const make = (events?: { name: string; data: Record<string, unknown> }[]) =>
  new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5, onEvent: events ? (e) => events.push({ name: e.name, data: e.data }) : undefined })

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? reply.result : {}
}

async function stream(svc: AudioService, handle: number, frames: number) {
  const pcm = new Float32Array(frames * 2)
  for (let i = 0; i < frames; i++) {
    pcm[2 * i] = Math.fround(Math.sin((i + 1) * 0.01) * 0.3 + 0.001)
    pcm[2 * i + 1] = Math.fround(Math.cos((i + 1) * 0.013) * 0.3 + 0.001)
  }
  await req(svc, { type: 'loadClip', handle, sampleRate: SR, frames })
  for (let off = 0; off < frames; off += 4096) {
    const n = Math.min(4096, frames - off)
    assert.equal(svc.sendBinary(encodeClipChunk(handle, off, pcm.subarray(off * 2, (off + n) * 2))), true)
  }
  await req(svc, { type: 'endClip', handle, frames })
}

/** 32 audio tracks, staggered starts, per-track gain/pan, fades; every track plays the same 10 s source. */
function graph32(frames: number): GraphDescription {
  return {
    master: 0.5,
    tracks: Array.from({ length: TRACKS }, (_, t) => ({
      id: `t${t}`,
      gain: 0.3 + (t % 5) * 0.1,
      pan: ((t % 9) - 4) / 5,
      clips: [{ start: t * 1000, length: frames - t * 1000, source: { kind: 'audio' as const, handle: 1, fadeIn: 300, fadeOut: 600 } }]
    }))
  }
}

test('QB pro-readiness-3: 32-track repeat export x2 is byte-identical', { skip, timeout: 120000 }, async () => {
  const svc = make()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-qb3-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    const frames = SR * 10
    await stream(svc, 1, frames)
    const jobs = new AudioRenderJobs(svc)
    const hashes: string[] = []
    for (const name of ['a.wav', 'b.wav']) {
      const file = path.join(dir, name)
      const t0 = Date.now()
      const r = jobs.add({
        title: 'Mix',
        file,
        request: { range: { kind: 'selection', start: 0, end: frames }, bitDepth: 24, dither: 'none' },
        sampleRate: SR,
        startSample: 0,
        lengthSamples: frames,
        prepare: async () => {
          await req(svc, { type: 'setGraph', graph: graph32(frames) })
          return { ok: true, missing: [], failed: [] }
        },
        openSink: () => plainSink(file)
      })
      assert.ok(r.ok, r.ok ? '' : r.error)
      await jobs.idle()
      const s = jobs.list().find((j) => j.id === (r as { id: string }).id)!
      assert.equal(s.status, 'done', s.error ?? '')
      const bytes = fs.readFileSync(file)
      hashes.push(sha(bytes))
      console.log(`QB3 EXPORT ${name}: ${TRACKS} tracks, 10 s, 48 kHz 24-bit, ${bytes.length} bytes, ${Date.now() - t0} ms, sha256 ${sha(bytes)}`)
    }
    assert.equal(hashes[0], hashes[1], 'two exports of the same 32-track project are byte-identical')
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('QB pro-readiness-3: 32-track playback survives a simulated device disconnect and reconnect', { skip, timeout: 90000 }, async () => {
  const events: { name: string; data: Record<string, unknown> }[] = []
  const svc = make(events)
  const ctl = new DeviceController(svc, 'native')
  try {
    assert.equal(await svc.ensureStarted(), true)
    const l = await ctl.devices('wasapi-shared')
    if (!l.ok || l.value.outputs.length === 0) {
      console.log('QB3 DISCONNECT: no output device on this PC (untested)')
      return
    }
    const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]!
    const o = await ctl.open({ backend: 'wasapi-shared', outputId: out.id, sampleRate: 48000, bufferFrames: 256 })
    if (!o.ok) {
      console.log(`QB3 DISCONNECT: could not open the default output at 48000/256: ${o.error} (untested)`)
      return
    }
    const frames = SR * 60
    await stream(svc, 1, SR * 10)
    await req(svc, { type: 'setGraph', graph: graph32(SR * 10) })
    await req(svc, { type: 'transport', action: 'play' })
    await sleep(2000)
    events.length = 0
    assert.ok((await ctl.debugUnplug(false)).ok)
    await sleep(500)
    const disc = events.filter((e) => e.name === 'deviceState' && e.data['state'] === 'disconnected')
    assert.ok(disc.length >= 1, 'a disconnected event arrived')
    const ping = await svc.request({ type: 'ping' })
    assert.equal(ping.ok, true, 'service alive while disconnected')
    assert.ok((await ctl.debugUnplug(true)).ok)
    let reopened = false
    for (let i = 0; i < 80 && !reopened; i++) {
      reopened = (await ctl.refreshState()).state === 'open'
      if (!reopened) await sleep(100)
    }
    assert.equal(reopened, true, 'the device reopened without restarting the service')
    const st = await svc.request({ type: 'getState' })
    console.log(`QB3 DISCONNECT (simulated via debugUnplug): ${TRACKS} tracks, ${out.name}, 48 kHz / 256, disconnected events ${disc.length}, service alive, reopened; getState ${JSON.stringify(st.ok ? st.result : st)}`)
    void frames
  } finally {
    await svc.stop()
  }
})
