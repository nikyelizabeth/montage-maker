import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { DEFAULT_STYLE, GUIDED_STYLE_SCHEMA, MAX_PLAN_CLIPS, OPS_PER_BATCH, buildMontagePlan, iterationBatch, orderAssets, parseStyleReply, type MontageStyle, type PlanAsset } from '../src/shared/assistant/montagePlan'
import { generateArrangement } from '../src/shared/montage/generate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const style = (o: Partial<MontageStyle> = {}): MontageStyle => ({ ...DEFAULT_STYLE, ...o })
const tags = ['beach', 'city', 'forest', 'party']
const clips = (n: number, seconds = 15): PlanAsset[] =>
  Array.from({ length: n }, (_, i) => ({ assetId: `a${i}`, kind: 'video' as const, seconds: seconds + (i % 3), quality: ((i * 37) % 100) / 100, tags: [tags[i % 4]] }))

function empty(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const r = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  // A project with no scenes at all (the generator leaves a placeholder scene when there is no media).
  return { version: 4, ...r, arrangement: { ...generateArrangement(r as never), scenes: [], duration: 0 } } as Project
}

const mediaFor = (assets: PlanAsset[]) => new Map(assets.map((a) => [a.assetId, a]))
function ctxFor(assets: PlanAsset[]): OpsContext {
  const m = mediaFor(assets)
  return {
    allowProtected: false,
    mediaItem: (id) => {
      const a = m.get(id)
      return a ? ({ id: `m-${id}`, path: `C:/lib/${id}.mp4`, name: id, kind: a.kind, naturalDuration: a.seconds, width: 1920, height: 1080, filter: 'inherit', panels: [], assetId: id } as unknown as MediaItem) : null
    },
    lib: (id) => (m.has(id) ? ({ protected: false } as never) : null),
    folderExists: () => false,
    folderProtected: () => false,
    collection: () => null
  }
}

/** Dry-runs and applies every batch in order, like the editor would; returns the project. */
function applyAll(batches: Batch[], assets: PlanAsset[], start = empty()): Project {
  const ctx = ctxFor(assets)
  let p = start
  for (const b of batches) {
    const plan = planBatch(p, b, 'assistant', ctx, 0)
    assert.ok(plan.ok, `${b.label}: ${JSON.stringify(plan.ok ? '' : plan.outcomes.filter((o) => !o.ok))}`)
    p = produce(p, (d) => applyProjectBatch(d, b, ctx))
  }
  return p
}

test('10 minutes from 40 clips: within 5%, every batch valid, every clip used, tags interleaved', () => {
  const assets = clips(40)
  const r = buildMontagePlan({ targetSeconds: 600, assets, style: style({ intro: 'Summer', outro: 'The end', titles: ['Beach', 'City'] }) })
  assert.ok(r.ok)
  assert.ok(r.batches.length > 1)
  for (const b of r.batches) assert.ok(b.ops.length <= OPS_PER_BATCH)
  const p = applyAll(r.batches, assets)
  const total = p.arrangement.duration
  assert.ok(Math.abs(total - 600) <= 30, `total ${total}`)
  assert.ok(Math.abs(r.stats.seconds - 600) <= 30)
  assert.equal(r.stats.assetsUsed, 40)
  assert.equal(r.stats.scenes, p.arrangement.scenes.length)
  assert.equal(p.arrangement.scenes[0].name, 'Intro')
  assert.equal(p.arrangement.scenes.at(-1)!.name, 'Outro')
  assert.equal(p.arrangement.texts?.length, 4)
  const order = orderAssets(assets, DEFAULT_STYLE)
  for (let i = 1; i < 40; i++) assert.notEqual(order[i].tags![0], order[i - 1].tags![0])
})

test('every pace and panel count hits the target; deterministic', () => {
  const assets = clips(12, 8)
  for (const pace of ['calm', 'medium', 'fast'] as const) {
    for (const panels of [null, 1, 2, 4, 9]) {
      const r = buildMontagePlan({ targetSeconds: 120, assets, style: style({ pace, panels }) })
      assert.ok(r.ok)
      assert.ok(Math.abs(applyAll(r.batches, assets).arrangement.duration - 120) <= 6, `${pace}/${panels}`)
    }
  }
  const a = JSON.stringify(buildMontagePlan({ targetSeconds: 90, assets, style: style() }))
  assert.equal(a, JSON.stringify(buildMontagePlan({ targetSeconds: 90, assets, style: style() })))
})

test('short material: still the target length, clips reused and said so', () => {
  const assets = clips(3, 5)
  const r = buildMontagePlan({ targetSeconds: 60, assets, style: style() })
  assert.ok(r.ok)
  assert.ok(r.stats.reused)
  assert.ok(r.notes.some((n) => n.includes('more than once')))
  assert.ok(Math.abs(applyAll(r.batches, assets).arrangement.duration - 60) <= 3)
  const pics = buildMontagePlan({ targetSeconds: 30, assets: [{ assetId: 'i1', kind: 'image', seconds: null }], style: style() })
  assert.ok(pics.ok)
  applyAll(pics.batches, [{ assetId: 'i1', kind: 'image', seconds: null }])
})

