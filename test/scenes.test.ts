import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sceneBaseColor, type BackgroundRule } from '../src/shared/montage/background'
import { resolveEffects } from '../src/shared/montage/effects'
import { fillPanel, settleEdits } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement, Scene, TextScript } from '../src/shared/montage/model'
import { insertTemplate, SCENE_TEMPLATES } from '../src/shared/montage/sceneTemplates'
import { insertedLabel, insertScene, introIndex, keepCards, removeScene, setSceneLength, setScenePanels } from '../src/shared/montage/scenes'
import { insertCard, removeCard, setCardDuration } from '../src/shared/montage/text'
import { panelProject } from '../src/shared/exportFormats'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

const FPS = 30

function media(n: number): MediaItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image' as const,
    naturalDuration: null,
    width: 1920,
    height: 1080,
    durationOverride: 2,
    filter: 'inherit' as const,
    panels: []
  }))
}

/** Several 4-second scenes of two panels. */
function scenes(n = 16, over: Partial<RenderSettings> = {}): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1920x1080' as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 }, ...over }
  const r = { media: media(n), audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

const withBg = (p: Project, rule: BackgroundRule): Project => ({ ...p, render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: { mode: 'override', value: rule } } } })
const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement

/** What `insertCard` made before inserted scenes existed (B7), for identical-output checks. */
function oldInsertCard(a: Arrangement, before: number, duration: number, color: string, fps: number): void {
  const at = Math.max(0, Math.min(a.scenes.length, before))
  const d = Math.max(1 / fps, Math.round(duration * fps) / fps)
  const time = at < a.scenes.length ? a.scenes[at].start : a.duration
  let n = 1
  while (a.scenes.some((s) => s.id === `card${n}`)) n++
  a.scenes.splice(at, 0, { id: `card${n}`, start: time, duration: d, layout: { kind: 'custom', rects: [] }, panels: [], card: { color } })
  for (const t of a.texts ?? []) if (t.scene === undefined && t.start >= time - 1e-6) t.start += d
  let s0 = 0
  for (const s of a.scenes) {
    s.start = s0
    s0 += s.duration
  }
  a.duration = s0
}

const montageText = (start: number): TextScript =>
  ({ id: 'T1', name: 't', kind: 'title', target: 'frame', start, x: 0, y: 0, w: 1, h: 1, blocks: [{ id: 'b1', text: 'x' }], perBlock: 2, gap: 0, style: {} }) as unknown as TextScript

test('title cards: the wrappers make, time and remove exactly what they did before', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const b = structuredClone(p.arrangement)
  a.texts = [montageText(5)]
  b.texts = [montageText(5)]
  insertCard(a, 0, 2.01, '#102030', FPS)
  insertCard(a, 3, 1, '#ffffff', FPS)
  insertCard(a, a.scenes.length, 2, '#000000', FPS)
  oldInsertCard(b, 0, 2.01, '#102030', FPS)
  oldInsertCard(b, 3, 1, '#ffffff', FPS)
  oldInsertCard(b, b.scenes.length, 2, '#000000', FPS)
  assert.equal(JSON.stringify(a), JSON.stringify(b), 'same scenes, fields and order (so the same scene keys)')
  // They resolve to their colour as before.
  for (const s of resolved({ ...p, arrangement: a }).scenes.filter((x) => x.card)) assert.deepEqual(s.bg?.map((i) => i.source), [{ kind: 'color', color: s.card!.color }])
  const length = a.duration
  setCardDuration(a, 'card2', 3, FPS)
  assert.equal(a.duration, length + 2)
  assert.equal(a.scenes.find((s) => s.id === 'card2')!.duration, 3)
  removeCard(a, 'card2')
  assert.equal(a.duration, length - 1)
  assert.ok(!a.scenes.some((s) => s.id === 'card2'))
  // Generated scenes are not removed or re-timed through these.
  const first = a.scenes.find((s) => !s.card)!
  removeScene(a, first.id)
  setSceneLength(a, first.id, 1, FPS)
  assert.ok(a.scenes.includes(first))
  assert.equal(first.duration, 4)
})

