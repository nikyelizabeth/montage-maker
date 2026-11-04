import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enablePatches, produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { framingsOf } from '../src/shared/montage/kenBurns'
import { KB_MODES, kenBurnsRects } from '../src/shared/montage/kenBurns'
import { sampleProp } from '../src/shared/montage/keyframes'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const item = (i: number, kind: 'image' | 'video'): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind, naturalDuration: kind === 'video' ? 5 : null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0, 'image'), item(1, 'image'), item(2, 'video'), item(3, 'image')], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 'kb', ops: [{ id: 'o0', op, args }] })
const run = (p: Project, b: Batch): Project => {
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}
const clips = (p: Project) => p.arrangement.scenes.flatMap((s) => s.panels.flatMap((x) => x.clips))
const kindOf = (p: Project, sourceId: string | null) => p.media.find((m) => m.id === sourceId)?.kind

test('rects stay inside the picture, keep the aspect and are stable per seed and clip', () => {
  for (const mode of KB_MODES)
    for (let i = 0; i < 60; i++)
      for (const amount of [0, 0.1, 0.3]) {
        const { from, to } = kenBurnsRects(mode, amount, i, `c${i}`)
        for (const r of [from, to]) {
          assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9, JSON.stringify(r))
          assert.ok(Math.abs(r.w - r.h) < 1e-9)
        }
      }
  assert.deepEqual(kenBurnsRects('auto', 0.2, 5, 'a'), kenBurnsRects('auto', 0.2, 5, 'a'))
  const modes = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(kenBurnsRects('auto', 0.2, 1, `c${i}`))))
  assert.ok(modes.size > 20)
  const zoomIn = kenBurnsRects('in', 0.3, 1, 'a')
  assert.equal(zoomIn.from.w, 1)
  assert.ok(Math.abs(zoomIn.to.w - 0.7) < 1e-9)
})

test('apply: photos only, eased in-out crop keys from 0 to the clip length; videos need the flag', () => {
  const p0 = project()
  const p1 = run(p0, batch('kenburns.apply', { scope: 'project', mode: 'in', amount: 0.2 }))
  for (const c of clips(p1)) {
    if (kindOf(p1, c.sourceId) !== 'image') assert.equal(c.kf, undefined)
    else {
      assert.equal(c.kf!.cropW!.length, 2)
      assert.equal(c.kf!.cropW![0].e.k, 'inOut')
      assert.equal(c.kf!.cropW![1].t, c.duration)
      assert.equal(sampleProp(c.kf, 'cropW', 0, 1), 1)
      assert.ok(Math.abs(sampleProp(c.kf, 'cropW', c.duration, 1) - 0.8) < 1e-9)
    }
  }
  for (const c of clips(p0)) assert.equal(c.kf, undefined)
  const withVideo = run(p0, batch('kenburns.apply', { scope: 'project', mode: 'auto', video: true }))
  assert.ok(clips(withVideo).every((c) => !c.sourceId || c.kf?.cropX))
  const p2 = run(p1, batch('kenburns.clear', { scope: 'project' }))
  assert.ok(clips(p2).every((c) => c.kf === undefined))
})

test('set by hand, scope clip, and other keys survive; bad scopes are refused', () => {
  const p0 = project()
  const photo = clips(p0).find((c) => kindOf(p0, c.sourceId) === 'image')!
  const s = p0.arrangement.scenes.find((x) => x.panels.some((pn) => pn.clips.includes(photo as never)))!
  const pn = s.panels.find((x) => x.clips.some((c) => c.id === photo.id))!
  const where = { scene: s.id, panel: pn.id, id: photo.id }
  const p1 = run(p0, batch('kenburns.set', { ...where, x0: 0, y0: 0, w0: 1, h0: 1, x1: 0.5, y1: 0.4, w1: 0.8, h1: 0.8, easing: 'linear' }))
  const f = framingsOf(clips(p1).find((c) => c.id === photo.id)!.kf)!
  assert.ok(Math.abs(f.to.x - 0.2) < 1e-9 && Math.abs(f.to.y - 0.2) < 1e-9) // pushed back inside the picture
  const p2 = run(p1, batch('kenburns.apply', { scope: 'clip', ...where, mode: 'pan' }))
  assert.equal(clips(p2).filter((c) => c.kf).length, 1)
  const bad = planBatch(p0, batch('kenburns.apply', { scope: 'panel', scene: s.id, mode: 'in' }), 'user', ctx)
  assert.equal(bad.ok, false)
})
