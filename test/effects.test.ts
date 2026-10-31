import assert from 'node:assert/strict'
import { test } from 'node:test'
import { duplicateClips, removeClips, setClipFields, settleEdits, type ClipRef } from '../src/shared/montage/edit'
import {
  common,
  effectiveAt,
  effectiveArrangement,
  filterScope,
  linkedPanels,
  lookKey,
  putScope,
  setPanelLink,
  usesPicks,
  reshuffle,
  resolveEffects,
  setScope,
  storePicks,
  transitionScope,
  type FilterRule,
  type Scoped,
  type TransitionRule
} from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

function media(n: number): MediaItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 1920,
    height: 1080,
    durationOverride: 1 + (i % 3) * 0.5,
    filter: 'inherit' as const,
    panels: []
  }))
}

function project(over: Partial<RenderSettings> = {}, n = 24): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  const r = { media: media(n), audio: [], render, panels: normalizePanels([], render.layout), seed: 777 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

/** The project with the picks its effects make saved, as the app does after every edit. */
function settled(p: Project): Project {
  const a = structuredClone(p.arrangement)
  const r = resolveEffects(a, p.render, p.seed)
  storePicks(a, r.made, r.stale)
  return { ...p, arrangement: a }
}

const looks = (a: Arrangement): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const s of a.scenes) for (const p of s.panels) for (const c of p.clips) out[c.id] = lookKey(c.look)
  return out
}
const into = (a: Arrangement): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const s of a.scenes) for (const p of s.panels) for (const c of p.clips) out[c.id] = c.transition?.kind ?? 'none'
  return out
}

const randomFilters: Scoped<FilterRule> = {
  mode: 'override',
  value: { pick: 'random', options: [[{ name: 'colorBoost' }], [{ name: 'invert' }], [{ name: 'contrastSharpen' }]], noRepeat: true }
}

test('effects inherit project -> scene -> panel in scene -> clip, with Off and Append', () => {
  const p = project({ layout: 2, effects: { filter: filterScope('colorBoost') } })
  const scene = p.arrangement.scenes[0]
  const [p1, p2] = scene.panels
  const clip = p1.clips[1]
  setScope(p2, 'filter', filterScope('invert'))
  setScope(clip, 'filter', { mode: 'off' })
  const third = p1.clips[2]
  setScope(third, 'filter', { mode: 'override', value: { pick: 'stack', options: [[{ name: 'invert' }, { name: 'contrastSharpen', strength: 0.5 }]], append: true } })
  const a = effectiveArrangement(p)
  const l = looks(a)
  assert.equal(l[p1.clips[0].id], 'colorBoost')
  assert.equal(l[clip.id], 'none')
  assert.equal(l[third.id], 'colorBoost:1.000+invert:1.000+contrastSharpen:0.500')
  for (const c of p2.clips) assert.equal(l[c.id], 'invert')
  // The source of the effective value is reported.
  assert.equal(effectiveAt(p.render, 'filter', scene, p2, p2.clips[0]).source, 'panel')
  assert.equal(effectiveAt(p.render, 'filter', scene, p1, clip).source, 'clip')
  assert.equal(effectiveAt(p.render, 'filter', scene, p1, p1.clips[0]).source, 'project')
  // Clearing the scope (Reset to inherited) follows the panel again.
  setScope(clip, 'filter', null)
  assert.equal(clip.effects, undefined)
  // Changing the project default updates inheriting clips and keeps overrides.
  const q = { ...p, render: { ...p.render, effects: { filter: filterScope('invert') } } }
  const l2 = looks(effectiveArrangement(q))
  assert.equal(l2[p1.clips[0].id], 'invert')
  assert.equal(l2[third.id], 'invert:1.000+invert:1.000+contrastSharpen:0.500')
})

test('multi-selection shows one value or mixed', () => {
  assert.equal(common([1, 1, 1]), 1)
  assert.equal(common([1, 2]), 'mixed')
  assert.equal(common([]), undefined)
  assert.equal(common([{ a: 1 }, { a: 1 }]) !== 'mixed', true)
})

