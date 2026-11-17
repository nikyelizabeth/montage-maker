import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { test } from 'node:test'
import { produce } from 'immer'
import { allRefs, refKey } from '../src/shared/montage/edit'
import {
  buildEditIndex,
  clipHasEffects,
  clipProgramIn,
  editIndexCsv,
  filterEditIndex,
  markersOverlapping,
  sortEditIndex,
  type EditIndexRow
} from '../src/shared/montage/editIndex'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, ClipInstance, Scene, ScenePanel } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const video = (i: number): MediaItem =>
  ({
    id: `m${i}`,
    path: `C:/lib/${i}.mp4`,
    name: `clip-${i}.mp4`,
    title: `Shot ${i}`,
    kind: 'video',
    naturalDuration: 30,
    hasAudio: true,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    assetId: `a${i}`
  }) as MediaItem

function project(nMedia = 4): Project {
  const media = Array.from({ length: nMedia }, (_, i) => video(i))
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 2, sceneLength: 4 }
  }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

function hugeArrangement(clipCount: number): Arrangement {
  const clipsPerScene = 50
  const scenes: Scene[] = []
  let t = 0
  let left = clipCount
  let n = 0
  while (left > 0) {
    const take = Math.min(clipsPerScene, left)
    const clips: ClipInstance[] = []
    for (let i = 0; i < take; i++) {
      clips.push({
        id: `c${n}`,
        sourceId: `m${n % 8}`,
        start: i * 2,
        duration: 2,
        hold: 0,
        filter: 'none',
        ...(n % 17 === 0 ? { disabled: true } : {}),
        ...(n % 23 === 0 ? { speed: 2 } : {}),
        ...(n % 29 === 0 ? { effects: { filter: { mode: 'off' } } } : {})
      })
      n++
    }
    const panel: ScenePanel = {
      id: `p${scenes.length}`,
      index: 0,
      mirrorOf: null,
      flip: 'none',
      offset: 0,
      length: take * 2,
      clips,
      itemCount: take,
      passLength: take * 2
    }
    scenes.push({
      id: `s${scenes.length}`,
      start: t,
      duration: take * 2,
      layout: { kind: 'grid', cols: 1, rows: 1 },
      panels: [panel]
    })
    t += take * 2
    left -= take
  }
  return {
    scenes,
    duration: t,
    mediaDuration: t,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'test',
    edited: true,
    markers: [
      { id: 'mk1', t: 1, name: 'Intro', color: '#f00' },
      { id: 'mk2', t: 10, end: 12, name: 'Range', color: '#0f0' }
    ]
  }
}

test('buildEditIndex: stable allRefs order, fields, markers overlap, disabled/effects', () => {
  const p = project()
  const refs = allRefs(p.arrangement)
  assert.ok(refs.length >= 2)
  const first = locateFirst(p.arrangement, refs[0])
  first.clip.disabled = true
  first.clip.effects = { filter: { mode: 'off' } }
  p.arrangement.markers = [
    { id: 'a', t: clipProgramIn(first.scene, first.panel, first.clip) + 0.1, name: 'Hit', color: '#fff' }
  ]
  const rows = buildEditIndex({ arrangement: p.arrangement, media: p.media, panels: p.panels })
  assert.equal(rows.length, refs.length)
  assert.deepEqual(
    rows.map((r) => r.id),
    refs.map((r) => refKey(r))
  )
  const row0 = rows[0]
  assert.equal(row0.disabled, true)
  assert.equal(row0.hasEffects, true)
  assert.ok(row0.markerCount >= 1)
  assert.ok(row0.markerNames.includes('Hit'))
  assert.ok(row0.sourceName.includes('Shot') || row0.sourceName.length > 0)
  assert.equal(row0.programOut, row0.programIn + row0.duration)
})

function locateFirst(a: Arrangement, ref: { scene: string; panel: string; clip: string }): {
  scene: Scene
  panel: ScenePanel
  clip: ClipInstance
} {
  const scene = a.scenes.find((s) => s.id === ref.scene)!
  const panel = scene.panels.find((p) => p.id === ref.panel)!
  const clip = panel.clips.find((c) => c.id === ref.clip)!
  return { scene, panel, clip }
}

test('clipHasEffects and markersOverlapping edge cases', () => {
  assert.equal(clipHasEffects({} as ClipInstance), false)
  assert.equal(clipHasEffects({ effects: { filter: { mode: 'off' } } } as ClipInstance), true)
  assert.equal(clipHasEffects({ look: [{ name: 'none' }] } as unknown as ClipInstance), true)
  const marks = [
    { id: '1', t: 5, name: 'A', color: '#0' },
    { id: '2', t: 8, end: 10, name: 'B', color: '#0' },
    { id: '3', t: 12, name: 'C', color: '#0' }
  ]
  assert.deepEqual(
    markersOverlapping(marks, 0, 5).map((m) => m.id),
    []
  )
  assert.deepEqual(
    markersOverlapping(marks, 5, 8).map((m) => m.id),
    ['1']
  )
  assert.deepEqual(
    markersOverlapping(marks, 7, 9).map((m) => m.id),
    ['2']
  )
})

