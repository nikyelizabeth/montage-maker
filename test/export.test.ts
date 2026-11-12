import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cleanFileName,
  DEFAULT_FORMAT,
  estimateOutputBytes,
  EXPORT_FORMATS,
  exportFormat,
  exportSuffixes,
  formatAvailability,
  formatOf,
  panelFilesProblem,
  panelProject,
  type FormatTest
} from '../src/shared/exportFormats'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import { insertCard } from '../src/shared/montage/text'
import type { Layer, Recipe, TextScript } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (id: string): MediaItem => ({
  id,
  path: `C:/m/${id}.jpg`,
  name: id,
  kind: 'image',
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

function project(over: Partial<Recipe['render']> = {}): Project {
  const media = Array.from({ length: 12 }, (_, i) => item(`m${i}`))
  const r: Recipe = {
    media,
    audio: [{ id: 'a1', path: 'C:/m/song.mp3', name: 'song', duration: 60 }] as Recipe['audio'],
    render: { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080', layout: 2, photoDuration: 2, gutter: 0, ...over },
    panels: normalizePanels([], 8),
    seed: 3
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('formats: unknown or unset ids fall back to MP4 H.264, the previous output', () => {
  assert.equal(formatOf({}).id, DEFAULT_FORMAT)
  assert.equal(exportFormat('gif').id, DEFAULT_FORMAT)
  assert.equal(formatOf({ format: 'webm-vp9' }).ext, '.webm')
  assert.deepEqual(
    EXPORT_FORMATS.map((f) => f.id),
    ['mp4-h264', 'mp4-hevc', 'mov-prores', 'mkv-h264', 'mkv-hevc', 'webm-vp9', 'mp4-av1', 'j2k-master']
  )
})

test('format is an output setting: changing it does not change the recipe hash', () => {
  const p = project()
  assert.equal(recipeHash({ ...p, render: { ...p.render, format: 'mov-prores' } }), recipeHash(p))
})

test('availability: only tested formats are offered, except MP4 H.264', () => {
  const hevc = exportFormat('mp4-hevc')
  const av1 = exportFormat('mp4-av1')
  assert.equal(formatAvailability(hevc, [], true).checking, true)
  assert.equal(formatAvailability(hevc, [], true).ok, false)
  assert.equal(formatAvailability(exportFormat('mp4-h264'), [], true).ok, true)
  const tests: FormatTest[] = [
    { id: 'mp4-hevc@cpu', format: 'mp4-hevc', encoder: 'x264', testId: null, device: 0, ok: true, ms: 900 },
    { id: 'mp4-av1@cpu', format: 'mp4-av1', encoder: 'nvenc', testId: null, device: 0, ok: false, reason: 'Needs an NVIDIA graphics card whose NVENC encoder works.' }
  ]
  assert.equal(formatAvailability(hevc, tests, false).ok, true)
  const a = formatAvailability(av1, tests, false)
  assert.equal(a.ok, false)
  assert.match(a.reason ?? '', /NVIDIA/)
})

test('size estimate grows with quality, size and length; ProRes is far larger', () => {
  const h264 = exportFormat('mp4-h264')
  const base = estimateOutputBytes(h264, 'standard', 1920, 1080, 30, 60, true)
  assert.ok(base > 5e6 && base < 100e6, `1080p minute ≈ ${base}`)
  assert.ok(estimateOutputBytes(h264, 'high', 1920, 1080, 30, 60, true) > base)
  assert.ok(estimateOutputBytes(h264, 'small', 1920, 1080, 30, 60, true) < base)
  assert.ok(estimateOutputBytes(h264, 'standard', 3840, 2160, 30, 60, true) > 3 * base)
  assert.ok(estimateOutputBytes(exportFormat('mov-prores'), 'standard', 1920, 1080, 30, 60, true) > 10 * base)
  assert.equal(estimateOutputBytes(h264, 'standard', 1920, 1080, 30, 0, true), 0)
})

test('file names: unsafe characters are replaced and reserved names avoided', () => {
  assert.equal(cleanFileName('a/b:c*?.'), 'a_b_c__')
  assert.equal(cleanFileName('  holiday  '), 'holiday')
  assert.equal(cleanFileName('CON'), 'CON_')
  assert.equal(cleanFileName('x'.repeat(300)).length, 150)
})

test('suffixes: one per file', () => {
  assert.deepEqual(exportSuffixes({ scope: 'full', name: '', collision: 'number' }, 1), [''])
  assert.deepEqual(exportSuffixes({ scope: 'full', name: '', collision: 'number' }, 3), ['_1', '_2', '_3'])
  assert.deepEqual(exportSuffixes({ scope: 'range', range: { start: 0, end: 1 }, name: '', collision: 'number' }, 3), [''])
  assert.deepEqual(
    exportSuffixes({ scope: 'panels', panels: [{ panel: 0, sound: 'both', overlays: true }, { panel: 1, sound: 'none', overlays: false }], name: '', collision: 'number' }, 1),
    ['_P1', '_P2']
  )
})

test('panel files: one panel at its own size, same timeline, chosen sound and overlays', () => {
  const p = project()
  assert.equal(panelFilesProblem(p), null)
  const scene = p.arrangement.scenes[0]
  const layer = { id: 'L1', name: 'l', target: 'panel', scene: scene.id, panel: 1, start: 0, duration: 1, x: 0, y: 0, w: 1, h: 1 } as Layer
  const frameLayer = { ...layer, id: 'L2', target: 'frame', scene: undefined, panel: undefined } as Layer
  const text = { id: 'T1', name: 't', kind: 'title', target: 'panel', scene: scene.id, panel: 1, start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [], perBlock: 2, gap: 0 } as unknown as TextScript
  const withOverlays: Project = { ...p, arrangement: { ...p.arrangement, layers: [layer, frameLayer], texts: [text] } }

  const one = panelProject(withOverlays, { panel: 1, sound: 'panel', overlays: true })
  assert.equal(one.render.resolution, '960x1080')
  assert.equal(one.render.gutter, 0)
  assert.equal(one.render.batchCount, 1)
  assert.equal(one.arrangement.duration, p.arrangement.duration)
  const s = one.arrangement.scenes[0]
  assert.equal(s.panels.length, 1)
  assert.equal(s.panels[0].index, 0)
  assert.deepEqual(s.panels[0].clips, scene.panels[1].clips)
  assert.equal(one.audio.length, 0, 'panel sound only: no music')
  assert.equal(one.panels[0].mute, false)
  assert.deepEqual(one.arrangement.layers?.map((l) => [l.id, l.panel]), [['L1', 0]])
  assert.deepEqual(one.arrangement.texts?.map((t) => [t.id, t.panel]), [['T1', 0]])

  const bare = panelProject(withOverlays, { panel: 0, sound: 'music', overlays: true })
  assert.equal(bare.audio.length, 1)
  assert.equal(bare.panels[0].mute, true)
  assert.deepEqual(bare.arrangement.layers, [], 'layers of other panels are left out')

  const none = panelProject(withOverlays, { panel: 1, sound: 'none', overlays: false })
  assert.equal(none.audio.length, 0)
  assert.equal(none.panels[0].mute, true)
  assert.deepEqual(none.arrangement.layers, [])
  assert.deepEqual(none.arrangement.texts, [])
})

test('panel files: title cards stay in place; a layout change refuses', () => {
  const p = project()
  const a = structuredClone(p.arrangement)
  insertCard(a, 0, 2, '#102030', 30)
  const withCard: Project = { ...p, arrangement: a }
  assert.equal(panelFilesProblem(withCard), null)
  const one = panelProject(withCard, { panel: 0, sound: 'both', overlays: true })
  assert.equal(one.arrangement.scenes.length, 2)
  assert.ok(one.arrangement.scenes[0].card)
  assert.equal(one.arrangement.duration, withCard.arrangement.duration)

  const twoLayouts: Project = { ...p, arrangement: { ...p.arrangement, scenes: [...p.arrangement.scenes, { ...p.arrangement.scenes[0], id: 'S2' }] } }
  assert.match(panelFilesProblem(twoLayouts) ?? '', /single layout/)
  assert.throws(() => panelProject(twoLayouts, { panel: 0, sound: 'both', overlays: true }))
})
