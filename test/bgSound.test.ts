import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audioEvents, audioMix, backgroundSoundOn, dbToGain, isLegacyMix, loudnessKey } from '../src/shared/montage/audio'
import type { BackgroundRule } from '../src/shared/montage/background'
import { resolveEffects, type Scoped } from '../src/shared/montage/effects'
import { panelProject } from '../src/shared/exportFormats'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { outputDuration } from '../src/shared/montage/resolve'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type AudioMix, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

/** D2 backgrounds plan task B5: background sound (plan §2.2) and the Backgrounds mixer strip. */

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

const extra = (id: string, naturalDuration = 5, hasAudio = true): MediaItem => ({ ...media(1)[0], id, path: `C:/bg/${id}.mp4`, name: id, kind: 'video', naturalDuration, hasAudio })

/** Four-second scenes of photos (no video sound), 5 s background videos v1 and v2, and one music track. */
function scenes(over: Partial<RenderSettings> = {}): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: FPS,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 },
    ...over
  }
  const r = { media: media(12), audio: [{ id: 't0', path: 'C:/music/0.mp3', name: '0', duration: 600 }], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r), layerMedia: [extra('v1'), extra('v2'), extra('mute', 5, false)] }
}

const withBg = (p: Project, rule: BackgroundRule, mode: Scoped<BackgroundRule>['mode'] = 'override'): Project => ({
  ...p,
  render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: { mode, value: rule } } }
})
const withMix = (p: Project, m: Partial<AudioMix>): Project => ({ ...p, render: { ...p.render, audioMix: { ...audioMix(p.render), ...m } } })
const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement
const events = (p: Project) => audioEvents(p, resolved(p))
const bgEvents = (p: Project) => events(p).filter((e) => e.channel === 'background')
const video = (over: Partial<BackgroundRule> = {}): BackgroundRule => ({ pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }], sound: true, ...over })

test('background sound: silent unless the rule plays it; one looping event across scene cuts', () => {
  const p = scenes()
  const total = outputDuration(p.arrangement, FPS)
  assert.ok(total >= 12)
  assert.equal(bgEvents(withBg(p, video({ sound: false }))).length, 0)
  assert.equal(backgroundSoundOn(withBg(p, video({ sound: false })).render, p.arrangement), false)
  // A rule that is switched off doesn't sound, even with `sound` set.
  assert.equal(bgEvents(withBg(p, video(), 'off')).length, 0)
  // Without sound in the file (or a colour) nothing is heard.
  assert.equal(bgEvents(withBg(p, video({ options: [{ kind: 'media', sourceId: 'mute' }] }))).length, 0)
  assert.equal(bgEvents(withBg(p, video({ options: [{ kind: 'color', color: '#336699' }] }))).length, 0)

  const q = withBg(p, video())
  assert.ok(backgroundSoundOn(q.render, q.arrangement))
  const ev = bgEvents(q)
  // One video for the whole montage keeps playing across the cuts: one event, looping its 5 s.
  assert.equal(ev.length, 1)
  const e = ev[0]
  assert.equal(e.path, 'C:/bg/v1.mp4')
  assert.equal(e.at, 0)
  assert.ok(Math.abs(e.duration - total) < 1e-6)
  assert.equal(e.in, 0)
  assert.equal(e.loop, 5)
  assert.equal(e.gain, 1)
  assert.ok(!e.eq)
  // Only the montage's end fade (if any).
  assert.ok(e.fades.every((f) => f.type === 'out' && Math.abs(f.start + f.length - total) < 1e-6))
  // An in-point carries into the source time.
  assert.equal(bgEvents(withBg(p, video({ in: 1.5 })))[0].in, 1.5)
})

test('background sound: trimmed and frozen ends fall silent; the source time follows the picture', () => {
  const p = scenes()
  for (const end of ['trim', 'freeze'] as const) {
    const ev = bgEvents(withBg(p, video({ end, in: 1 })))
    // 4 s left in the file from 1 s: the first scene and 0 s… then silence (picture trimmed or frozen).
    assert.equal(ev.length, 1, end)
    assert.equal(ev[0].in, 1)
    assert.ok(Math.abs(ev[0].duration - 4) < 1e-6, `${end}: ${ev[0].duration}`)
    assert.equal(ev[0].loop, null)
  }
  // A set restarts each picked item at its in-point: per-scene events, no merging across different files.
  const set = withBg(p, video({ pick: 'cycle', options: [{ kind: 'media', sourceId: 'v1' }, { kind: 'media', sourceId: 'v2' }] }))
  const a = resolved(set)
  const ev = bgEvents(set)
  assert.equal(ev.length, a.scenes.length)
  ev.forEach((e, i) => {
    assert.equal(e.path, i % 2 ? 'C:/bg/v2.mp4' : 'C:/bg/v1.mp4')
    assert.equal(e.in, 0)
    assert.ok(Math.abs(e.duration - 4) < 1e-6)
    assert.equal(e.key, `background:${a.scenes[i].id}:${a.scenes[i].id}`)
  })
})

