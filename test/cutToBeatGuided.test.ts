/**
 * R14-cut-beat-K7-ui2 cp3: guided "cut to the beat" — plan + withGuidedCutToBeat + apply lands scene starts
 * (and in-lane cuts) on a 120 bpm grid within ±1 frame.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { DEFAULT_STYLE, buildMontagePlan, type PlanAsset } from '../src/shared/assistant/montagePlan'
import { withGuidedCutToBeat } from '../src/renderer/src/store/musicVideo/cutToBeatRun'
import { generateArrangement } from '../src/shared/montage/generate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const FPS = 30
const frame = 1 / FPS
const near = (x: number, y: number, tol = frame + 1e-6): void => assert.ok(Math.abs(x - y) <= tol, `${x} ≠ ${y} (±${tol})`)

const clips = (n: number, seconds = 20): PlanAsset[] =>
  Array.from({ length: n }, (_, i) => ({ assetId: `a${i}`, kind: 'video' as const, seconds, quality: 0.8, tags: ['t'] }))

function empty(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS }
  const r = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  return { version: 4, ...r, arrangement: { ...generateArrangement(r as never), scenes: [], duration: 0 } } as Project
}

function ctxFor(assets: PlanAsset[]): OpsContext {
  const m = new Map(assets.map((a) => [a.assetId, a]))
  return {
    allowProtected: false,
    mediaItem: (id) => {
      const a = m.get(id)
      return a
        ? ({
            id: `m-${id}`,
            path: `C:/lib/${id}.mp4`,
            name: id,
            kind: a.kind,
            naturalDuration: a.seconds,
            width: 1920,
            height: 1080,
            filter: 'inherit',
            panels: [],
            assetId: id
          } as unknown as MediaItem)
        : null
    },
    lib: (id) => (m.has(id) ? ({ protected: false } as never) : null),
    folderExists: () => false,
    folderProtected: () => false,
    collection: () => null
  }
}

function applyAll(batches: Batch[], assets: PlanAsset[]): Project {
  const ctx = ctxFor(assets)
  let p = empty()
  for (const b of batches) {
    const plan = planBatch(p, b, 'assistant', ctx, 0)
    assert.ok(plan.ok, `${b.label}: ${JSON.stringify(plan.ok ? '' : plan.outcomes.filter((o) => !o.ok))}`)
    p = produce(p, (d) => applyProjectBatch(d, b, ctx))
  }
  return p
}

// 120 bpm click grid: a beat every 0.5 s for 2 minutes.
const beats120 = Array.from({ length: 240 }, (_x, i) => i * 0.5)

test('guided cut-to-beat: 120 bpm fixture — scene starts and in-lane cuts within ±1 frame', () => {
  const assets = clips(12, 25)
  const planned = buildMontagePlan({
    targetSeconds: 36,
    assets,
    style: { ...DEFAULT_STYLE, pace: 'fast', panels: 1 }
  })
  assert.ok(planned.ok)
  const batches = withGuidedCutToBeat(planned.batches, beats120, 4, FPS)
  assert.ok(batches.some((b) => b.ops.some((o) => o.op === 'trim.cutToBeat')))
  // Aligned scene.add durations already put starts on the grid before Apply.
  const sceneDurs = batches.flatMap((b) => b.ops.filter((o) => o.op === 'scene.add').map((o) => Number(o.args.duration)))
  let t = 0
  for (let i = 0; i < sceneDurs.length - 1; i++) {
    t += sceneDurs[i]
    near(Math.round(t * 2) / 2, t)
  }
  const p = applyAll(batches, assets)
  assert.ok(p.arrangement.scenes.length >= 2)
  for (let i = 1; i < p.arrangement.scenes.length; i++) {
    const start = p.arrangement.scenes[i].start
    near(Math.round(start * 2) / 2, start)
  }
  // In-lane clip cuts (program seconds) also on the grid.
  for (const scene of p.arrangement.scenes) {
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null || panel.clips.length < 2) continue
      let local = 0
      for (let i = 0; i < panel.clips.length - 1; i++) {
        local += panel.clips[i].duration
        const cut = scene.start - panel.offset + local
        near(Math.round(cut * 2) / 2, cut)
      }
    }
  }
})

test('withGuidedCutToBeat is a no-op without beats', () => {
  const assets = clips(4)
  const planned = buildMontagePlan({ targetSeconds: 24, assets, style: { ...DEFAULT_STYLE, pace: 'fast' } })
  assert.ok(planned.ok)
  const same = withGuidedCutToBeat(planned.batches, [], 4, FPS)
  assert.equal(JSON.stringify(same), JSON.stringify(planned.batches))
})
