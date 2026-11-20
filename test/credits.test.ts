import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CREDITS_FEATURE,
  arrangementUsesCredits,
  cleanCredits,
  creditsFrameSvg,
  creditsLabel,
  creditsPixelOffset,
  creditsScrollPlan,
  creditsSpeedFrames,
  creditsSubpixelOffset,
  creditsTravel,
  nullSourceClipLabel,
  parseCreditsPaste,
  creditsRowsToPaste,
  type CreditsSpec
} from '../src/shared/montage/credits'
import { cleanGenerator, DEFAULT_CREDITS_GEN, generatorFrameSvg, generatorKeyPart, lavfiVideoSource } from '../src/shared/montage/generators'
import { scrollOffset } from '../src/shared/montage/text'
import { deriveRequires } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'

function emptyArr(): Arrangement {
  return {
    duration: 12,
    layout: { kind: 'auto-grid', count: 1 },
    scenes: [
      {
        id: 's0',
        start: 0,
        duration: 12,
        layout: { kind: 'auto-grid', count: 1 },
        panels: [{ id: 'p0', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: 0, itemCount: 0, passLength: 0, clips: [] }]
      }
    ]
  } as unknown as Arrangement
}

test('CP1: credits scroll is scrollOffset (frame-exact at fps)', () => {
  const spec = cleanCredits({
    mode: 'roll',
    timing: 'fit',
    rows: [{ kind: 'title', text: 'Cast' }, { kind: 'credit', role: 'Director', name: 'Ada' }]
  })!
  const size = { w: 1280, h: 720, fps: 30 }
  const plan = creditsScrollPlan(spec, size, 10)
  assert.equal(plan.totalFrames, 300)
  assert.ok(plan.travel > plan.contentLen)
  for (const k of [0, 1, 15, 149, 299, 300]) {
    const got = creditsPixelOffset(spec, k, plan.totalFrames, plan.travel, 30)
    const want = scrollOffset(k, plan.totalFrames, plan.travel)
    assert.equal(got, want, `frame ${k}`)
  }
  // Same inputs → same offset (deterministic).
  assert.equal(
    creditsPixelOffset(spec, 42, plan.totalFrames, plan.travel, 30),
    creditsPixelOffset(spec, 42, plan.totalFrames, plan.travel, 30)
  )
})

test('CP1: sub-pixel offset is monotonic and between whole-pixel steps', () => {
  const spec = cleanCredits({ mode: 'roll', timing: 'fit', rows: [{ kind: 'title', text: 'A' }] })!
  const plan = creditsScrollPlan(spec, { w: 640, h: 360, fps: 24 }, 4)
  let prev = -1
  for (let k = 0; k <= plan.totalFrames; k++) {
    const sub = creditsSubpixelOffset(spec, k, plan.totalFrames, plan.travel, 24)
    const whole = creditsPixelOffset(spec, k, plan.totalFrames, plan.travel, 24)
    assert.ok(sub >= prev - 1e-9)
    assert.ok(sub >= whole - 1e-9)
    assert.ok(sub <= plan.travel + 1e-9)
    prev = sub
  }
  assert.ok(creditsTravel('crawl', 100, 200, 100) >= 300)
})

test('speed timing advances by px/s then holds', () => {
  const spec = cleanCredits({
    mode: 'roll',
    timing: 'speed',
    speedPx: 100,
    rows: [{ kind: 'title', text: 'End' }]
  })!
  const plan = creditsScrollPlan(spec, { w: 640, h: 360, fps: 25 }, 20)
  const at1 = creditsPixelOffset(spec, 25, plan.totalFrames, plan.travel, 25) // 1s → 100px
  assert.equal(at1, Math.min(plan.travel, 100))
  const need = creditsSpeedFrames(plan.travel, 100, 25)
  const end = creditsPixelOffset(spec, need + 50, plan.totalFrames, plan.travel, 25)
  assert.equal(end, plan.travel)
})

test('null-source clip label prefers title then Credits roll/crawl', () => {
  assert.equal(nullSourceClipLabel({ sourceId: null, title: 'Credits roll' }), 'Credits roll')
  assert.equal(
    nullSourceClipLabel({ sourceId: null, generator: { kind: 'credits', credits: cleanCredits({ mode: 'roll', rows: [{ kind: 'title', text: 'X' }] })! } }),
    creditsLabel({ mode: 'roll', rows: [{ kind: 'title', text: 'X' }] })
  )
  assert.equal(nullSourceClipLabel({ sourceId: null }), 'black')
})

