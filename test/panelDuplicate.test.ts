import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { rawRects } from '../src/shared/montage/layoutEdit'
import type { Arrangement } from '../src/shared/montage/model'
import { duplicatePanel, duplicateRefusal } from '../src/shared/montage/panelDuplicate'
import { setPanelName } from '../src/shared/montage/panelName'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number, panels: number[]): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels })

function project(layout = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout }
  const media = Array.from({ length: layout * 2 }, (_, i) => item(i, [i % layout]))
  const r = { media, audio: [], render, panels: normalizePanels([], layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const arr = (p: Project): Arrangement => p.arrangement as unknown as Arrangement

test('duplicate: panel N+1 with the settings, name, media and clips of the original', () => {
  const p0 = produce(project(), (d) => {
    setPanelName(d as Project, 1, 'Wide')
    d.panels[1].flip = 'h'
  })
  const p = produce(p0, (d) => void duplicatePanel(d as Project, 1))
  assert.equal(p.render.layout, 5)
  assert.equal(p.panels[4].name, 'Wide copy')
  assert.equal(p.panels[4].flip, 'h')
  assert.equal(p.panels[1].name, 'Wide')
  assert.deepEqual(p.media.filter((m) => m.panels.includes(4)).map((m) => m.id), p.media.filter((m) => m.panels.includes(1)).map((m) => m.id))
  assert.equal(p.media.filter((m) => m.panels.includes(1)).every((m) => m.panels.includes(4)), true)
  const [W, H] = [1920, 1080]
  for (const s of arr(p).scenes) {
    const src = s.panels.find((q) => q.index === 1)!
    const dup = s.panels.find((q) => q.index === 4)!
    assert.equal(dup.id, 'p5')
    assert.equal(dup.clips.length, src.clips.length)
    assert.deepEqual(dup.clips.map((c) => c.sourceId), src.clips.map((c) => c.sourceId))
    assert.ok(dup.clips.every((c, i) => c.id === `p5.${i + 1}`))
    assert.equal(s.panels.length, 5)
    assert.equal(rawRects(s.layout, W, H).length >= 5, true)
  }
  assert.equal(arr(p).edited, true)
})

test('duplicate: a custom layout gets the copy offset from the original; one undo step (original project unchanged)', () => {
  const p0 = produce(project(), (d) => {
    const s = arr(d as Project).scenes[0]
    s.layout = { kind: 'custom', rects: [{ x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }] }
  })
  const p = produce(p0, (d) => void duplicatePanel(d as Project, 0))
  const r = rawRects(arr(p).scenes[0].layout, 1920, 1080)
  assert.equal(r.length, 5)
  assert.ok(r[4].x > r[0].x && r[4].y > r[0].y)
  assert.equal(r[4].w, r[0].w)
  assert.ok(r[4].x + r[4].w <= 1920 && r[4].y + r[4].h <= 1080)
  assert.equal(p0.render.layout, 4)
})

test('duplicate: copies do not share objects or link ids; survives save and load', () => {
  const p = produce(project(), (d) => void duplicatePanel(d as Project, 2))
  const s = arr(p).scenes[0]
  const src = s.panels.find((q) => q.index === 2)!
  const dup = s.panels.find((q) => q.index === 4)!
  assert.notEqual(src.clips, dup.clips)
  assert.equal(dup.link, undefined)
  const loaded = JSON.parse(JSON.stringify(p)) as Project
  assert.equal(arr(loaded).scenes[0].panels.length, 5)
  assert.equal(loaded.panels[4].name, 'Panel 3 copy')
})

test('duplicate: refusals', () => {
  const p = project()
  assert.equal(duplicateRefusal(p, 1), null)
  assert.match(duplicateRefusal(p, 9) ?? '', /not there/)
  const big = produce(p, (d) => {
    d.render.layout = 64
  })
  assert.match(duplicateRefusal(big, 1) ?? '', /at most 64/)
  const auto = produce(p, (d) => {
    d.render.autoLayout = { enabled: true } as never
  })
  assert.match(duplicateRefusal(auto, 1) ?? '', /Automatic/)
})