test('background sound: item transitions and scene transitions fade it, like clip and panel sound', () => {
  const p = scenes()
  const rule = video({
    pick: 'cycle',
    options: [{ kind: 'media', sourceId: 'v1' }, { kind: 'media', sourceId: 'v2' }],
    unit: 'interval',
    interval: 2,
    transition: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.4 }] }
  })
  const ev = bgEvents(withBg(p, rule))
  // 2 s items inside 4 s scenes; the boundary between the scene's two items fades out then in (6 + 6 frames).
  const [e0, e1] = ev
  assert.ok(Math.abs(e0.duration - 2) < 1e-6 && Math.abs(e1.at - 2) < 1e-6)
  assert.deepEqual(e0.fades.filter((f) => f.start < e0.duration - 0.5), [])
  assert.ok(e0.fades.some((f) => f.type === 'out' && Math.abs(f.length - 0.2) < 1e-6 && Math.abs(f.start - 1.8) < 1e-6))
  assert.ok(e1.fades.some((f) => f.type === 'in' && f.start === 0 && Math.abs(f.length - 0.2) < 1e-6))

  // Scene transitions: the continuing video is cut into one event per scene with the scene join's fades.
  const s = withBg(scenes({ transitions: { clips: { kind: 'cut', duration: 0 }, scenes: { kind: 'dissolve', duration: 1 } } }), video())
  const sev = bgEvents(s)
  const a = resolved(s)
  assert.equal(sev.length, a.scenes.length)
  assert.ok(sev[0].fades.some((f) => f.type === 'out'))
  assert.ok(sev[1].fades.some((f) => f.type === 'in' && f.start === 0))
  // The source time still runs on across the cut.
  assert.ok(Math.abs(sev[1].in - ((sev[1].at) % 5)) < 1e-6)
})

test('Backgrounds strip: rule gain, strip gain and EQ, mute, solo; any other solo silences it', () => {
  const p = withBg(scenes(), video({ gain: -6 }))
  assert.ok(Math.abs(bgEvents(p)[0].gain - dbToGain(-6)) < 1e-12)
  const eq = { bands: [{ type: 'peaking' as const, freq: 1000, gain: 3, q: 1 }], output: -2 }
  const g = bgEvents(withMix(p, { bgGain: -3, bgEq: eq }))[0]
  assert.ok(Math.abs(g.gain - dbToGain(-6 - 3 - 2)) < 1e-12)
  assert.equal(g.eq?.length, 1)
  assert.equal(bgEvents(withMix(p, { bgMute: true })).length, 0)
  // Music plays alongside by default.
  assert.ok(events(p).some((e) => e.channel === 'music'))
  // Soloing the backgrounds silences the music; soloing the music silences the backgrounds.
  const solo = events(withMix(p, { bgSolo: true }))
  assert.ok(solo.some((e) => e.channel === 'background') && !solo.some((e) => e.channel === 'music'))
  const music = events(withMix(p, { musicSolo: true }))
  assert.ok(music.some((e) => e.channel === 'music') && !music.some((e) => e.channel === 'background'))
  // A soloed strip that is no longer shown (no background sound) doesn't silence anything.
  const hidden = events(withMix(withBg(scenes(), video({ sound: false })), { bgSolo: true }))
  assert.ok(hidden.some((e) => e.channel === 'music'))
})

test('background sound enters the loudness key and leaves the legacy music-only mix', () => {
  const p = scenes()
  const key = (q: Project): string => loudnessKey(events(q), audioMix(q.render), outputDuration(q.arrangement, FPS))
  const off = withBg(p, video({ sound: false }))
  const on = withBg(p, video())
  assert.equal(key(p), key(off))
  assert.notEqual(key(off), key(on))
  assert.notEqual(key(on), key(withBg(p, video({ gain: -3 }))))
  assert.notEqual(key(on), key(withMix(on, { bgGain: -3 })))
  assert.equal(isLegacyMix(off, resolved(off)), isLegacyMix(p, resolved(p)))
  assert.equal(isLegacyMix(on, resolved(on)), false)
  // A scene's own rule counts too.
  const a = { ...p.arrangement, scenes: p.arrangement.scenes.map((s, i) => (i === 1 ? { ...s, effects: { ...s.effects, background: { mode: 'override' as const, value: video() } } } : s)) }
  assert.ok(backgroundSoundOn(p.render, a))
})

test('panel files leave out the background sound (whole-frame)', () => {
  const p = withBg(scenes({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: false }, layout: 2 }), video())
  const file = panelProject(p, { panel: 0, sound: 'both', overlays: false } as Parameters<typeof panelProject>[1])
  assert.equal(audioMix(file.render).bgMute, true)
  assert.equal(bgEvents(file).length, 0)
})

test('panel files leave out the background picture too (B11): base colour behind the panel, other effects kept', () => {
  const base = scenes({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: false }, layout: 2 })
  const p0 = withBg({ ...base, render: { ...base.render, effects: { frame: { mode: 'override', value: { pick: 'single', options: [[{ name: 'sepia' }]] } } } } }, video({ showThrough: true }))
  const scene = p0.arrangement.scenes.findIndex((s) => !s.card)
  const p: Project = {
    ...p0,
    arrangement: { ...p0.arrangement, scenes: p0.arrangement.scenes.map((s, i) => (i === scene ? { ...s, effects: { background: { mode: 'override' as const, value: video({ options: [{ kind: 'media', sourceId: 'v2' }] }) } } } : s)) }
  }
  assert.ok(resolved(p).scenes.some((s) => s.bg?.length))
  const file = panelProject(p, { panel: 0, sound: 'both', overlays: false })
  assert.equal(file.render.effects?.background, undefined)
  assert.ok(file.render.effects?.frame)
  assert.ok(file.arrangement.scenes.every((s) => !s.effects?.background))
  assert.ok(resolved(file).scenes.every((s) => !s.bg?.length))
  // The montage itself is unchanged.
  assert.ok(p.render.effects?.background)
  assert.ok(p.arrangement.scenes[scene].effects?.background)
})