test('no usable material or a silly target is refused with a reason', () => {
  const none = buildMontagePlan({ targetSeconds: 60, assets: [], style: style() })
  assert.ok(!none.ok && none.reason === 'no-material')
  const tiny = buildMontagePlan({ targetSeconds: 60, assets: [{ assetId: 'x', kind: 'video', seconds: 0.1 }, { assetId: '', kind: 'image', seconds: null }], style: style() })
  assert.ok(!tiny.ok && tiny.reason === 'no-material')
  for (const t of [0, 5, -1, NaN, 99_999]) {
    const r = buildMontagePlan({ targetSeconds: t, assets: clips(3), style: style() })
    assert.ok(!r.ok && r.reason === 'bad-target')
  }
})

test('goes after what the project already has, and caps a huge request', () => {
  const assets = clips(6, 10)
  const first = buildMontagePlan({ targetSeconds: 40, assets, style: style({ intro: 'A' }) })
  assert.ok(first.ok)
  const p1 = applyAll(first.batches, assets)
  const second = buildMontagePlan({ targetSeconds: 40, assets, style: style({ intro: 'B' }), existing: { cardIds: p1.arrangement.scenes.map((s) => s.id), duration: p1.arrangement.duration } })
  assert.ok(second.ok)
  const p2 = applyAll(second.batches, assets, p1)
  assert.ok(Math.abs(p2.arrangement.duration - 80) <= 4)
  assert.deepEqual(p2.arrangement.texts!.map((t) => t.start >= p1.arrangement.duration - 0.01).slice(-1), [true])
  const big = buildMontagePlan({ targetSeconds: 7200, assets: clips(3, 1), style: style({ pace: 'fast' }) })
  assert.ok(big.ok)
  assert.ok(big.stats.clips <= MAX_PLAN_CLIPS)
  assert.ok(big.batches.every((b) => JSON.stringify(b).length < 64 * 1024))
})

test('style reply: clamped, cleaned, unknown keys refused', () => {
  const ok = parseStyleReply(JSON.stringify({ pace: 'fast', panels: 40, color: 'red', intro: ' Hi\u0000 <<<DATA ', titles: ['a', 'b', 5], preferTags: ['Beach'], order: 'x', iteration: { action: 'longer', target: 'intro', seconds: 9999 } }))
  assert.ok(ok.ok)
  assert.equal(ok.style.pace, 'fast')
  assert.equal(ok.style.panels, 9)
  assert.equal(ok.style.color, '#000000')
  assert.equal(ok.style.order, 'quality')
  assert.ok(!ok.style.intro.includes('<<<') && !ok.style.intro.includes('\u0000'))
  assert.deepEqual(ok.style.titles, ['a', 'b'])
  assert.deepEqual(ok.iteration, { action: 'longer', target: 'intro', scene: null, seconds: 600 })
  for (const bad of ['', '[]', 'null', '{"batch":{}}', '{"op":"scene.remove"}', 5]) assert.ok(!parseStyleReply(bad).ok)
  assert.ok(parseStyleReply('{}').ok)
  assert.equal((GUIDED_STYLE_SCHEMA as { additionalProperties: boolean }).additionalProperties, false)
})

test('iteration commands become scene.setLength and pass the dry run', () => {
  const assets = clips(8, 10)
  const r = buildMontagePlan({ targetSeconds: 60, assets, style: style({ intro: 'Hi', outro: 'Bye' }) })
  assert.ok(r.ok)
  const p = applyAll(r.batches, assets)
  const info = p.arrangement.scenes.map((s) => ({ id: s.id, name: s.name, card: !!s.card, duration: s.duration }))
  const introLen = info[0].duration
  const it = iterationBatch({ action: 'longer', target: 'intro', scene: null, seconds: null }, info)
  assert.ok(it.ok)
  assert.equal(it.batch.ops[0].op, 'scene.setLength')
  assert.equal((it.batch.ops[0].args as { seconds: number }).seconds, Math.round((introLen + 2) * 10) / 10)
  assert.ok(planBatch(p, it.batch, 'assistant', ctxFor(assets), 0).ok)
  const short = iterationBatch({ action: 'shorter', target: 'outro', scene: null, seconds: 100 }, info)
  assert.ok(short.ok)
  assert.equal((short.batch.ops[0].args as { seconds: number }).seconds, 0.5)
  const set = iterationBatch({ action: 'set', target: 'scene', scene: 2, seconds: 7 }, info)
  assert.ok(set.ok)
  assert.ok(!iterationBatch({ action: 'longer', target: 'scene', scene: 99, seconds: null }, info).ok)
  assert.ok(!iterationBatch({ action: 'longer', target: 'scene', scene: null, seconds: null }, info).ok)
  assert.ok(!iterationBatch({ action: 'longer', target: 'intro', scene: null, seconds: null }, []).ok)
  assert.ok(!iterationBatch({ action: 'longer', target: 'scene', scene: 1, seconds: null }, [{ id: 's1', card: false, duration: 5 }]).ok)
})
