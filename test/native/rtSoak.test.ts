// Soak numbers for DAW-B3 (not part of `npm test`; run with
// `node --import ./test/ts-hooks.mjs --test --test-timeout=600000 test/native/rtSoak.test.ts`).
// 1. Paced headless run of the real-time core at 4 buffer sizes (SOAK_SECONDS, default 60 each): deadline misses (xruns), CPU.
// 2. A few seconds on the real default output device through the service: xruns and CPU from the engineStats event.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { DeviceController } from '../../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', 'mm-rt-test.exe')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = fs.existsSync(exe) && opts ? false : 'native binaries not built'
const seconds = Number(process.env['SOAK_SECONDS'] ?? '60')

test('soak: paced headless run at 64/256/512/1024', { skip, timeout: 600000 }, async () => {
  const out: string = await new Promise((resolve, reject) => {
    const c = spawn(exe, ['soak', String(seconds)], { stdio: ['ignore', 'pipe', 'pipe'] })
    let s = ''
    c.stdout.on('data', (d) => (s += String(d)))
    c.stderr.on('data', (d) => (s += String(d)))
    c.on('error', reject)
    c.on('exit', () => resolve(s))
  })
  console.log(out)
  assert.equal((out.match(/^SOAK/gm) ?? []).length, 4)
})

test('soak: real default device through the service (5 s, 16 quiet sines)', { skip, timeout: 60000 }, async () => {
  const stats: Record<string, unknown>[] = []
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, eventCoalesceMs: 5, onEvent: (e) => e.name === 'engineStats' && stats.push(e.data) })
  const ctl = new DeviceController(svc, 'native')
  try {
    const l = await ctl.devices('wasapi-shared')
    if (!l.ok || l.value.outputs.length === 0) return console.log('REAL DEVICE SOAK: no output device')
    const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]!
    const o = await ctl.open({ backend: 'wasapi-shared', outputId: out.id, sampleRate: 48000, bufferFrames: 512 })
    if (!o.ok) return console.log(`REAL DEVICE SOAK: could not open: ${o.error}`)
    const g: GraphDescription = {
      master: 0.5,
      tracks: Array.from({ length: 16 }, (_, i) => ({
        id: `t${i}`,
        gain: 0.5,
        pan: (i - 8) / 8,
        clips: [{ start: 0, length: 48000 * 600, source: { kind: 'sine' as const, freq: 110 * (i + 1), amp: 0.01 } }]
      }))
    }
    assert.ok((await svc.request({ type: 'setGraph', graph: g })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    await new Promise((r) => setTimeout(r, 5000))
    assert.ok((await svc.request({ type: 'transport', action: 'stop' })).ok)
    const last = stats.at(-1)!
    assert.ok(stats.length > 5, `engineStats events arrived (${stats.length})`)
    const peak = Math.max(...stats.map((s) => Number(s['cpuPeak'])))
    console.log(`REAL DEVICE SOAK (${o.value.bufferFrames} frames): xruns ${last['xruns']}, callback overruns ${last['callbackOverruns']}, late ${last['lateCommands']}, cpu load last ${last['cpuLoad']}, cpu peak ${peak}, blocks ${last['blocks']}`)
    assert.ok(Number(last['position']) > 48000, 'the playhead moved on the real device clock')
  } finally {
    await svc.stop()
  }
})
