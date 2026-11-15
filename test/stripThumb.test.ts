// Strip thumbnails (shared/music/stripThumb.ts): drawn from the insert's own parameters with the same maths as the editors.
import assert from 'node:assert/strict'
import test from 'node:test'
import { INSERT_PARAMS, newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { THUMB_EQ_DB, THUMB_H, THUMB_TAG_H, THUMB_W, stereoPart, stripThumb, tagCorner } from '../src/shared/music/stripThumb'

const pts = (d: string): [number, number][] => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])])
const withParam = (ins: MusicInsert, key: string, v: number): MusicInsert => {
  const i = INSERT_PARAMS[ins.type].findIndex((p) => p.key === key)
  const params = INSERT_PARAMS[ins.type].map((p, k) => (k < ins.params.length ? ins.params[k] : p.def))
  params[i] = v
  return { ...ins, params }
}

test('flat EQ draws the zero line; a +6 dB bell rises at its frequency only', () => {
  const flat = stripThumb(newInsert('e', 'parametricEq'))!
  assert.equal(flat.kind, 'eq')
  assert.ok(pts(flat.d).every(([, y]) => y === THUMB_H / 2), 'flat = on the 0 dB line')
  const bell = stripThumb(withParam(withParam(newInsert('e', 'parametricEq'), 'b3gain', 6), 'b3freq', 1000))!
  const p = pts(bell.d)
  assert.equal(p.length, 49)
  const xOf1k = (Math.log(1000 / 20) / Math.log(1000)) * THUMB_W
  const near = p.reduce((a, b) => (Math.abs(b[0] - xOf1k) < Math.abs(a[0] - xOf1k) ? b : a))
  assert.ok(Math.abs(near[1] - (THUMB_H / 2 - (6 / THUMB_EQ_DB) * (THUMB_H / 2))) < 0.3, `+6 dB at 1 kHz: y ${near[1]}`)
  assert.ok(Math.abs(p[0][1] - THUMB_H / 2) < 0.2 && Math.abs(p[p.length - 1][1] - THUMB_H / 2) < 0.2, 'ends stay near 0 dB')
  assert.ok(p.every(([x, y]) => x >= 0 && x <= THUMB_W && y >= 0 && y <= THUMB_H), 'inside the box')
})

test('dynamics draw the transfer curve: unity below the threshold, flatter above', () => {
  const c = stripThumb(newInsert('c', 'compressor'))!
  assert.equal(c.kind, 'dynamics')
  const p = pts(c.d)
  const at = (inDb: number): number => p[Math.round(((inDb + 60) / 60) * (p.length - 1))][1]
  const yUnity = (db: number): number => THUMB_H - ((db + 60) / 60) * THUMB_H
  assert.ok(Math.abs(at(-45) - yUnity(-45)) < 0.1, 'below threshold -18: unity')
  assert.ok(at(0) > yUnity(0) + 3, '0 dB in is reduced (ratio 3)')
  assert.ok(stripThumb(newInsert('g', 'gate')) && stripThumb(newInsert('l', 'limiter')))
  assert.equal(stripThumb(newInsert('d', 'delay')), null, 'no curve for a delay')
})

test('mid/side tag only when the stereo mode is not stereo', () => {
  for (const t of ['parametricEq', 'compressor', 'gate'] as const) {
    assert.equal(stereoPart(newInsert('x', t)), null)
    assert.equal(stereoPart(withParam(newInsert('x', t), 'stereoMode', 1)), 'Mid only')
    const s = stripThumb(withParam(newInsert('x', t), 'stereoMode', 2))!
    assert.equal(s.part, 'Side only')
    assert.match(s.label, /side only$/)
  }
  assert.equal(stereoPart(newInsert('l', 'limiter')), null, 'the limiter has no stereo mode')
})

test('the mid/side tag moves top-right only when the curve ends in the bottom-right corner', () => {
  assert.equal(tagCorner([[0, 20], [THUMB_W, 0]]), 'bottom-right', 'curve ending top-right')
  assert.equal(tagCorner([[0, 10], [THUMB_W, 10]]), 'bottom-right', 'flat line through the middle: tie keeps bottom-right')
  assert.equal(tagCorner([[0, 10], [THUMB_W - 4, 18], [THUMB_W, THUMB_H]]), 'top-right', 'low-pass end')
  for (const t of ['compressor', 'gate'] as const) assert.equal(stripThumb(withParam(newInsert('x', t), 'stereoMode', 2))!.tagCorner, 'bottom-right', t)
  assert.equal(stripThumb(withParam(newInsert('e', 'parametricEq'), 'stereoMode', 2))!.tagCorner, 'bottom-right', 'flat EQ')
  // a strong high-frequency cut (high shelf at -24 dB from 4 kHz) pulls the end of the EQ curve into the bottom-right corner
  const cut = withParam(withParam(withParam(newInsert('e', 'parametricEq'), 'stereoMode', 2), 'b6gain', -24), 'b6freq', 4000)
  const p = pts(stripThumb(cut)!.d)
  assert.ok(p[p.length - 1][1] > THUMB_H - THUMB_TAG_H, `end low: y ${p[p.length - 1][1]}`)
  assert.equal(stripThumb(cut)!.tagCorner, 'top-right')
})
