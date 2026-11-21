import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createYunetProvider, isYunetInstalled } from '../src/main/index/yunetProvider'
import { YUNET_INPUT_SIZE } from '../src/shared/live/yunetTracker'
import type { ModelEntry } from '../src/shared/models'
import type { OrtModule } from '../src/main/index/ortRuntime'

const BYTES = Buffer.from('fake-yunet-model')
const entry = {
  id: 'yunet-test',
  role: 'live-track',
  files: [{ name: 'm.onnx', url: 'https://example.invalid/m.onnx', size: BYTES.length, sha256: createHash('sha256').update(BYTES).digest('hex') }]
} as unknown as ModelEntry

const fakeOrt = (): OrtModule =>
  ({
    env: { wasm: {} },
    InferenceSession: {
      async create() {
        return {
          inputNames: ['input'],
          outputNames: [],
          async run() {
            const out: Record<string, { data: ArrayLike<number> }> = {}
            for (const s of [8, 16, 32]) {
              const n = (YUNET_INPUT_SIZE / s) ** 2
              const cls = new Float32Array(n)
              const obj = new Float32Array(n)
              const bbox = new Float32Array(n * 4)
              if (s === 16) {
                cls[5 * 20 + 7] = 0.9
                obj[5 * 20 + 7] = 0.9
                bbox.set([0.5, 0.5, Math.log(4), Math.log(5)], (5 * 20 + 7) * 4)
              }
              out[`cls_${s}`] = { data: cls }
              out[`obj_${s}`] = { data: obj }
              out[`bbox_${s}`] = { data: bbox }
            }
            return out
          }
        }
      }
    }
  }) as unknown as OrtModule

async function withRoot(write: boolean | 'bad', fn: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-yunet-'))
  try {
    if (write) {
      await mkdir(path.join(root, entry.id), { recursive: true })
      await writeFile(path.join(root, entry.id, 'm.onnx'), write === 'bad' ? Buffer.from('tampered-model!!') : BYTES)
    }
    await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('installed + verified model yields a tracker that returns a subject box', async () => {
  await withRoot(true, async (root) => {
    assert.equal(await isYunetInstalled({ root, entry }), true)
    const t = await createYunetProvider({ root, entry, loadRuntime: async () => fakeOrt(), makeTensor: () => (d) => d })
    assert.ok(t)
    const box = await t!.track(new Uint8ClampedArray(64 * 64 * 4), 64, 64)
    assert.ok(box)
  })
})

test('missing model returns null', async () => {
  await withRoot(false, async (root) => {
    assert.equal(await createYunetProvider({ root, entry, loadRuntime: async () => fakeOrt() }), null)
  })
})

test('altered (unverified) model returns null and never loads the runtime', async () => {
  await withRoot('bad', async (root) => {
    let loaded = false
    const t = await createYunetProvider({ root, entry, loadRuntime: async () => ((loaded = true), fakeOrt()) })
    assert.equal(t, null)
    assert.equal(loaded, false)
  })
})

test('runtime failure returns null', async () => {
  await withRoot(true, async (root) => {
    const t = await createYunetProvider({ root, entry, loadRuntime: async () => { throw new Error('no runtime') } })
    assert.equal(t, null)
  })
})