test('random picks are saved: no reshuffle after save/reopen or unrelated edits', () => {
  const p = settled(project({ layout: 2, effects: { filter: randomFilters } }))
  const before = looks(effectiveArrangement(p))
  // Some variety, never the same filter twice in a row in one panel.
  assert.ok(new Set(Object.values(before)).size > 1)
  for (const panel of p.arrangement.scenes[0].panels)
    panel.clips.forEach((c, i) => i > 0 && assert.notEqual(before[c.id], before[panel.clips[i - 1].id]))
  // Save and reopen.
  const reopened = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(looks(effectiveArrangement(reopened)), before)
  // Unrelated edits: remove a clip, duplicate another, re-time.
  const a = structuredClone(p.arrangement)
  const scene = a.scenes[0]
  const ref = (k: number): ClipRef => ({ scene: scene.id, panel: scene.panels[0].id, clip: scene.panels[0].clips[k].id })
  const dupOf = scene.panels[0].clips[5].id
  removeClips(a, [ref(2)])
  const [copy] = duplicateClips(a, [ref(4)])
  settleEdits(a, 30)
  const edited = settled({ ...p, arrangement: a })
  const after = looks(effectiveArrangement(edited))
  for (const [id, look] of Object.entries(after)) if (id in before) assert.equal(look, before[id], id)
  assert.equal(after[copy.clip], before[dupOf])
  // A batch video derives its own picks, the same every time.
  const b1 = looks(effectiveArrangement(p, generateArrangement(p, { batch: 1 }), 1))
  assert.deepEqual(looks(effectiveArrangement(p, generateArrangement(p, { batch: 1 }), 1)), b1)
})

test('scoped reshuffle changes only that scope and keeps manual overrides', () => {
  const p = settled(project({ layout: 2, effects: { filter: randomFilters } }, 60))
  const scene = p.arrangement.scenes[0]
  const [p1, p2] = scene.panels
  const manual = p1.clips[3]
  setScope(manual, 'filter', filterScope('invert'))
  const before = looks(effectiveArrangement(p))
  const a = structuredClone(p.arrangement)
  const r = reshuffle(a, p.render, p.seed, { kind: 'panel', scene: scene.id, panel: p1.id }, 99)
  storePicks(a, r.made, r.stale)
  const after = looks(effectiveArrangement({ ...p, arrangement: a }))
  assert.ok(r.changed > 0)
  for (const c of p2.clips) assert.equal(after[c.id], before[c.id])
  assert.equal(after[manual.id], 'invert')
  assert.ok(p1.clips.some((c) => after[c.id] !== before[c.id]))
})

test('transition rules: every Nth boundary, probability, cycle; clip override wins', () => {
  const dissolve = { kind: 'dissolve' as const, duration: 0.4 }
  const fade = { kind: 'fade' as const, duration: 0.4, color: '#ffffff' }
  const everyThird: Scoped<TransitionRule> = { mode: 'override', value: { pick: 'cycle', options: [dissolve, fade], every: 3 } }
  const p = settled(project({ effects: { transition: everyThird } }))
  const lane = p.arrangement.scenes[0].panels[0].clips
  const t = into(effectiveArrangement(p))
  // Boundaries are counted from the second clip: 3rd, 6th, ... get one, cycling dissolve, fade.
  const kinds = lane.slice(1).map((c) => t[c.id])
  kinds.forEach((k, i) => assert.equal(k, (i + 1) % 3 === 0 ? (((i + 1) / 3) % 2 === 1 ? 'dissolve' : 'fade') : 'cut', `boundary ${i + 1}`))
  assert.equal(t[lane[0].id], 'cut')
  setScope(lane[1], 'transition', transitionScope(fade))
  // (Resolved directly: the memo is per arrangement object, and the app never mutates one.)
  assert.equal(into(resolveEffects(p.arrangement, p.render, p.seed).arrangement)[lane[1].id], 'fade')
  // A probability gives roughly that share of transitions.
  const half: Scoped<TransitionRule> = { mode: 'override', value: { pick: 'single', options: [dissolve], chance: 0.5 } }
  const big = settled(project({ effects: { transition: half } }, 400))
  const all = Object.values(into(effectiveArrangement(big))).slice(1)
  const share = all.filter((k) => k === 'dissolve').length / all.length
  assert.ok(share > 0.35 && share < 0.65, String(share))
})

