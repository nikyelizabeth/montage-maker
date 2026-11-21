import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effectiveArrangement, resolveEffects, setScope, type FilterRule, type Scoped } from '../src/shared/montage/effects'
import {
  dynamicIndex,
  ffDynamic,
  ffDynamicIndex,
  ffFilter,
  ffLook,
  FILM_LOOK_STEPS,
  grainAmp,
  grainSample,
  originalLook,
  softGlowAmount,
  type DynamicLook
} from '../src/shared/montage/filters'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, FILTER_LABELS, type FilterName, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

function project(over: Partial<RenderSettings> = {}): Project {
  const media: MediaItem[] = Array.from({ length: 12 }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image',
    naturalDuration: null,
    width: 1920,
    height: 1080,
    durationOverride: 2,
    filter: 'inherit',
    panels: []
  }))
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 5 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

test('the original filters keep their exact FFmpeg graphs at full strength', () => {
  assert.equal(ffLook([{ name: 'colorBoost' }], 640, 360), ',eq=saturation=1.6:contrast=1.08:brightness=0.02')
  assert.equal(ffLook([{ name: 'contrastSharpen' }], 640, 360), ',eq=contrast=1.3:saturation=1.1,unsharp=5:5:1.5:5:5:0')
  assert.equal(ffLook([{ name: 'invert' }], 640, 360), ',negate')
  assert.ok(originalLook([{ name: 'invert' }]))
  assert.ok(originalLook([]))
  assert.ok(!originalLook([{ name: 'invert', strength: 0.5 }]))
  assert.ok(!originalLook([{ name: 'sepia' }]))
  assert.ok(!originalLook([{ name: 'invert' }, { name: 'colorBoost' }]))
})

test('every filter has a label, a graph at full strength, and none at zero strength', () => {
  for (const name of Object.keys(FILTER_LABELS) as FilterName[]) {
    if (name === 'none') continue
    assert.ok(ffFilter({ name }, 1920, 1080).length > 0, name)
    assert.deepEqual(ffFilter({ name, strength: 0 }, 1920, 1080), [], name)
  }
  // Pixel-sized effects scale with the picture.
  assert.equal(ffFilter({ name: 'chromatic' }, 1920, 1080)[0], 'rgbashift=rh=-8:bh=8')
  assert.equal(ffFilter({ name: 'chromatic' }, 480, 270)[0], 'rgbashift=rh=-2:bh=2')
  // Partial strengths blend towards the original.
  assert.equal(ffFilter({ name: 'invert', strength: 0.25 }, 10, 10)[0], "lutrgb=r='val+0.25*(255-2*val)':g='val+0.25*(255-2*val)':b='val+0.25*(255-2*val)'")
})

test('flashing filters: the FFmpeg expression picks the same look as the preview on every frame', () => {
  const evalExpr = (expr: string, n: number): number =>
    new Function('n', 'mod', 'floor', 'eq', `return ${expr}`)(
      n,
      (a: number, b: number) => a - b * Math.floor(a / b),
      Math.floor,
      (a: number, b: number) => (a === b ? 1 : 0)
    ) as number
  const opts = [[{ name: 'sepia' as const }], [{ name: 'invert' as const }], [{ name: 'cool' as const }, { name: 'vignette' as const }]]
  for (const d of [
    { options: opts, frames: 1, pick: 'random', seed: 123456789 },
    { options: opts, frames: 5, pick: 'random', seed: 42 },
    { options: opts, frames: 3, pick: 'cycle', seed: 0 }
  ] as DynamicLook[]) {
    const expr = ffDynamicIndex(d, 'n')
    const seen = new Set<number>()
    for (let n = 0; n < 2000; n++) {
      const i = dynamicIndex(d, n)
      assert.equal(evalExpr(expr, n), i, `${d.pick} frame ${n}`)
      seen.add(i)
      if (d.frames > 1 && n % d.frames) assert.equal(i, dynamicIndex(d, n - 1), 'holds for its interval')
    }
    assert.equal(seen.size, 3, 'every look shows up')
  }
  // Each option's filters are enabled only on its frames.
  const chain = ffDynamic({ options: opts, frames: 2, pick: 'cycle', seed: 0 }, 100, 100)
  assert.match(chain, /negate=enable='eq\(mod\(floor\(\(n\)\/2\),3\),1\)'/)
  assert.match(chain, /vignette=angle=0\.7854:enable='eq\(mod\(floor\(\(n\)\/2\),3\),2\)'/)
})

