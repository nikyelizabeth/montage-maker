import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effectiveArrangement, resolveEffects, storePicks, type OverlayRule, type Scoped } from '../src/shared/montage/effects'
import { setClipFields, splitClip } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { clipPlaces, layerFrames, layersOverClip, placeLayers } from '../src/shared/montage/layers'
import type { Layer, OverlayLook } from '../src/shared/montage/model'
import { drawPreset, PRESET_KINDS, presetKey, presetLoopFrames, presetPhase, type Ctx2D } from '../src/shared/montage/overlayPresets'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

/** A canvas context that records every call and assignment (numbers rounded), so drawings can be compared. */
function recorder(): { g: Ctx2D; log: string[] } {
  const log: string[] = []
  const fmt = (v: unknown): string => (typeof v === 'number' ? v.toFixed(3) : typeof v === 'object' ? 'grad' : String(v))
  const gradient = (name: string) => (...args: number[]) => {
    log.push(`${name}(${args.map(fmt).join(',')})`)
    return { addColorStop: (o: number, c: string) => log.push(`stop(${fmt(o)},${c})`) }
  }
  const target: Record<string, unknown> = { createRadialGradient: gradient('radial'), createLinearGradient: gradient('linear') }
  const g = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : (...args: unknown[]) => log.push(`${k}(${args.map(fmt).join(',')})`)),
    set: (_t, k: string, v) => {
      log.push(`${k}=${fmt(v)}`)
      return true
    }
  }) as unknown as Ctx2D
  return { g, log }
}

const drawing = (preset: Parameters<typeof drawPreset>[1], phase: number, w = 320, h = 180): string[] => {
  const r = recorder()
  drawPreset(r.g, preset, w, h, phase)
  return r.log
}

/** Two call logs that differ only by tiny numbers (hues a whole turn apart count as equal). */
function sameDrawing(x: string[], y: string[], what: string): void {
  assert.equal(x.length, y.length, `${what}: same number of calls`)
  const nums = (s: string): number[] => (s.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  x.forEach((s, i) => {
    assert.equal(s.replace(/-?\d+(\.\d+)?/g, '#'), y[i].replace(/-?\d+(\.\d+)?/g, '#'), `${what}: call ${i}`)
    const a = nums(s)
    const b = nums(y[i])
    a.forEach((v, j) => {
      const d = Math.abs(v - b[j])
      assert.ok(d < 0.02 || Math.abs(d - 360) < 0.02, `${what}: ${s} vs ${y[i]}`)
    })
  })
}

test('every overlay preset draws, repeats exactly after one loop, and is the same for the same settings', () => {
  assert.equal(PRESET_KINDS.length, 11)
  for (const kind of PRESET_KINDS) {
    const a = drawing({ kind }, 0)
    assert.ok(a.length > 5, `${kind} draws something`)
    // Just before the end of a loop the drawing is (almost) the first one again. Rings, squares
    // and the tape band change places in the list at the wrap, so those are checked on screen.
    if (!['hypnotique', 'fiveD', 'oldVhs'].includes(kind)) sameDrawing(drawing({ kind }, 1 - 1e-7), a, kind)
    assert.deepEqual(drawing({ kind, intensity: 0.7 }, 0.37), drawing({ kind, intensity: 0.7 }, 0.37), `${kind} is deterministic`)
    assert.notDeepEqual(drawing({ kind }, 0.37), drawing({ kind }, 0.5), `${kind} moves`)
    assert.notEqual(presetKey({ kind }), presetKey({ kind, intensity: 0.9 }))
  }
  // Vary (the seed) moves the random placements.
  assert.notDeepEqual(drawing({ kind: 'hearts', seed: 1 }, 0.2), drawing({ kind: 'hearts' }, 0.2))
  // One loop is 4 s at speed 1, at whole frames; frame n shows the same as frame 0.
  assert.equal(presetLoopFrames({ kind: 'circles' }, 30), 120)
  assert.equal(presetLoopFrames({ kind: 'circles', speed: 2 }, 30), 60)
  assert.equal(presetPhase({ kind: 'circles' }, 120, 30), 0)
  assert.equal(presetPhase({ kind: 'circles' }, 30, 30), 0.25)
})

function project(over: Partial<RenderSettings> = {}, n = 24): Project {
  const media: MediaItem[] = Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image',
    naturalDuration: null,
    width: 1920,
    height: 1080,
    durationOverride: 1.5,
    filter: 'inherit',
    panels: []
  }))
  const render = { ...DEFAULT_RENDER_SETTINGS, layout: 4 as const, resolution: '1920x1080' as const, fps: 30, ...over }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