test('paste parse + round-trip helpers', () => {
  const rows = parseCreditsPaste('TITLE: Cast\n\nDirector\tJane Doe\nWriter — John\nALICE\nBob')
  assert.equal(rows[0]?.kind, 'title')
  assert.equal(rows[1]?.kind, 'spacer')
  assert.equal(rows[2]?.kind, 'credit')
  if (rows[2]?.kind === 'credit') assert.equal(rows[2].role, 'Director')
  assert.equal(rows[3]?.kind, 'credit')
  assert.equal(rows[4]?.kind, 'title') // ALL CAPS
  assert.equal(rows[5]?.kind, 'name')
  const back = parseCreditsPaste(creditsRowsToPaste(rows))
  assert.ok(back.length >= 4)
})

test('generator kind credits: clean + SVG deterministic + no lavfi', () => {
  const g = cleanGenerator(DEFAULT_CREDITS_GEN)!
  assert.equal(g.kind, 'credits')
  assert.equal(lavfiVideoSource(g, { w: 320, h: 180, fps: 30 }), null)
  const a = generatorFrameSvg(g, { w: 320, h: 180, fps: 30 }, 0.5, 8)
  const b = generatorFrameSvg(g, { w: 320, h: 180, fps: 30 }, 0.5, 8)
  assert.equal(a, b)
  assert.match(a, /<svg/)
  assert.match(a, /Credits|Directed/)
  assert.ok(generatorKeyPart(g).startsWith('credits2:'))
})

test('requires stamps core-edit-credits', () => {
  const a = emptyArr()
  const g = cleanGenerator(DEFAULT_CREDITS_GEN)!
  a.scenes[0].panels[0].clips.push({
    id: 'c0',
    sourceId: null,
    start: 0,
    duration: 12,
    hold: 0,
    filter: 'none',
    generator: g
  })
  assert.equal(arrangementUsesCredits(a), true)
  const req = deriveRequires({ arrangement: a })
  assert.ok(req.includes(CREDITS_FEATURE))
  assert.ok(req.includes('core-edit-generators'))
})

test('M5 + L5: crawl enters from the right edge and has fully left on the last frame; no extra SVG padding; roll fully exits', () => {
  const size = { w: 640, h: 360, fps: 30 }
  const dur = 4
  const n = Math.round(dur * size.fps)
  const crawl = cleanCredits({ mode: 'crawl', timing: 'fit', rows: [{ kind: 'credit', role: 'Camera', name: 'Lee' }] })!
  const tx = (svg: string): number => Number(/<g transform="translate\((-?[\d.]+),/.exec(svg)![1])
  const first = creditsFrameSvg(crawl, size, 0, dur)
  const last = creditsFrameSvg(crawl, size, (n - 1) / size.fps, dur)
  assert.equal(tx(first), size.w, 'block starts just off the right edge')
  assert.equal(tx(last), -size.w, 'one-frame-wide block has fully left the left edge')
  assert.equal((first.match(/<g /g) ?? []).length, 2, 'only the mask and scroll groups (no padX group the canvas lacks)')

  const roll = cleanCredits({ mode: 'roll', timing: 'fit', rows: [{ kind: 'title', text: 'End' }] })!
  const plan = creditsScrollPlan(roll, size, dur)
  assert.equal(creditsSubpixelOffset(roll, n - 1, plan.totalFrames, plan.travel, size.fps), plan.travel)
})

test('preview/export share offset formula across mid frames', () => {
  const spec: CreditsSpec = cleanCredits({
    mode: 'crawl',
    timing: 'fit',
    fadeEdges: true,
    rows: [
      { kind: 'title', text: 'Crew' },
      { kind: 'credit', role: 'Camera', name: 'Lee' },
      { kind: 'credit', role: 'Sound', name: 'Pat' }
    ]
  })!
  const fps = 30
  const dur = 6
  const size = { w: 960, h: 540, fps }
  const plan = creditsScrollPlan(spec, size, dur)
  const samples = [0, 0.5, 1, 2.5, 5.9].map((sec) => {
    const k = Math.floor(sec * fps)
    return {
      sec,
      pixel: creditsPixelOffset(spec, k, plan.totalFrames, plan.travel, fps),
      sub: creditsSubpixelOffset(spec, k, plan.totalFrames, plan.travel, fps),
      svg: creditsFrameSvg(spec, size, sec, dur)
    }
  })
  for (const s of samples) {
    assert.match(s.svg, /translate\(/)
    assert.ok(s.sub >= s.pixel - 1e-6)
  }
  // Mid-roll offsets move forward.
  assert.ok(samples[2]!.pixel > samples[0]!.pixel)
  assert.ok(samples[4]!.pixel >= samples[2]!.pixel)
})
