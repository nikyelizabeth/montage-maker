import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createYunetTracker, toYunetInput, YUNET_INPUT_SIZE, type YunetSession } from '../src/shared/live/yunetTracker'

function fakeSession(withFace: boolean, drop?: string): { s: YunetSession; feeds: Record<string, unknown>[] } {
  const feeds: Record<string, unknown>[] = []
  const s: YunetSession = {
    inputNames: ['input'],
    outputNames: [],
    async run(f) {
      feeds.push(f)
      const out: Record<string, { data: ArrayLike<number> }> = {}
      for (const stride of [8, 16, 32]) {
        const n = (YUNET_INPUT_SIZE / stride) ** 2
        const cls = new Float32Array(n)
        const obj = new Float32Array(n)
        const bbox = new Float32Array(n * 4)
        if (withFace && stride === 16) {
          const idx = 5 * (YUNET_INPUT_SIZE / 16) + 7
          cls[idx] = 0.9
          obj[idx] = 0.9
          bbox.set([0.5, 0.5, Math.log(4), Math.log(5)], idx * 4)
        }
        out[`cls_${stride}`] = { data: cls }
        out[`obj_${stride}`] = { data: obj }
        out[`bbox_${stride}`] = { data: bbox }
      }
      if (drop) delete out[drop]
      return out
    }
  }
  return { s, feeds }
}

const frame = (w: number, h: number): Uint8Array => new Uint8Array(w * h * 4)

test('toYunetInput: BGR planar, size and bad input', () => {
  const rgba = new Uint8Array([10, 20, 30, 255])
  const t = toYunetInput(rgba, 1, 1, 32)
  assert.equal(t.length, 3 * 32 * 32)
  assert.equal(t[0], 30)
  assert.equal(t[32 * 32], 20)
  assert.equal(t[2 * 32 * 32], 10)
  assert.equal(toYunetInput(new Uint8Array(3), 4, 4, 32).every((v) => v === 0), true)
})

test('tracker: face tensors become a subject; input shape is NCHW', async () => {
  const { s, feeds } = fakeSession(true)
  const dims: unknown[] = []
  const tr = createYunetTracker(s, (_d, d) => (dims.push(d), 'T'))
  const sub = await tr.track(frame(64, 48), 64, 48)
  // 64x48 letterboxed into 640: scale 10, 80 px bars top/bottom; model-space (120, 88) -> frame (0.1875, 8/480)
  assert.ok(sub && Math.abs(sub.cx - 120 / 640) < 1e-6 && Math.abs(sub.cy - 8 / 480) < 1e-6)
  assert.deepEqual(dims[0], [1, 3, 640, 640]) // the pinned model's fixed input (320 was rejected by ORT)
  assert.equal(feeds[0]!.input, 'T')
})

test('tracker: no face, missing outputs and no input name give null', async () => {
  assert.equal(await createYunetTracker(fakeSession(false).s, () => 0).track(frame(8, 8), 8, 8), null)
  assert.equal(await createYunetTracker(fakeSession(true, 'obj_16').s, () => 0).track(frame(8, 8), 8, 8), null)
  const noName: YunetSession = { inputNames: [], outputNames: [], run: async () => ({}) }
  assert.equal(await createYunetTracker(noName, () => 0).track(frame(8, 8), 8, 8), null)
})