test('new scenes inherit the montage background; title cards and the no-background case show their colour', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  insertScene(a, 1, { duration: 2, color: '#203040', inherit: true }, FPS)
  insertCard(a, 3, 2, '#102030', FPS)
  const bare = resolved({ ...p, arrangement: a })
  assert.equal(sceneBaseColor(bare.scenes[1], p.render.background), '#203040')
  const q = withBg({ ...p, arrangement: a }, { pick: 'single', options: [{ kind: 'color', color: '#336699' }] })
  const r = resolved(q)
  assert.equal(sceneBaseColor(r.scenes[1], q.render.background), '#336699', 'the inheriting scene takes the montage colour')
  assert.equal(r.scenes[1].bg?.[0].scope, 'project')
  assert.equal(sceneBaseColor(r.scenes[3], q.render.background), '#102030', 'the title card keeps its own')
  // Its own rule still wins.
  const own = structuredClone(q)
  own.arrangement.scenes[1].effects = { background: { mode: 'override', value: { pick: 'single', options: [{ kind: 'color', color: '#aa0000' }] } } }
  assert.equal(sceneBaseColor(resolved(own).scenes[1], q.render.background), '#aa0000')
  assert.equal(insertedLabel(a.scenes[1]), 'Inserted scene')
  assert.equal(insertedLabel(a.scenes[3]), 'Title card')
})

test('templates: intros go after the intros at the start, outros at the end; their text, length and fade', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const n = a.scenes.length
  const i1 = insertTemplate(a, 'intro', FPS)
  const i2 = insertTemplate(a, 'intro', FPS)
  const o1 = insertTemplate(a, 'outro', FPS)
  const br = insertTemplate(a, 'break', FPS, { before: 3 })
  assert.deepEqual(a.scenes.slice(0, 2).map((s) => s.id), [i1.scene.id, i2.scene.id])
  assert.equal(introIndex(a), 2)
  assert.equal(a.scenes[a.scenes.length - 1].id, o1.scene.id)
  assert.equal(a.scenes[3].id, br.scene.id)
  assert.equal(a.scenes.length, n + 4)
  assert.equal(i1.scene.duration, SCENE_TEMPLATES.intro.duration)
  assert.equal(br.scene.duration, SCENE_TEMPLATES.break.duration)
  assert.deepEqual(i1.scene.card, { color: '#000000', template: 'intro', inherit: true })
  assert.equal(br.text, null)
  const texts = a.texts ?? []
  assert.equal(texts.find((t) => t.id === i1.text)?.scene, i1.scene.id)
  assert.equal(texts.find((t) => t.id === o1.text)?.blocks[0].text, 'Thanks for watching')
  assert.equal(texts.find((t) => t.id === o1.text)?.perBlock, SCENE_TEMPLATES.outro.duration)
  assert.equal(o1.scene.effects?.sceneTransition?.value?.options[0].kind, 'fade')
  assert.equal(br.scene.effects, undefined)
  // The montage's scene transition into the outro is the fade.
  const r = resolved({ ...p, arrangement: a })
  assert.equal(r.scenes[r.scenes.length - 1].transition?.kind, 'fade')
  // Starts and length add up.
  assert.equal(a.duration, a.scenes.reduce((t, s) => t + s.duration, 0))
})