test('version 3 projects become version 4 with the same filters and transitions', () => {
  const v3render = { ...DEFAULT_RENDER_SETTINGS, layout: 2, filterMode: 'alternate' as const, alternateFilters: ['colorBoost', 'invert'] as RenderSettings['alternateFilters'] }
  const p = project(v3render)
  // What version 3 stored: baked filters (alternating per panel), a clip transition and a scene transition.
  const a = structuredClone(p.arrangement)
  for (const panel of a.scenes[0].panels) panel.clips.forEach((c, k) => (c.filter = k % 2 ? 'invert' : 'colorBoost'))
  a.scenes[0].panels[0].clips[3].filter = 'contrastSharpen'
  a.scenes[0].panels[1].clips[2].transition = { kind: 'dissolve', duration: 0.5 }
  const raw = JSON.parse(JSON.stringify({ ...p, version: 3, render: { ...v3render, transitions: { clips: { kind: 'fade', duration: 0.3 }, scenes: { kind: 'cut', duration: 0 } } }, arrangement: a }))
  const v4 = normalizeProject(raw)
  assert.equal(v4.version, 4)
  const eff = effectiveArrangement(v4)
  for (const [si, s] of a.scenes.entries())
    s.panels.forEach((panel, pi) =>
      panel.clips.forEach((c, k) => {
        const e = eff.scenes[si].panels[pi].clips[k]
        assert.equal(lookKey(e.look), c.filter, c.id)
        assert.equal(e.transition?.kind, k === 0 ? 'cut' : (c.transition?.kind ?? 'fade'), c.id)
        assert.equal(v4.arrangement.scenes[si].panels[pi].clips[k].filter, 'none')
      })
    )
  assert.ok(v4.arrangement.scenes[0].panels[0].clips[3].effects?.filter)
  // Reopening the version 4 file changes nothing.
  const again = normalizeProject(JSON.parse(JSON.stringify(v4)))
  assert.deepEqual(again.arrangement, v4.arrangement)
  assert.deepEqual(looks(effectiveArrangement(again)), looks(eff))
})

test("Inherit and Off keep a scope's own rule for later; Reset forgets it", () => {
  const p = project({ layout: 2, effects: { filter: filterScope('colorBoost') } })
  const panel = p.arrangement.scenes[0].panels[0]
  const own: Scoped<FilterRule> = { mode: 'override', value: { pick: 'single', options: [[{ name: 'sepia', strength: 0.4 }]] } }
  putScope(panel, 'filter', own)
  assert.equal(looks(effectiveArrangement(p))[panel.clips[0].id], 'sepia:0.400')
  putScope(panel, 'filter', { mode: 'inherit', value: own.value })
  const inherit = { ...p, arrangement: structuredClone(p.arrangement) }
  assert.equal(looks(effectiveArrangement(inherit))[panel.clips[0].id], 'colorBoost', 'a kept rule does nothing while the scope inherits')
  assert.equal(effectiveAt(p.render, 'filter', p.arrangement.scenes[0], panel).source, 'project')
  assert.equal(usesPicks({ ...p, arrangement: p.arrangement }), false)
  putScope(panel, 'filter', { mode: 'off', value: own.value })
  assert.equal(looks(effectiveArrangement({ ...p, arrangement: structuredClone(p.arrangement) }))[panel.clips[0].id], 'none')
  assert.deepEqual(panel.effects?.filter?.value, own.value)
  putScope(panel, 'filter', null)
  assert.equal(panel.effects, undefined)
})

test("linking panels across scenes is explicit; linked panels take the first one's effects", () => {
  const p = project({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }, 30)
  const scenes = p.arrangement.scenes.filter((s) => s.panels.length)
  assert.ok(scenes.length > 1)
  const [a, b] = scenes
  const pa = a.panels[0]
  const pb = b.panels[0]
  assert.equal(linkedPanels(p.arrangement, a.id, pa.id).length, 1, 'same position in another scene is not the same panel')
  setScope(pa, 'filter', filterScope('invert'))
  setPanelLink(p.arrangement, [{ scene: a.id, panel: pa.id }, { scene: b.id, panel: pb.id }], 'L1')
  assert.equal(linkedPanels(p.arrangement, a.id, pa.id).length, 2)
  assert.deepEqual(pb.effects?.filter, pa.effects?.filter)
  assert.notEqual(pb.effects, pa.effects, 'a copy, not shared objects')
  setPanelLink(p.arrangement, [{ scene: b.id, panel: pb.id }], null)
  assert.equal(pb.link, undefined)
  assert.equal(linkedPanels(p.arrangement, a.id, pa.id).length, 1)
})

test('clip rules set whole effect settings on clips; null resets them', () => {
  const p = project({ layout: 2 })
  const c = p.arrangement.scenes[0].panels[0].clips[0]
  const rule: Scoped<TransitionRule> = { mode: 'override', value: { pick: 'random', options: [{ kind: 'dissolve', duration: 0.4 }, { kind: 'spiral', duration: 0.6 }], every: 2 } }
  setClipFields(c, { rules: { transition: rule } })
  assert.deepEqual(c.effects?.transition, rule)
  assert.notEqual(c.effects?.transition, rule)
  setClipFields(c, { rules: { transition: null } })
  assert.equal(c.effects, undefined)
})
