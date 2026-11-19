// FIX-REVIEW-1.6.16 L3: an exchange stem job renders into memory: Jobs shows no output path and Retry is refused.
import test from 'node:test'
import assert from 'node:assert/strict'
import { AudioRenderJobs, type RenderSink } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'

function svc(fail: boolean): AudioService {
  let total = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: Record<string, unknown>) => {
      if (r['type'] === 'renderOffline') {
        if (fail) return { ok: false, error: 'boom' }
        total = r['lengthSamples'] as number
        return { ok: true, result: { channels: 2, bitDepth: 16, totalFrames: total } }
      }
      if (r['type'] === 'renderPull') return { ok: true, result: { frames: total, data: Buffer.alloc(total * 4).toString('base64'), done: true, peak: 0.5, floatHash: 'h' } }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const memory = async (): Promise<RenderSink> => ({ write: async () => {}, commit: async () => {}, abort: async () => {} })
const base = { title: 'Exchange stem 01 Bass', file: 'C:/pkg/stems/Bass.wav', sampleRate: 48000, startSample: 0, lengthSamples: 100, request: { range: { kind: 'all' as const, tailSeconds: 0 }, bitDepth: 16 as const, dither: 'none' as const }, prepare: async () => ({ ok: true, missing: [], failed: [] }), openSink: memory }

test('L3: a memory-only job lists no output when done and cannot be retried when it failed', async () => {
  const ok = new AudioRenderJobs(svc(false))
  assert.ok(ok.add({ ...base, memoryOnly: true }).ok)
  await ok.idle()
  assert.equal(ok.list().at(-1)?.status, 'done')
  assert.deepEqual(ok.list().at(-1)?.outputs, [])

  const bad = new AudioRenderJobs(svc(true))
  const added = bad.add({ ...base, memoryOnly: true })
  assert.ok(added.ok)
  if (!added.ok) return
  await bad.idle()
  assert.equal(bad.list().at(-1)?.status, 'failed')
  assert.equal(bad.retry(added.id), false)
  assert.equal(bad.list().at(-1)?.status, 'failed')
})
