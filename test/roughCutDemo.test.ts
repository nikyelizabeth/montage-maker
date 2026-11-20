import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { allRefs, locate, type ClipRef } from '../src/shared/montage/edit'
import { editInsert, inferPoints } from '../src/shared/montage/pointEdit'
import { slipTrim } from '../src/shared/montage/trim'
import { setClipJL } from '../src/shared/montage/jl'
import { audioEvents } from '../src/shared/montage/audio'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

// CE-help-demo-i18n checkpoint 2: fixture walk for the "Edit a rough cut with the keyboard"
// tutorial. The steps run on the same model functions the keyboard commands call
// (3-point insert, slip trim, J cut). Media is synthetic and nothing is read from disk.
const FPS = 30
const SOURCE_SECONDS = 30

const clipMedia = (i: number): MediaItem =>
  ({
    id: `demo${i}`,
    path: `demo-media/rough-cut-${i}.mp4`,
    name: `Rough cut take ${i}`,
    kind: 'video',
    naturalDuration: SOURCE_SECONDS,
    hasAudio: true,
    width: 1280,
    height: 720,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    assetId: `demo-asset-${i}`,
  }) as MediaItem

function roughCutProject(): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: FPS,
    audioFadeOut: 0,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 },
  }
  const r = { media: [clipMedia(1), clipMedia(2)], audio: [], render, panels: normalizePanels([], render.layout), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const mediaById = (p: Project) => (id: string | null | undefined) => p.media.find((m) => m.id === id)

// Mark source 5 s to 9 s and timeline 2 s to 6 s (the picture lands after the first clip's start,
// so a J cut has room to start its sound before the picture).
const MARKS = { srcIn: 5, srcOut: 9, timelineIn: 2 }

test('demo project is deterministic and has a first clip on the lane to edit', () => {
  const a = roughCutProject()
  const b = roughCutProject()
  assert.equal(JSON.stringify(a.arrangement), JSON.stringify(b.arrangement))
  assert.ok(allRefs(a.arrangement).length >= 1)
})

test('step 1, three-point insert: mark source 5 s to 9 s and timeline 2 s, the fourth point is inferred', () => {
  const p = roughCutProject()
  const pts = inferPoints(MARKS, FPS)
  assert.ok(pts.ok, 'three marks are enough')
  if (!pts.ok) return
  assert.equal(pts.result.timelineOut, 6)
  const scene = p.arrangement.scenes[0]!
  const panel = scene.panels[0]!
  const r = editInsert(p.arrangement, { sceneId: scene.id, panelId: panel.id, media: clipMedia(2), points: pts.result }, FPS)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (!r.ok) return
  assert.equal(r.result.refs.length, 1)
  const placed = locate(p.arrangement, r.result.refs[0]!)
  assert.ok(placed, 'inserted clip is on the arrangement')
  assert.ok(Math.abs(placed!.clip.duration - 4) < 1e-6, 'inserted clip keeps the 4 s span')
})

test('step 2, trim: slip the inserted clip by half a second inside its source', () => {
  const p = roughCutProject()
  const scene = p.arrangement.scenes[0]!
  const panel = scene.panels[0]!
  const pts = inferPoints(MARKS, FPS)
  assert.ok(pts.ok)
  if (!pts.ok) return
  const r = editInsert(p.arrangement, { sceneId: scene.id, panelId: panel.id, media: clipMedia(2), points: pts.result }, FPS)
  assert.ok(r.ok)
  if (!r.ok) return
  const ref: ClipRef = r.result.refs[0]!
  const before = locate(p.arrangement, ref)!.clip.in ?? 0
  const t = slipTrim(p.arrangement, ref, 0.5, FPS, mediaById(p))
  assert.ok(t.ok, t.ok ? '' : (t.report.reason ?? 'slip refused'))
  // Slip right (+) moves the picture to an earlier part of the source (see trim.ts slipTrim).
  const after = locate(p.arrangement, ref)
  assert.ok(after, 'clip still on the lane')
  assert.ok(Math.abs((after.clip.in ?? 0) - (before - 0.5)) < 1e-6)
  assert.ok(Math.abs(after.clip.duration - 4) < 1e-6, 'slip keeps the 4 s span')
})

test('step 3, J cut: sound starts 0.5 s before the picture and the picture does not move', () => {
  // Second clip of the lane: it starts after the first, so the sound has room to lead the picture.
  const p = roughCutProject()
  const ref = allRefs(p.arrangement)[1]!
  const clip = locate(p.arrangement, ref)!.clip
  clip.in = 5 // a J cut reads source before the in-point, so the in-point must not be at the source start
  const key = `:${clip.id}`
  const base = audioEvents(p, p.arrangement).find((e) => e.key.endsWith(key))
  assert.ok(base, 'the clip has a sound event to lead')
  const got = setClipJL(clip, { audioIn: 0.5 }, SOURCE_SECONDS)
  assert.equal(got.audioIn, 0.5)
  const e = audioEvents(p, p.arrangement).find((x) => x.key.endsWith(key))!
  assert.ok(Math.abs(e.at - (base.at - 0.5)) < 1e-9, 'sound starts earlier')
  assert.ok(Math.abs(e.at + e.duration - (base.at + base.duration)) < 1e-9, 'sound ends where it did')
})