test('panels in inserted scenes: empty to start, filled by the usual actions, kept by regenerate and settle', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const s = insertScene(a, 1, { duration: 3, color: '#000000', inherit: true, panels: { kind: 'grid', cols: 2, rows: 1 } }, FPS)
  assert.equal(s.panels.length, 2)
  assert.ok(s.panels.every((x) => x.clips.length === 0 && x.mirrorOf === null))
  // The panel's black end is the whole scene: Fill adds one clip of it.
  const ref = fillPanel(a, s.id, s.panels[0].id, p.media[0])
  assert.ok(ref)
  assert.equal(s.panels[0].clips[0].duration, 3)
  settleEdits(a, FPS)
  assert.equal(a.scenes[1].duration, 3, 'an inserted scene keeps its own length')
  // Resolving gives its clips their effects like any scene.
  const r = resolved({ ...p, arrangement: a })
  assert.equal(r.scenes[1].panels[0].clips.length, 1)
  // Regenerating keeps the scene with its panels and clips in place.
  const again = generateArrangement({ ...p, arrangement: a })
  const kept = again.scenes.find((x) => x.id === s.id)!
  assert.equal(again.scenes.indexOf(kept), 1)
  assert.equal(kept.panels[0].clips[0].sourceId, 'm0')
})

test('panel files: an inserted scene with panels stays its plain background', () => {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1920x1080' as const, layout: 2 as const }
  const r = { media: media(8), audio: [], render, panels: normalizePanels([], 2), seed: 1 }
  const p: Project = { version: 4, ...r, arrangement: generateArrangement(r) }
  const a = structuredClone(p.arrangement)
  const s = insertScene(a, 0, { duration: 3, color: '#000000', inherit: true, panels: { kind: 'grid', cols: 3, rows: 1 } }, FPS)
  fillPanel(a, s.id, s.panels[2].id, p.media[0])
  const one = panelProject({ ...p, arrangement: a }, { panel: 0, sound: 'both', overlays: true })
  assert.equal(one.arrangement.scenes.length, 2)
  assert.deepEqual(one.arrangement.scenes[0].panels, [])
  assert.equal(one.arrangement.scenes[0].duration, 3)
  assert.equal(one.arrangement.scenes[1].panels.length, 1)
  // keepCards copies the scene whole.
  assert.deepEqual(keepCards(generateArrangement(r), a).scenes[0], a.scenes[0])
})

test('setScenePanels keeps the panels it can, drops texts on panels that go, and refuses no-ops', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const s = insertScene(a, 0, { duration: 3, color: '#000000', panels: { kind: 'grid', cols: 2, rows: 2 } }, FPS)
  fillPanel(a, s.id, s.panels[0].id, p.media[1])
  const onPanel = (panel: number): TextScript => ({ ...montageText(0), id: `P${panel}`, target: 'panel', scene: s.id, panel }) as TextScript
  a.texts = [onPanel(0), onPanel(3), montageText(1)]
  assert.equal(setScenePanels(a, s.id, { kind: 'grid', cols: 2, rows: 2 }), false)
  assert.equal(setScenePanels(a, s.id, { kind: 'grid', cols: 2, rows: 1 }), true)
  const now: Scene = a.scenes[0]
  assert.equal(now.panels.length, 2)
  assert.equal(now.panels[0].clips[0].sourceId, 'm1')
  assert.deepEqual(a.texts?.map((t) => t.id), ['P0', 'T1'])
  assert.equal(setScenePanels(a, s.id, null), true)
  assert.equal(a.scenes[0].panels.length, 0)
  assert.deepEqual(a.scenes[0].layout, { kind: 'custom', rects: [] })
  // Generated scenes are left alone.
  assert.equal(setScenePanels(a, a.scenes[1].id, null), false)
})

test('inserted-scene fields (template, inherit, owner) survive saving, normalizing and regenerating', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const s = insertScene(a, 0, { duration: 3, color: '#000000', template: 'intro', inherit: true }, FPS)
  s.card!.owner = { by: 'app', entitlement: 'free', lock: ['remove'] }
  const saved = JSON.parse(JSON.stringify({ ...p, arrangement: a }))
  const back = normalizeProject(saved)
  assert.deepEqual(back.arrangement.scenes[0].card, { color: '#000000', template: 'intro', inherit: true, owner: { by: 'app', entitlement: 'free', lock: ['remove'] } })
  const again = generateArrangement(back)
  assert.deepEqual(again.scenes[0].card, back.arrangement.scenes[0].card)
})
