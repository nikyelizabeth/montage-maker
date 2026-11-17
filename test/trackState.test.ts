/**
 * TL-track-state fixture assertions (see docs/spec/2026-11-16-track-state-plan.md §4).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audioEvents } from '../src/shared/montage/audio'
import { sceneTimeline } from '../src/shared/montage/generate'
import {
  arrangementUsesLaneLock,
  LANE_LOCK_FEATURE,
  lockRefusalForPanel,
  lockRefusalForMusic,
  setLaneLocked
} from '../src/shared/montage/laneLock'
import { deriveRequires, KNOWN_FEATURES, normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { isHidden, shownLanes } from '../src/shared/montage/panelOpacity'
import {
  anyPictureSolo,
  arrangementUsesTrackState,
  effectiveLaneOpacity,
  musicEditRefusal,
  panelPictureShown,
  setLaneColor,
  setLaneHidden,
  TRACK_STATE_FEATURE
} from '../src/shared/montage/trackState'
import { opByName } from '../src/shared/oplayer/defs'
import type { Lane } from '../src/shared/timeline'
import { parseTimelineView } from '../src/shared/timelineView'
import { DEFAULT_AUDIO_MIX, DEFAULT_RENDER_SETTINGS, type MediaItem, type PanelConfig, type Project } from '../src/shared/types'

const FPS = 30

const video = (id: string, natural = 10): MediaItem => ({
  id,
  path: `C:/lib/${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: natural,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  hasAudio: true
})

function panel(id: string, clips: ClipInstance[], extra: Partial<ScenePanel> = {}): ScenePanel {
  let t = 0
  for (const c of clips) {
    c.start = t
    t += c.duration
  }
  return {
    id,
    index: 0,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length: t,
    clips,
    itemCount: clips.filter((c) => c.sourceId).length,
    passLength: t,
    ...extra
  }
}

function arrangement(panels: ScenePanel[], duration = 4): Arrangement {
  for (const p of panels) {
    let t = 0
    for (const c of p.clips) {
      c.start = t
      t += c.duration
    }
    p.length = t
    p.passLength = t
  }
  return {
    scenes: [
      {
        id: 's1',
        start: 0,
        duration,
        panels,
        layout: { kind: 'auto-grid', count: 1 }
      }
    ],
    duration,
    mediaDuration: duration,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'track-state-test',
    edited: true
  }
}

const clip = (id: string, sourceId: string | null, duration: number): ClipInstance => ({
  id,
  sourceId,
  start: 0,
  duration,
  hold: 0,
  filter: 'none'
})

const blankPanel = (): PanelConfig => ({
  source: 'auto',
  mirrorOf: -1,
  flip: 'none',
  photoDuration: null,
  gifUseNatural: null,
  gifDuration: null,
  videoUseNatural: null,
  videoDuration: null,
  offset: 0,
  shuffle: false
})

function projectOf(a: Arrangement, panels: PanelConfig[] = [blankPanel()]): Project {
  return {
    version: 4,
    name: 'track-state',
    seed: 1,
    media: [video('old', 10)],
    audio: [],
    panels,
    render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false } },
    arrangement: a
  } as unknown as Project
}

test('A1: old project without hide/colour/lock keeps fields absent; no track-state require yet', () => {
  const raw = {
    version: 4,
    name: 'old',
    seed: 0,
    media: [],
    audio: [],
    panels: [],
    render: { ...DEFAULT_RENDER_SETTINGS },
    arrangement: arrangement([panel('p1', [clip('c1', 'old', 2)])], 2)
  }
  const p = normalizeProject(raw)
  const sp = p.arrangement.scenes[0].panels[0]
  assert.equal(sp.locked, undefined)
  assert.equal(sp.hidden, undefined)
  assert.equal(sp.color, undefined)
  assert.equal(p.arrangement.musicLocked, undefined)
  assert.equal(p.arrangement.musicHidden, undefined)
  assert.equal(p.arrangement.musicColor, undefined)
  const req = deriveRequires(p)
  assert.ok(!req.includes(TRACK_STATE_FEATURE))
  assert.ok(!req.includes(LANE_LOCK_FEATURE))
})

test('audit: lane lock + music lock helpers and ops still present (CE-sync-lock regression)', () => {
  assert.ok(KNOWN_FEATURES.includes(LANE_LOCK_FEATURE))
  assert.ok(KNOWN_FEATURES.includes(TRACK_STATE_FEATURE))
  assert.ok(opByName('lane.lock'))
  assert.ok(opByName('lane.syncLock'))
  assert.ok(opByName('lane.hide'))
  assert.ok(opByName('lane.color'))
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)], { locked: true })])
  assert.match(lockRefusalForPanel(a.scenes[0].panels[0])!, /locked/i)
  setLaneLocked(a, { lane: 'music' }, true)
  assert.match(lockRefusalForMusic(a)!, /Music is locked/)
  assert.equal(arrangementUsesLaneLock(a), true)
})

test('audit: view-only hiddenRows do not imply ScenePanel opacity hide', () => {
  const v = parseTimelineView({ hiddenRows: [0, 2] })
  assert.ok(v)
  assert.deepEqual(v.hiddenRows, [0, 2])
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)])])
  assert.equal(isHidden(a.scenes[0].panels[0]), false)
  const lanes: Lane[] = [
    { panel: 0, mirrorOf: null, offset: 0, flip: 'none', clips: [], length: 2, itemCount: 1, passLength: 2 }
  ]
  assert.equal(shownLanes(lanes, [{}]).lanes.length, 1)
})

test('A2: setLaneHidden / setLaneColor omit defaults; deriveRequires stamps track-state', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)])])
  setLaneHidden(a, { sceneId: 's1', panelId: 'p1' }, true)
  setLaneColor(a, { sceneId: 's1', panelId: 'p1' }, '#aabbcc')
  assert.equal(a.scenes[0].panels[0].hidden, true)
  assert.equal(a.scenes[0].panels[0].color, '#aabbcc')
  assert.ok(arrangementUsesTrackState(a))
  assert.ok(deriveRequires({ arrangement: a }).includes(TRACK_STATE_FEATURE))
  setLaneHidden(a, { sceneId: 's1', panelId: 'p1' }, false)
  setLaneColor(a, { sceneId: 's1', panelId: 'p1' }, null)
  assert.equal(a.scenes[0].panels[0].hidden, undefined)
  assert.equal(a.scenes[0].panels[0].color, undefined)
  setLaneColor(a, { lane: 'music' }, '#112233')
  setLaneHidden(a, { lane: 'music' }, true)
  assert.equal(a.musicColor, '#112233')
  assert.equal(a.musicHidden, true)
})

test('A3: locked panel refuses clip.add, clip.move dest, panel.setEdges, panel.setBackground', () => {
  const a = arrangement(
    [
      panel('p1', [clip('c1', 'old', 2)], { index: 0, locked: true }),
      panel('p2', [clip('c2', 'old', 2)], { index: 1 })
    ],
    2
  )
  a.scenes[0].layout = { kind: 'auto-grid', count: 2 }
  const p = projectOf(a, [blankPanel(), blankPanel()])
  const ctx = { mediaItem: () => null, lib: () => null, allowProtected: false } as never
  const edges = opByName('panel.setEdges')!
  assert.match(edges.check!(p, { scene: 's1', panel: 'p1', borderW: 2 }, ctx) ?? '', /locked/i)
  const bg = opByName('panel.setBackground')!
  assert.match(bg.check!(p, { scene: 's1', panel: 'p1', kind: 'color', color: '#ff0000' }, ctx) ?? '', /locked/i)
  const move = opByName('clip.move')!
  assert.match(
    move.check!(p, { refs: [{ scene: 's1', panel: 'p2', clip: 'c2' }], scene: 's1', panel: 'p1' }, ctx) ?? '',
    /locked/i
  )
  const add = opByName('clip.add')!
  assert.match(add.check!(p, { scene: 's1', panel: 'p1', asset: 'x', seconds: 1 }, ctx) ?? '', /locked/i)
})

test('A4: musicLocked → musicEditRefusal; unlock clears', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)])])
  assert.equal(musicEditRefusal(a), null)
  setLaneLocked(a, { lane: 'music' }, true)
  assert.match(musicEditRefusal(a)!, /Music is locked/)
  setLaneLocked(a, { lane: 'music' }, false)
  assert.equal(musicEditRefusal(a), null)
})

test('A5: panel mute skips audio and suppresses picture when panels passed to sceneTimeline', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)], { index: 0 })])
  const muted = projectOf(a, [{ ...blankPanel(), mute: true }])
  const open = projectOf(a, [blankPanel()])
  assert.equal(audioEvents(muted, a).filter((e) => e.channel.startsWith('panel:')).length, 0)
  assert.ok(audioEvents(open, a).some((e) => e.channel.startsWith('panel:')))
  assert.equal(panelPictureShown(a.scenes[0].panels[0], { mute: true }), false)
  assert.deepEqual(effectiveLaneOpacity(a.scenes[0].panels[0], { mute: true }), { opacity: 0 })
  const tl = sceneTimeline(a, muted.media, 0, muted.panels)
  assert.equal(tl.lanes[0].opacity, 0)
  assert.equal(shownLanes(tl.lanes, [{}]).lanes.length, 0)
})

test('A6: picture solo — only soloed panel remains in shown lanes', () => {
  const a = arrangement(
    [
      panel('p1', [clip('c1', 'old', 2)], { index: 0 }),
      panel('p2', [clip('c2', 'old', 2)], { index: 1 })
    ],
    2
  )
  a.scenes[0].layout = { kind: 'auto-grid', count: 2 }
  const panels = [blankPanel(), { ...blankPanel(), solo: true }]
  assert.equal(anyPictureSolo(panels), true)
  const tl = sceneTimeline(a, [video('old')], 0, panels)
  assert.equal(tl.lanes[0].opacity, 0)
  assert.equal(tl.lanes[1].opacity, undefined)
  const shown = shownLanes(tl.lanes, [{}, {}])
  assert.equal(shown.lanes.length, 1)
  assert.equal(shown.lanes[0].panel, 1)
  const soloProj = projectOf(a, panels)
  const ev = audioEvents(soloProj, a).filter((e) => e.channel.startsWith('panel:'))
  assert.ok(ev.every((e) => e.channel === 'panel:1'))
})

test('A7: ScenePanel.hidden omits picture; timelineView.hiddenRows alone does not', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)], { index: 0, hidden: true })])
  assert.equal(isHidden(a.scenes[0].panels[0]), true)
  const tl = sceneTimeline(a, [video('old')], 0)
  assert.equal(tl.lanes[0].opacity, 0)
  assert.equal(shownLanes(tl.lanes, [{}]).lanes.length, 0)
  const open = arrangement([panel('p1', [clip('c1', 'old', 2)])])
  const v = parseTimelineView({ hiddenRows: [0] })
  assert.ok(v?.hiddenRows.includes(0))
  assert.equal(isHidden(open.scenes[0].panels[0]), false)
  assert.equal(shownLanes(sceneTimeline(open, [video('old')], 0).lanes, [{}]).lanes.length, 1)
})

test('A8: save/reopen keeps hide + colour; unmute path restores picture helper', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)], { hidden: true, color: '#abcdef' })])
  a.musicHidden = true
  a.musicColor = '#010203'
  const raw = {
    version: 4,
    name: 'round',
    seed: 1,
    media: [],
    audio: [],
    panels: [],
    render: { ...DEFAULT_RENDER_SETTINGS },
    arrangement: a
  }
  const p = normalizeProject(raw)
  assert.equal(p.arrangement.scenes[0].panels[0].hidden, true)
  assert.equal(p.arrangement.scenes[0].panels[0].color, '#abcdef')
  assert.equal(p.arrangement.musicHidden, true)
  assert.equal(p.arrangement.musicColor, '#010203')
  assert.ok(deriveRequires(p).includes(TRACK_STATE_FEATURE))
  const sp = p.arrangement.scenes[0].panels[0]
  delete sp.hidden
  assert.equal(panelPictureShown(sp, { mute: false }), true)
  assert.equal(panelPictureShown(sp, { mute: true }), false)
})

test('musicHidden silences music events like mute', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)])])
  a.music = [{ id: 'm0', sourceId: 't0', in: 0, duration: 4 }]
  a.musicHidden = true
  const p = projectOf(a)
  p.audio = [{ id: 't0', path: 'C:/t.mp3', name: 't', duration: 10 }]
  p.render = { ...p.render, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: true, musicMute: false } }
  assert.equal(audioEvents(p, a).filter((e) => e.channel === 'music').length, 0)
})