test('a flashing rule resolves to a per-clip flashing look; Off and Replace below it clear it', () => {
  const flashing: Scoped<FilterRule> = {
    mode: 'override',
    value: { pick: 'cycle', options: [[{ name: 'sepia' }], [{ name: 'invert' }]], dynamic: { every: 0.5 } }
  }
  const p = project({ layout: 2, fps: 30, effects: { filter: flashing } })
  const r = resolveEffects(p.arrangement, p.render, p.seed)
  assert.equal(r.made.length, 0, 'flashing looks pick per frame, not per clip')
  const clips = r.arrangement.scenes[0].panels.flatMap((x) => x.clips)
  for (const c of clips) {
    assert.equal(c.dynamic?.frames, 15)
    assert.equal(c.dynamic?.options.length, 2)
    assert.deepEqual(c.look, [])
  }
  const a = structuredClone(p.arrangement)
  const [first, second] = a.scenes[0].panels[0].clips
  setScope(first, 'filter', { mode: 'off' })
  setScope(second, 'filter', { mode: 'override', value: { pick: 'single', options: [[{ name: 'warm' }]] } })
  const r2 = resolveEffects(a, p.render, p.seed)
  const [c1, c2] = r2.arrangement.scenes[0].panels[0].clips
  assert.equal(c1.dynamic, undefined)
  assert.equal(c2.dynamic, undefined)
  assert.deepEqual(c2.look, [{ name: 'warm' }])
  // Seeds differ per clip, so random flashing doesn't flash in step everywhere.
  const rand = project({ layout: 2, effects: { filter: { mode: 'override', value: { ...flashing.value!, pick: 'random' } } } })
  const seeds = new Set(effectiveArrangement(rand).scenes[0].panels.flatMap((x) => x.clips.map((c) => c.dynamic?.seed)))
  assert.ok(seeds.size > 1)
})

test('film-look grain and softGlow share preview/export maths helpers', () => {
  assert.equal(grainAmp(1), 15.3)
  assert.equal(softGlowAmount(1), -1.2)
  assert.equal(softGlowAmount(0.5), -0.6)
  assert.ok(Math.abs(grainSample(10, 20, 1)) <= 15.3)
  assert.equal(grainSample(0, 0, 0), 0)
  const grain = ffFilter({ name: 'grain' }, 1920, 1080)
  assert.equal(grain.length, 1)
  assert.match(grain[0], /^geq=r='clip\(r\+15\.3\*sin/)
  assert.match(grain[0], /cos\(X\*0\.19-Y\*0\.41\)/)
  assert.deepEqual(ffFilter({ name: 'grain', strength: 0 }, 100, 100), [])
  assert.equal(ffFilter({ name: 'softGlow' }, 640, 360)[0], 'unsharp=7:7:-1.2:7:7:0')
  assert.equal(ffFilter({ name: 'softGlow', strength: 0.5 }, 640, 360)[0], 'unsharp=7:7:-0.6:7:7:0')
  assert.deepEqual(ffFilter({ name: 'softGlow', strength: 0 }, 10, 10), [])
  // Suggested stack reuses existing vignette (no duplicate look).
  assert.deepEqual(
    FILM_LOOK_STEPS.map((s) => s.name),
    ['grain', 'softGlow', 'vignette']
  )
  const stacked = ffLook([...FILM_LOOK_STEPS], 640, 360)
  assert.match(stacked, /geq=/)
  assert.match(stacked, /unsharp=7:7:-0\.66/)
  assert.match(stacked, /vignette=angle=/)
})

test('whole-picture filters resolve per scene, separately from clip filters', () => {
  const p = project({ layout: 2, effects: { frame: { mode: 'override', value: { pick: 'stack', options: [[{ name: 'vignette', strength: 0.5 }, { name: 'warm' }]] } } } })
  const a = effectiveArrangement(p)
  for (const s of a.scenes) assert.deepEqual(s.frameLook, [{ name: 'vignette', strength: 0.5 }, { name: 'warm' }])
  for (const c of a.scenes[0].panels.flatMap((x) => x.clips)) assert.deepEqual(c.look, [])
  const b = structuredClone(p.arrangement)
  setScope(b.scenes[0], 'frame', { mode: 'off' })
  assert.equal(resolveEffects(b, p.render, p.seed).arrangement.scenes[0].frameLook, undefined)
})