const look = (kind: OverlayLook['preset']['kind']): OverlayLook => ({ preset: { kind } })

test('a clip overlay follows its clip through moves and trims, cut to its panel', () => {
  const p = project()
  const a = structuredClone(p.arrangement)
  const lane = a.scenes[0].panels[1]
  const clip = lane.clips[2]
  const layer: Layer = { id: 'L1', name: 'Hearts', preset: { kind: 'hearts' }, target: 'clip', clip: clip.id, start: 0.5, duration: 60, x: 0, y: 0, w: 1, h: 1 }
  a.layers = [layer]
  const fps = 30
  const before = clipPlaces(a, fps).get(clip.id)!
  assert.deepEqual(layerFrames(layer, a, fps), { f0: before.f0 + 15, f1: before.f1 })
  // Moving the clip later and trimming it shorter: the layer goes with it.
  clip.start += 1
  clip.duration -= 0.5
  const after = clipPlaces(a, fps).get(clip.id)!
  assert.equal(after.f0, before.f0 + 30)
  assert.deepEqual(layerFrames(layer, a, fps), { f0: after.f0 + 15, f1: after.f1 })
  const placed = placeLayers({ ...p, arrangement: a }, a)
  assert.equal(placed.length, 1)
  assert.deepEqual(placed[0].clip, placed[0].box, 'cut to (and filling) its panel')
  // Gone with its clip.
  lane.clips.splice(2, 1)
  assert.equal(placeLayers({ ...p, arrangement: a }, a).length, 0)
})

test('splitting a clip: its own overlay stays on the first half; rule overlays continue on both halves', () => {
  const rule: Scoped<OverlayRule> = { mode: 'override', value: { pick: 'random', options: [[look('hearts')], [look('circles')]] } }
  const p = project({ effects: { overlay: rule } })
  const a = structuredClone(p.arrangement)
  const scene = a.scenes[0]
  const lane = scene.panels[1]
  const clip = lane.clips[0]
  const fps = 30
  a.layers = [{ id: 'L1', name: 'Hearts', preset: { kind: 'hearts' }, target: 'clip', clip: clip.id, start: 0, duration: 60, x: 0, y: 0, w: 1, h: 1 }]
  const r = resolveEffects(a, p.render, p.seed)
  storePicks(a, r.made, r.stale)
  const whole = clipPlaces(a, fps).get(clip.id)!
  const at = clip.start + 1
  const right = splitClip(a, { scene: scene.id, panel: lane.id, clip: clip.id }, at, fps, p.media.find((m) => m.id === clip.sourceId))
  assert.ok(right)
  const left = clipPlaces(a, fps).get(clip.id)!
  assert.equal(left.f0, whole.f0)
  assert.equal(left.f1, whole.f0 + fps)
  assert.deepEqual(layerFrames(a.layers[0], a, fps), { f0: left.f0, f1: left.f1 }, 'ends at the cut')
  const halves = effectiveArrangement({ ...p, arrangement: a }).scenes[0].panels[1].clips
  const look0 = halves.find((c) => c.id === clip.id)!.overlays
  const look1 = halves.find((c) => c.id === right!.clip)!.overlays
  assert.ok(look0?.length, 'first half keeps its rule overlay')
  assert.deepEqual(look1, look0, 'second half shows the same pick')
})

