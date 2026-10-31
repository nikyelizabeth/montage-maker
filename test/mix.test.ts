import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  audioEvents,
  dbToGain,
  defaultMusic,
  fadeGain,
  isLegacyMix,
  musicTimeline,
  removeMusic,
  setMusicFields,
  splitMusic,
  syncMusic,
  trimMusic
} from '../src/shared/montage/audio'
import { effectiveArrangement } from '../src/shared/montage/effects'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import type { Arrangement, MusicClip, Recipe } from '../src/shared/montage/model'
import { musicPlan } from '../src/shared/montage/resolve'
import { joinAt, laneJoins, mixAt, sceneJoins, transitionSpan, trimsOf } from '../src/shared/montage/transitions'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_RENDER_SETTINGS, type AudioTrack, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

const FPS = 30

function media(n: number, kind: 'image' | 'video' = 'video'): MediaItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.${kind === 'video' ? 'mp4' : 'jpg'}`,
    name: `${i}`,
    kind,
    naturalDuration: kind === 'video' ? 4 : null,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    hasAudio: kind === 'video'
  }))
}

const tracks = (...d: number[]): AudioTrack[] => d.map((duration, i) => ({ id: `t${i}`, path: `C:/music/${i}.mp3`, name: `${i}`, duration }))

function project(over: Partial<RenderSettings> = {}, n = 4, audio: AudioTrack[] = []): Project {
  const r: Recipe = {
    media: media(n),
    audio,
    render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, videoUseNatural: true, ...over },
    panels: normalizePanels([], 64),
    seed: 3
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('transition spans are centred and at least a frame each side', () => {
  assert.equal(transitionSpan({ kind: 'cut', duration: 1 }, FPS), null)
  assert.deepEqual(transitionSpan({ kind: 'dissolve', duration: 1 }, FPS), { before: 15, after: 15 })
  assert.deepEqual(transitionSpan({ kind: 'fade', duration: 0.1 }, FPS), { before: 1, after: 2 })
  assert.deepEqual(transitionSpan({ kind: 'dissolve', duration: 0.01 }, FPS), { before: 1, after: 1 })
})

test('lane joins: touching clips join, short clips are flagged and play as cuts', () => {
  const clips = [
    { start: 0, duration: 2, hold: 0 },
    { start: 2, duration: 2, hold: 0 },
    { start: 4, duration: 0.2, hold: 0 },
    { start: 4.2, duration: 2, hold: 0 }
  ]
  const j = laneJoins(clips, FPS, { kind: 'dissolve', duration: 1 })
  assert.deepEqual(
    j.joins.map((x) => [x.index, x.at, x.before, x.after]),
    [[1, 60, 15, 15]]
  )
  // Clip 2 is 6 frames: neither the join into it (15 after) nor out of it (15 before) fits.
  assert.deepEqual(j.short, [2, 3])
  const trims = trimsOf(j.joins)
  assert.deepEqual(trims(0), { head: 0, tail: 15 })
  assert.deepEqual(trims(1), { head: 15, tail: 0 })
  assert.equal(joinAt(j.joins, 44), null)
  assert.equal(joinAt(j.joins, 45)?.index, 1)
  assert.equal(joinAt(j.joins, 74)?.index, 1)
  assert.equal(joinAt(j.joins, 75), null)
  // Per-clip override beats the default, and a cut default with no overrides costs nothing.
  const over = laneJoins([clips[0], { ...clips[1], transition: { kind: 'fade', duration: 0.5, color: '#FFFFFF' } }], FPS, { kind: 'cut', duration: 0 })
  assert.equal(over.joins[0].kind, 'fade')
  assert.equal(over.joins[0].color, '#ffffff')
  assert.equal(laneJoins(clips, FPS, { kind: 'cut', duration: 0 }).joins.length, 0)
})

test('mix weights: a dissolve rises evenly, a fade passes through full colour', () => {
  const d = { index: 1, at: 10, before: 2, after: 2, kind: 'dissolve' as const, color: '#000000' }
  assert.deepEqual([0, 1, 2, 3].map((k) => (mixAt(d, k) as { w: number }).w), [0.2, 0.4, 0.6, 0.8])
  const f = { ...d, kind: 'fade' as const }
  assert.deepEqual(mixAt(f, 1), { show: 'a', veil: 1 })
  assert.deepEqual(mixAt(f, 2), { show: 'b', veil: 1 - 1 / 3 })
  assert.deepEqual(mixAt(f, 3), { show: 'b', veil: 1 - 2 / 3 })
})

test('scene joins keep the montage length; recipe hash ignores transitions and mix', () => {
  const p = project({ autoLayout: { enabled: true, templates: ['2x1', '1x2'], minPanels: 1, maxPanels: 2, sceneLength: 3, orientation: 'any', geometry: 'changing', continueClips: false } }, 6)
  const before = p.arrangement.duration
  const sj = sceneJoins(p.arrangement, FPS, { kind: 'dissolve', duration: 0.5 })
  assert.ok(sj.joins.length >= 1)
  const q = { ...p, render: { ...p.render, transitions: { clips: { kind: 'dissolve' as const, duration: 1 }, scenes: { kind: 'fade' as const, duration: 1 } }, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false } } }
  assert.equal(recipeHash(q), recipeHash(p))
  const panels = p.panels.map((c, i) => (i === 0 ? { ...c, gain: -6, mute: true, solo: true } : c))
  assert.equal(recipeHash({ ...p, panels }), recipeHash(p))
  assert.equal(generateArrangement(q).duration, before)
})

test('default music matches the old music plan; loops cover the video', () => {
  const t = tracks(10, 5)
  const plan = musicPlan(t, true, 2, 40)
  const clips = defaultMusic(t, true, 40, 0)
  const tl = musicTimeline(clips, 0)
  assert.deepEqual(
    clips.map((c, i) => [t.findIndex((x) => x.id === c.sourceId), tl[i].start, c.duration]),
    plan.parts.map((x) => [x.track, x.start, x.length])
  )
  // With crossfades each piece starts earlier; more repeats keep the video covered.
  const xf = defaultMusic(t, true, 40, 1)
  const xtl = musicTimeline(xf, 1)
  assert.ok(xtl[xtl.length - 1].start + xf[xf.length - 1].duration >= 40)
  assert.equal(xtl[1].start, 9)
  assert.equal(xtl[1].crossfade, 1)
})

test('music events: gains multiply clip, track, music; crossfades and end fade', () => {
  const t = tracks(10, 10)
  t[1].gain = -6
  const p = project({ audioFadeOut: 2, audioMix: { ...DEFAULT_AUDIO_MIX, musicGain: -6 } }, 4, t)
  const music: MusicClip[] = [
    { id: 'a', sourceId: 't0', in: 1, duration: 6, gain: 6, fadeIn: 0.5 },
    { id: 'b', sourceId: 't1', in: 0, duration: 8, crossfade: 2 }
  ]
  const a: Arrangement = { ...p.arrangement, music }
  const ev = audioEvents(p, a).filter((e) => e.channel === 'music')
  assert.equal(ev.length, 2)
  assert.ok(Math.abs(ev[0].gain - 1) < 1e-9)
  assert.ok(Math.abs(ev[1].gain - dbToGain(-12)) < 1e-9)
  assert.equal(ev[1].at, 4)
  assert.deepEqual(ev[0].fades, [
    { type: 'in', start: 0, length: 0.5 },
    { type: 'out', start: 4, length: 2 }
  ])
  assert.equal(fadeGain(ev[0].fades, 5), 0.5)
  assert.equal(fadeGain(ev[1].fades, 1), 0.5)
  // Mute and solo.
  const muted = { ...p, render: { ...p.render, audioMix: { ...DEFAULT_AUDIO_MIX, musicMute: true } } }
  assert.equal(audioEvents(muted, a).length, 0)
})

test('video sound: off by default, panel gain/mute/solo, mirrors heard once', () => {
  const t = tracks(30)
  const p = project({}, 4, t)
  assert.ok(isLegacyMix(p, p.arrangement))
  assert.equal(audioEvents(p, p.arrangement).filter((e) => e.channel !== 'music').length, 0)
  const on = { ...p, render: { ...p.render, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false } } }
  assert.ok(!isLegacyMix(on, on.arrangement))
  const ev = audioEvents(on, on.arrangement).filter((e) => e.channel !== 'music')
  assert.ok(ev.length > 0)
  // Events cover each clip's played part exactly, back to back.
  const lane = on.arrangement.scenes[0].panels[0]
  const first = ev.filter((e) => e.channel === 'panel:0')
  assert.equal(first.length, lane.clips.length)
  first.forEach((e, i) => {
    assert.ok(Math.abs(e.at - lane.clips[i].start) < 1e-9)
    assert.equal(e.in, 0)
  })
  // Two mirrored panels: the mirror is heard once.
  const mirror = { ...on, render: { ...on.render, layout: 2 }, panels: on.panels.map((c, i) => (i === 1 ? { ...c, source: 'mirror' as const, mirrorOf: 0 } : c)) }
  const m = { ...mirror, arrangement: generateArrangement(mirror) }
  const evM = audioEvents(m, m.arrangement).filter((e) => e.channel !== 'music')
  assert.ok(evM.every((e) => e.channel === 'panel:0'))
  const both = { ...m, render: { ...m.render, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false, sharedOnce: false } } }
  assert.ok(audioEvents(both, both.arrangement).some((e) => e.channel === 'panel:1'))
  // Solo one panel: music and the other panels go quiet.
  const solo = { ...both, panels: both.panels.map((c, i) => (i === 1 ? { ...c, solo: true } : c)) }
  const evS = audioEvents(solo, solo.arrangement)
  assert.ok(evS.length > 0 && evS.every((e) => e.channel === 'panel:1'))
  // Clip transitions fade the sound out and in around the join.
  const tr = { ...on, render: { ...on.render, transitions: { clips: { kind: 'dissolve' as const, duration: 1 }, scenes: { kind: 'cut' as const, duration: 0 } } } }
  const evT = audioEvents(tr, effectiveArrangement(tr)).filter((e) => e.channel === 'panel:0')
  assert.deepEqual(evT[1].fades[0], { type: 'in', start: 0, length: 0.5 })
  assert.equal(evT[0].fades[0].type, 'out')
})

test('music edits: split keeps timing, trims stay inside the track', () => {
  const clips: MusicClip[] = [
    { id: 'm0', sourceId: 't0', in: 0, duration: 10, fadeIn: 1, fadeOut: 2 },
    { id: 'm1', sourceId: 't1', in: 0, duration: 5 }
  ]
  const s = splitMusic(clips, 0, 4)!
  assert.deepEqual(
    s.map((c) => [c.id, c.in, c.duration, c.fadeIn, c.fadeOut]),
    [
      ['m0', 0, 4, 1, undefined],
      ['m2', 4, 6, undefined, 2],
      ['m1', 0, 5, undefined, undefined]
    ]
  )
  assert.deepEqual(
    musicTimeline(s, 1).map((x) => x.start),
    [0, 4, 9]
  )
  assert.equal(splitMusic(clips, 0, 0.05), null)
  const t = trimMusic(clips, 'm0', 'start', 3, 10)
  assert.deepEqual([t[0].in, t[0].duration], [3, 7])
  assert.deepEqual(trimMusic(clips, 'm0', 'end', 5, 10)[0].duration, 10)
  assert.deepEqual(trimMusic(clips, 'm0', 'start', -5, 10)[0].in, 0)
  assert.deepEqual(removeMusic(clips, 'm0').map((c) => c.id), ['m1'])
  assert.equal(setMusicFields(clips, 'm0', { fadeIn: undefined })[0].fadeIn, undefined)
})

test('edited music follows the track list and survives regenerating', () => {
  const t = tracks(10, 5)
  const music: MusicClip[] = [{ id: 'm0', sourceId: 't1', in: 1, duration: 3 }]
  assert.deepEqual(
    syncMusic(music, t).map((c) => c.sourceId),
    ['t1', 't0']
  )
  assert.deepEqual(syncMusic(music, [t[0]]).map((c) => c.sourceId), ['t0'])
  const p = project({}, 4, t)
  const edited = { ...p, arrangement: { ...p.arrangement, music } }
  const again = generateArrangement({ ...edited, seed: 99 })
  assert.equal(again.music?.[0].in, 1)
})
