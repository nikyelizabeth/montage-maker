import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeYunet, pickSubject, type YunetTensors } from '../src/shared/live/yunet'
import { MODELS, validateManifest, isPinnableUrl } from '../src/shared/models'

function blank(w: number, h: number): YunetTensors {
  const t: YunetTensors = { cls: [], obj: [], bbox: [] }
  for (const s of [8, 16, 32]) {
    const n = (w / s) * (h / s)
    t.cls.push(new Float32Array(n))
    t.obj.push(new Float32Array(n))
    t.bbox.push(new Float32Array(n * 4))
  }
  return t
}

test('decodeYunet: one synthetic face at stride 16', () => {
  const t = blank(320, 320)
  const cols = 20
  const idx = 5 * cols + 7
  t.cls[1][idx] = 0.9
  t.obj[1][idx] = 0.9
  t.bbox[1].set([0.5, 0.5, Math.log(4), Math.log(5)], idx * 4)
  const faces = decodeYunet(t, 320, 320)
  assert.equal(faces.length, 1)
  const f = faces[0]
  assert.ok(Math.abs(f.w - 64) < 1e-3 && Math.abs(f.h - 80) < 1e-3)
  assert.ok(Math.abs(f.x + f.w / 2 - 7.5 * 16) < 1e-3 && Math.abs(f.y + f.h / 2 - 5.5 * 16) < 1e-3)
  const s = pickSubject(faces, 320, 320)
  assert.ok(s && Math.abs(s.cx - 120 / 320) < 1e-6 && Math.abs(s.cy - 88 / 320) < 1e-6)
})

test('decodeYunet: below threshold, bad size and short tensors give nothing', () => {
  const t = blank(320, 320)
  t.cls[0][0] = 0.3
  t.obj[0][0] = 0.3
  assert.equal(decodeYunet(t, 320, 320).length, 0)
  assert.equal(decodeYunet(t, 300, 320).length, 0)
  assert.equal(decodeYunet({ cls: [], obj: [], bbox: [] }, 320, 320).length, 0)
  assert.equal(pickSubject([], 320, 320), null)
})

test('pickSubject: highest score wins', () => {
  const s = pickSubject([{ x: 0, y: 0, w: 10, h: 10, score: 0.7 }, { x: 100, y: 100, w: 10, h: 10, score: 0.95 }], 200, 200)
  assert.ok(s && Math.abs(s.cx - 0.525) < 1e-9)
})

test('manifest: yunet entry is valid, pinned and pinnable', () => {
  const e = MODELS.find((m) => m.id === 'yunet-2023mar')
  assert.ok(e)
  assert.equal(e.role, 'live-track')
  assert.equal(e.files[0].sha256, '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4')
  assert.equal(e.files[0].size, 232589)
  assert.ok(isPinnableUrl(e.files[0].url, e.role))
  assert.deepEqual(validateManifest(MODELS), [])
})