test('overlay rules: weighted random with no repeats and every 2nd clip, Replace / Add / Off down the scopes, picks kept', () => {
  const rule: Scoped<OverlayRule> = {
    mode: 'override',
    value: { pick: 'random', options: [[look('hearts')], [look('circles')], [look('oldVhs')]], weights: [3, 1, 1], noRepeat: true, every: 2 }
  }
  const p = project({ effects: { overlay: rule } }, 80)
  const a = structuredClone(p.arrangement)
  const r = resolveEffects(a, p.render, p.seed)
  storePicks(a, r.made, r.stale)
  const lanes = effectiveArrangement({ ...p, arrangement: a }).scenes[0].panels
  for (const lane of lanes) {
    const kinds = lane.clips.map((c) => c.overlays?.map((o) => o.preset.kind).join('+') ?? '')
    kinds.forEach((k, i) => (i % 2 === 0 ? assert.equal(k, '', `clip ${i + 1}`) : assert.notEqual(k, '')))
    const used = kinds.filter(Boolean)
    used.forEach((k, i) => i > 0 && assert.notEqual(k, used[i - 1]))
  }
  // Saved picks: an unrelated edit (a clip filter) keeps every clip's overlay.
  const first = lanes.map((l) => l.clips.map((c) => c.overlays?.[0]?.preset.kind ?? '-').join())
  const b = structuredClone(a)
  setClipFields(b.scenes[0].panels[0].clips[0], { filter: 'invert' })
  const again = effectiveArrangement({ ...p, arrangement: b }).scenes[0].panels.map((l) => l.clips.map((c) => c.overlays?.[0]?.preset.kind ?? '-').join())
  assert.deepEqual(again, first)

  // A clip can switch it off, replace it, or add to it.
  const c = structuredClone(a)
  const [c0, c1, c2] = c.scenes[0].panels[0].clips.slice(1, 4)
  setClipFields(c0, { overlay: [] })
  setClipFields(c1, { overlay: [look('rainbow')] })
  c2.effects = { overlay: { mode: 'override', value: { pick: 'single', options: [[look('twist')]], append: true } } }
  const res = effectiveArrangement({ ...p, arrangement: c }).scenes[0].panels[0].clips
  assert.equal(res[1].overlays, undefined)
  assert.deepEqual(res[2].overlays?.map((o) => o.preset.kind), ['rainbow'])
  const inherited = effectiveArrangement({ ...p, arrangement: a }).scenes[0].panels[0].clips[3].overlays?.map((o) => o.preset.kind) ?? []
  assert.deepEqual(res[3].overlays?.map((o) => o.preset.kind), [...inherited, 'twist'])
})

test('one pick per scene: every clip of a scene shares it', () => {
  const rule: Scoped<OverlayRule> = { mode: 'override', value: { pick: 'random', unit: 'scene', options: PRESET_KINDS.map((k) => [look(k)]) } }
  const p = project({ effects: { overlay: rule } })
  const kinds = new Set(effectiveArrangement(p).scenes[0].panels.flatMap((l) => l.clips.map((c) => c.overlays?.[0]?.preset.kind)))
  assert.equal(kinds.size, 1)
})

test('rule overlays are repeated in each clip\'s panel; whole-frame overlays carry the masks of clips set to mask them', () => {
  const p = project({ effects: { overlay: { mode: 'override', value: { pick: 'single', options: [[look('circles')]] } } } })
  const a = structuredClone(p.arrangement)
  const frame: Layer = { id: 'L1', name: 'VHS', preset: { kind: 'oldVhs' }, target: 'frame', start: 0, duration: 999, x: 0, y: 0, w: 1, h: 1, blend: 'screen' }
  a.layers = [frame]
  const masked = a.scenes[0].panels[2].clips[1]
  masked.overlayMask = true
  const r = effectiveArrangement({ ...p, arrangement: a })
  const placed = placeLayers({ ...p, arrangement: r }, r)
  const clips = r.scenes[0].panels.reduce((n, l) => n + l.clips.length, 0)
  const rules = placed.filter((x) => x.rule)
  assert.equal(rules.length, clips, 'one per clip')
  assert.ok(rules.every((x) => x.clip && x.box.w === x.clip.w && x.box.h === x.clip.h))
  const top = placed.at(-1)!
  assert.equal(top.layer.id, 'L1', 'project layers draw above repeated ones')
  const at = clipPlaces(r, 30).get(masked.id)!
  assert.deepEqual(top.masks, [{ rect: rules.find((x) => x.rule!.clip === masked.id)!.clip, f0: at.f0, f1: at.f1 }])
  // The effective list for that clip: the whole-frame layer (masked), then its own repeated preset.
  assert.deepEqual(
    layersOverClip({ ...p, arrangement: r }, r, masked.id).map((x) => [x.name, x.kind, x.masked]),
    [
      ['VHS', 'frame', true],
      ['Circles', 'rule', false]
    ]
  )
})
