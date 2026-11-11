import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import {
  nextStepInputFromProject,
  projectNextStep,
  uncoveredRanges,
  unfinishedCompLanes,
  UP_TO_DATE_LABEL
} from '../src/shared/projectNextStep'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const FPS = 30

function media(n: number, w = 1920, h = 1080): MediaItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image' as const,
    naturalDuration: null,
    width: w,
    height: h,
    durationOverride: 2,
    filter: 'inherit' as const,
    panels: []
  }))
}

function baseProject(over: Partial<Project> = {}): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, ...(over.render ?? {}) }
  const m = over.media ?? media(6)
  const panels = over.panels ?? normalizePanels([], render.layout)
  const seed = over.seed ?? 7
  const arrangement = over.arrangement ?? generateArrangement({ media: m, audio: [], render, panels, seed })
  return {
    version: 4,
    media: m,
    audio: over.audio ?? [],
    render,
    panels,
    seed,
    arrangement,
    layerMedia: over.layerMedia,
    music: over.music
  }
}

test('uncoveredRanges: empty cover is one full gap; full cover is none', () => {
  assert.deepEqual(uncoveredRanges([], 10), [[0, 10]])
  assert.deepEqual(uncoveredRanges([[0, 10]], 10), [])
  assert.deepEqual(uncoveredRanges([[0, 3], [7, 10]], 10), [[3, 7]])
})

test('unfinishedCompLanes: takes without painted regions need a finish step', () => {
  const music = {
    tracks: [{ id: 't-vox', name: 'Vox' }, { id: 't-drums', name: 'Drums' }],
    takes: [
      { id: 'tk1', sourceId: 's1', sourceStart: 0, start: 0, length: 1000 },
      { id: 'tk2', sourceId: 's1', sourceStart: 0, start: 0, length: 1000 }
    ],
    takeLanes: [
      { id: 'lane-vox', trackId: 't-vox', takeIds: ['tk1', 'tk2'] },
      { id: 'lane-drums', trackId: 't-drums', takeIds: ['tk1'] }
    ],
    comps: [{ id: 'c-drums', trackId: 't-drums', regions: [{ takeId: 'tk1', start: 0, end: 500 }], fadeLength: 0, fadeCurve: 'linear' as const }]
  }
  assert.deepEqual(unfinishedCompLanes(music), [{ trackId: 't-vox', trackName: 'Vox' }])
  assert.equal(projectNextStep({ music }).label, 'finish Vox comp')
  assert.equal(projectNextStep({ music }).kind, 'comp')
})

test('coverage gaps: square media in contain mode reports gaps', () => {
  const p = baseProject({
    media: media(6, 1000, 1000),
    render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, fitMode: 'contain' }
  })
  // Rebuild arrangement with the contain render + square media.
  const panels = normalizePanels([], p.render.layout)
  const arrangement = generateArrangement({ media: p.media, audio: [], render: p.render, panels, seed: 7 })
  const step = projectNextStep({
    arrangement,
    media: p.media,
    panels,
    render: p.render
  })
  assert.equal(step.kind, 'coverage')
  assert.match(step.label, /gap/)
})

test('unrendered exports and pending suggestions', () => {
  assert.equal(
    projectNextStep({ unfinishedExports: [{ id: 'j1', status: 'running' }] }).label,
    'export unfinished'
  )
  assert.equal(
    projectNextStep({ unfinishedExports: [{ status: 'queued' }, { status: 'paused' }] }).label,
    '2 exports unfinished'
  )
  assert.equal(projectNextStep({ pendingSuggestions: 1 }).label, '1 pending suggestion')
  assert.equal(projectNextStep({ pendingSuggestions: 3 }).label, '3 pending suggestions')
  // Finished jobs do not invent work.
  assert.equal(projectNextStep({ unfinishedExports: [{ status: 'done' }] }).label, UP_TO_DATE_LABEL)
})

test('missing media wins over comps; empty input is Up to date', () => {
  const step = projectNextStep({
    media: [{ ...media(1)[0], missing: true }],
    music: {
      tracks: [{ id: 't1', name: 'Vox' }],
      takes: [{ id: 'tk1', sourceId: 's1', sourceStart: 0, start: 0, length: 100 }],
      takeLanes: [{ id: 'l1', trackId: 't1', takeIds: ['tk1'] }],
      comps: []
    }
  })
  assert.equal(step.kind, 'missing-media')
  assert.equal(step.label, '1 missing media')
  assert.equal(projectNextStep({}).label, UP_TO_DATE_LABEL)
  assert.equal(projectNextStep({ music: { tracks: [], takes: [], takeLanes: [], comps: [] } }).label, UP_TO_DATE_LABEL)
})

test('nextStepInputFromProject reads music comps from opaque music section', () => {
  const p = baseProject({
    music: {
      tracks: [{ id: 't-vox', name: 'Vox', type: 'audio', gainDb: 0, pan: 0, mute: false, solo: false }],
      takes: [{ id: 'tk1', sourceId: 's1', sourceStart: 0, start: 0, length: 100 }],
      takeLanes: [{ id: 'l1', trackId: 't-vox', takeIds: ['tk1'] }],
      comps: []
    }
  })
  const input = nextStepInputFromProject(p, { name: 'Sunset Session' })
  assert.equal(projectNextStep(input).label, 'finish Vox comp')
})
