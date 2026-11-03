import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TARGETS, checkBeforeExport, hasBlocker, phraseAdvice, phraseFindings, targetAdvice } from '../src/shared/assistant/preExport'

const scene = (id: string, start: number, duration: number) => ({ id, start, duration })
const text = (id: string, o: Record<string, unknown> = {}) => ({ id, name: id, kind: 'title', target: 'frame', start: 0, x: 0.1, y: 0.1, w: 0.5, h: 0.2, blocks: [], ...o })
function proj(o: { scenes?: unknown[]; duration?: number; texts?: unknown[]; media?: unknown[]; audio?: unknown[] } = {}) {
  return { media: o.media ?? [], audio: o.audio ?? [], arrangement: { scenes: o.scenes ?? [scene('s1', 0, 10)], duration: o.duration ?? 10, texts: o.texts ?? [] } } as never
}

test('clean project gives no findings', () => {
  assert.deepEqual(checkBeforeExport({ project: proj() }), [])
  assert.match(phraseFindings([]), /No problems/)
})

test('missing media and empty montage are problems', () => {
  const f = checkBeforeExport({ project: proj({ media: [{ id: 'm1', name: 'a.mp4', missing: true }], audio: [{ id: 't1', name: 'x.mp3', missing: true }] }) })
  assert.equal(f.filter((x) => x.kind === 'missing-media').length, 2)
  assert.ok(hasBlocker(f))
  assert.ok(hasBlocker(checkBeforeExport({ project: proj({ scenes: [], duration: 0 }) })))
})

test('pacing flags very short and very long scenes, problems sort first', () => {
  const f = checkBeforeExport({ project: proj({ scenes: [scene('a', 0, 0.5), scene('b', 0.5, 60), scene('c', 60.5, 5)], duration: 65.5, media: [{ id: 'm', name: 'n', missing: true }] }) })
  assert.equal(f[0].severity, 'problem')
  assert.ok(f.some((x) => x.kind === 'pacing' && /shorter/.test(x.message) && x.refs[0] === 'a'))
  assert.ok(f.some((x) => x.kind === 'pacing' && /longer/.test(x.message) && x.refs[0] === 'b'))
})

test('loudness: clipping, quiet, silent, spread; muted and unknown tracks ignored', () => {
  const audio = [
    { id: 't1', name: 'hot', assetId: 'A1' },
    { id: 't2', name: 'quiet', assetId: 'A2' },
    { id: 't3', name: 'mute', mute: true },
    { id: 't4', name: 'nosound' },
    { id: 't5', name: 'unknown' }
  ]
  const loudness = new Map([
    ['A1', { lufs: -8, peak: -0.2 }],
    ['A2', { lufs: -40, peak: -20 }],
    ['t3', { lufs: -8, peak: 0 }],
    ['t4', { lufs: null, peak: null, silent: true }]
  ])
  const f = checkBeforeExport({ project: proj({ audio }), loudness })
  const msg = phraseFindings(f)
  assert.match(msg, /hot peaks above -1 dBFS/)
  assert.match(msg, /quiet is very quiet/)
  assert.match(msg, /very loud/)
  assert.match(msg, /nosound has no audible sound/)
  assert.match(msg, /differ by 32 LU/)
  assert.ok(!/mute/.test(msg) && !/unknown/.test(msg))
})

test('text overlap needs both place and time; hidden and panel texts are skipped', () => {
  const texts = [text('a'), text('b', { x: 0.2, y: 0.15 }), text('c', { start: 20 }), text('d', { hidden: true }), text('e', { target: 'panel' }), text('f', { x: 0.8, y: 0.8 })]
  const f = checkBeforeExport({ project: proj({ texts }) }).filter((x) => x.kind === 'text-overlap')
  assert.equal(f.length, 1)
  assert.deepEqual(f[0].refs.sort(), ['a', 'b'])
  // Same place, different times: no overlap.
  const g = checkBeforeExport({ project: proj({ duration: 10, texts: [text('a', { span: 2 }), text('b', { start: 5, span: 2 })] }) })
  assert.equal(g.filter((x) => x.kind === 'text-overlap').length, 0)
})

test('hostile numbers do not throw', () => {
  const f = checkBeforeExport({ project: proj({ scenes: [scene('a', 0, Number.NaN)], duration: Number.NaN, texts: [text('a', { x: Number.NaN })] }), loudness: { m: { lufs: Number.NaN, peak: null } } })
  assert.ok(Array.isArray(f))
})

test('target advice lists only changed settings and sizes the file', () => {
  const render = { resolution: '1920x1080', fps: 30, quality: 'standard', format: undefined } as never
  const yt = targetAdvice('youtube', render, 60)!
  assert.deepEqual(yt.changes, [])
  assert.ok(yt.bytes! > 0 && yt.bytes === yt.currentBytes)
  const ph = targetAdvice('phone', render, 60)!
  assert.deepEqual(ph.changes.map((c) => c.field), ['resolution', 'quality'])
  assert.ok(ph.bytes! < yt.bytes! * 1.1)
  const tv = targetAdvice('tv', render, 60)!
  assert.equal(tv.patch.format, TARGETS.tv.format)
  assert.ok(tv.bytes! > yt.bytes!)
  assert.match(phraseAdvice(tv), /Estimated file size/)
  assert.equal(targetAdvice('nope' as never, render, 60), null)
  assert.equal(targetAdvice('tv', render, 0)!.bytes, null)
})