test('filter + sort are stable and case-insensitive', () => {
  const p = project()
  const rows = buildEditIndex({ arrangement: p.arrangement, media: p.media, panels: p.panels })
  const filtered = filterEditIndex(rows, 'SHOT')
  assert.ok(filtered.length > 0)
  assert.ok(filtered.every((r) => /shot/i.test(r.sourceName) || /shot/i.test(r.sceneName)))
  const byDur = sortEditIndex(rows, 'duration', 'desc')
  for (let i = 1; i < byDur.length; i++) {
    assert.ok(byDur[i - 1].duration >= byDur[i].duration)
  }
  const byIn = sortEditIndex(rows, 'programIn', 'asc')
  for (let i = 1; i < byIn.length; i++) {
    assert.ok(byIn[i - 1].programIn <= byIn[i].programIn)
  }
})

test('editIndexCsv uses markers-style escaping and CRLF', () => {
  const rows: EditIndexRow[] = [
    {
      id: 's/p/c',
      ref: { scene: 's', panel: 'p', clip: 'c' },
      sceneId: 's',
      sceneName: 'Scene 1',
      sceneIndex: 0,
      laneId: 'p',
      laneLabel: 'Main',
      laneIndex: 0,
      programIn: 1.5,
      programOut: 3.5,
      duration: 2,
      sourceId: 'm0',
      sourceName: '=Danger, "quoted"',
      speed: 1,
      reverse: false,
      freeze: false,
      hasEffects: true,
      disabled: true,
      markerCount: 1,
      markerNames: ['Intro']
    }
  ]
  const csv = editIndexCsv(rows)
  assert.match(csv, /\r\n/)
  assert.match(csv, /Scene,Lane,In \(s\)/)
  assert.match(csv, /'=Danger/)
  assert.match(csv, /yes,yes,Intro/)
})

test('2,000 clips: buildEditIndex timing within UX-9 measure (quote ms)', () => {
  const a = hugeArrangement(2000)
  assert.equal(allRefs(a).length, 2000)
  const media = Array.from({ length: 8 }, (_, i) => video(i))
  const t0 = performance.now()
  const rows = buildEditIndex({ arrangement: a, media })
  const ms = performance.now() - t0
  assert.equal(rows.length, 2000)
  assert.ok(rows[0].id)
  assert.ok(rows.some((r) => r.disabled))
  assert.ok(rows.some((r) => r.hasEffects))
  // UX-9: measure and quote; keep a soft ceiling so a real regression fails (2s is generous for pure build).
  assert.ok(ms < 2000, `buildEditIndex(2000) took ${ms.toFixed(1)} ms`)
  console.log(`UX-9 edit-index build 2000 clips: ${ms.toFixed(2)} ms`)
  const t1 = performance.now()
  const filtered = filterEditIndex(rows, 'shot')
  const sorted = sortEditIndex(filtered, 'programIn')
  const filterMs = performance.now() - t1
  assert.ok(sorted.length >= 0)
  console.log(`UX-9 edit-index filter+sort 2000 clips: ${filterMs.toFixed(2)} ms (matched ${sorted.length})`)
  assert.ok(filterMs < 500, `filter+sort took ${filterMs.toFixed(1)} ms`)
})

test('mirrors skipped; black filler named Black', () => {
  const p = project()
  const a = produce(p.arrangement, (draft) => {
    const scene = draft.scenes[0]
    const src = scene.panels.find((x) => x.mirrorOf === null) ?? scene.panels[0]
    scene.panels.push({
      id: 'mirror',
      index: src.index,
      mirrorOf: src.index,
      flip: 'none',
      offset: src.offset,
      length: 0,
      clips: [{ id: 'ghost', sourceId: 'm0', start: 0, duration: 1, hold: 0, filter: 'none' }],
      itemCount: 0,
      passLength: 0
    })
    src.clips.push({ id: 'blk', sourceId: null, start: 99, duration: 1, hold: 0, filter: 'none' })
  })
  const rows = buildEditIndex({ arrangement: a, media: p.media, panels: p.panels })
  assert.ok(!rows.some((r) => r.laneId === 'mirror'))
  const black = rows.find((r) => r.ref.clip === 'blk')
  assert.ok(black)
  assert.equal(black!.sourceName, 'Black')
})
