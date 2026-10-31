import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audioEvents, dbToGain, isLegacyMix, loudnessKey, normalizeGain } from '../src/shared/montage/audio'
import { allRefs, locate, setClipFields } from '../src/shared/montage/edit'
import { effectiveArrangement } from '../src/shared/montage/effects'
import {
  activeBands,
  cleanEq,
  EQ_PRESETS,
  ffmpegBand,
  presetEq,
  presetOf,
  responseDb,
  roleGain,
  roleIndex,
  setRole,
  webAudioBand
} from '../src/shared/montage/eq'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import type { Recipe } from '../src/shared/montage/model'
import { integratedLufs, masterFilters } from '../src/main/mixGraph'
import { getMonitor, monitorGain, setMonitor } from '../src/renderer/src/preview/monitor'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_RENDER_SETTINGS, type Eq, type MediaItem, type Project } from '../src/shared/types'

function project(): Project {
  const media: MediaItem[] = Array.from({ length: 4 }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.mp4`,
    name: `${i}.mp4`,
    kind: 'video' as const,
    naturalDuration: 4,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit' as const,
    panels: [],
    hasAudio: true
  }))
  const r: Recipe = {
    media,
    audio: [{ id: 't0', path: 'C:/music/0.mp3', name: '0.mp3', duration: 30 }],
    render: { ...DEFAULT_RENDER_SETTINGS, fps: 30, videoUseNatural: true, layout: 2, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false } },
    panels: normalizePanels([], 2),
    seed: 5
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const near = (a: number, b: number, tol: number): void => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`)

test('the basic and advanced views edit one band list', () => {
  // Basic sliders on no EQ start from Flat and set its bands.
  const a = setRole(null, 'bass', 4)
  assert.equal(a.bands.length, 3)
  assert.equal(roleGain(a, 'bass'), 4)
  // On a preset, a basic slider changes the preset's own band; nothing is added.
  const voice = presetEq('voice')
  assert.equal(presetOf(voice), 'voice')
  const b = setRole(voice, 'mid', 6)
  assert.equal(b.bands.length, voice.bands.length)
  assert.equal(b.bands[roleIndex(voice, 'mid')].gain, 6)
  assert.equal(b.bands[roleIndex(voice, 'mid')].freq, 3000)
  assert.equal(presetOf(b), null)
  // A missing role is added once, then edited in place.
  const hp: Eq = { bands: [{ type: 'highpass', freq: 80, gain: 0, q: 0.707 }] }
  const c = setRole(setRole(hp, 'treble', 2), 'treble', 3)
  assert.equal(c.bands.length, 2)
  assert.equal(roleGain(c, 'treble'), 3)
  // Nothing set is stored as nothing; bypass and output are kept.
  assert.equal(cleanEq(presetEq('flat')), null)
  assert.deepEqual(cleanEq({ ...presetEq('flat'), output: 2 }), { ...presetEq('flat'), output: 2 })
  assert.deepEqual(activeBands({ ...presetEq('bass'), bypass: true }), [])
  assert.deepEqual(
    activeBands(presetEq('bass')).map((x) => x.type),
    ['lowshelf']
  )
  for (const id of Object.keys(EQ_PRESETS) as (keyof typeof EQ_PRESETS)[]) assert.equal(presetOf(cleanEq(presetEq(id)) ?? presetEq('flat')), id)
})

test('bands: cookbook responses, FFmpeg filters and Web Audio settings', () => {
  const peak = { type: 'peaking' as const, freq: 1000, gain: 6, q: 1 }
  near(responseDb([peak], 1000), 6, 0.01)
  near(responseDb([peak], 50), 0, 0.1)
  const low = { type: 'lowshelf' as const, freq: 120, gain: -6, q: 0.707 }
  near(responseDb([low], 20), -6, 0.3)
  near(responseDb([low], 15000), 0, 0.05)
  // A shelf is at half its gain at its frequency (slope 1).
  near(responseDb([low], 120), -3, 0.05)
  const high = { type: 'highshelf' as const, freq: 8000, gain: 4, q: 0.707 }
  near(responseDb([high], 20000), 4, 0.4)
  near(responseDb([high], 100), 0, 0.05)
  const hp = { type: 'highpass' as const, freq: 80, gain: 0, q: Math.SQRT1_2 }
  near(responseDb([hp], 80), -3.01, 0.05)
  assert.ok(responseDb([hp], 20) < -20)
  near(responseDb([peak, low], 1000) - responseDb([peak], 1000) - responseDb([low], 1000), 0, 1e-9)

  assert.equal(ffmpegBand(peak), 'equalizer=f=1000:t=q:w=1:g=6')
  assert.equal(ffmpegBand(low), 'lowshelf=f=120:t=s:w=1:g=-6')
  assert.equal(ffmpegBand(high), 'highshelf=f=8000:t=s:w=1:g=4')
  assert.equal(ffmpegBand(hp), 'highpass=f=80:p=2:t=q:w=0.7071')
  assert.deepEqual(webAudioBand(peak), { type: 'peaking', frequency: 1000, Q: 1, gain: 6 })
  assert.deepEqual(webAudioBand(low), { type: 'lowshelf', frequency: 120, Q: 1, gain: -6 })
  // Web Audio takes a pass filter's Q in dB.
  near(webAudioBand(hp).Q, -3.0103, 1e-3)
})

test('EQ in the sound events: clip then panel, track then piece; output gains fold into the level', () => {
  const p = project()
  const clipEq: Eq = { bands: [{ type: 'peaking', freq: 2000, gain: 3, q: 1 }], output: -2 }
  const panelEq: Eq = { bands: [{ type: 'lowshelf', freq: 100, gain: 5, q: 0.707 }], output: 1 }
  const ref = allRefs(p.arrangement, (_s, panel) => panel.index === 0)[0]
  setClipFields(locate(p.arrangement, ref)!.clip, { eq: clipEq })
  p.panels[0].eq = panelEq
  const fresh = project()
  const before = audioEvents(fresh, effectiveArrangement(fresh))
  const ev = audioEvents(p, effectiveArrangement(p))
  const first = ev.find((e) => e.key.endsWith(`:0:${ref.clip}`))!
  assert.deepEqual(first.eq, [...clipEq.bands, ...panelEq.bands])
  const plain = before.find((e) => e.key === first.key)!
  near(first.gain / plain.gain, dbToGain(-2 + 1), 1e-9)
  // Other clips of panel 0 get the panel EQ only; panel 1 gets none.
  assert.ok(ev.filter((e) => e.channel === 'panel:0' && e.key !== first.key).every((e) => JSON.stringify(e.eq) === JSON.stringify(panelEq.bands)))
  assert.ok(ev.filter((e) => e.channel === 'panel:1').every((e) => !e.eq))
  // Bypassed: no bands and no output gain.
  p.panels[0].eq = { ...panelEq, bypass: true }
  const by = audioEvents(p, effectiveArrangement(p)).find((e) => e.key === first.key)!
  assert.deepEqual(by.eq, clipEq.bands)

  // Music: the piece's EQ, then the track's; a muted track is silent.
  const trackEq: Eq = { bands: [{ type: 'highshelf', freq: 9000, gain: 2, q: 0.707 }] }
  p.audio[0].eq = trackEq
  p.arrangement = { ...p.arrangement, music: [{ id: 'm0', sourceId: 't0', in: 0, duration: 10, eq: { bands: [{ type: 'highpass', freq: 60, gain: 0, q: 0.707 }] } }] }
  const music = audioEvents(p, effectiveArrangement(p)).find((e) => e.channel === 'music')!
  assert.deepEqual(
    music.eq!.map((b) => b.type),
    ['highpass', 'highshelf']
  )
  p.audio[0].mute = true
  assert.equal(audioEvents(p, effectiveArrangement(p)).filter((e) => e.channel === 'music').length, 0)
  // Sound settings are output-only: they never regenerate the arrangement.
  assert.equal(recipeHash(p), recipeHash(project()))
})

test('master chain, normalization gain and what a loudness measurement depends on', () => {
  const mix = { ...DEFAULT_AUDIO_MIX, master: -3, limiter: true, eq: { bands: [{ type: 'peaking' as const, freq: 3000, gain: 2, q: 1 }], output: 1 } }
  assert.deepEqual(masterFilters(mix, 4), ['equalizer=f=3000:t=q:w=1:g=2', `volume=${dbToGain(2).toFixed(6)}:precision=float`, 'alimiter=limit=0.891:level=0:latency=1:attack=5:release=50'])
  assert.deepEqual(masterFilters(DEFAULT_AUDIO_MIX, 0), ['volume=1.000000:precision=float'])
  assert.equal(normalizeGain(-20, -14), 6)
  assert.equal(normalizeGain(-9.5, -14), -4.5)
  assert.equal(normalizeGain(null, -14), 0)
  assert.equal(normalizeGain(-60, -14), 20)
  assert.equal(integratedLufs('  Integrated loudness:\n    I:         -18.3 LUFS\n    Threshold: -28.4 LUFS'), -18.3)
  assert.equal(integratedLufs('    I:         -inf LUFS'), null)
  assert.equal(isLegacyMix({ ...project(), render: { ...project().render, audioMix: { ...DEFAULT_AUDIO_MIX, eq: mix.eq } } }, project().arrangement), false)

  const p = project()
  const ev = audioEvents(p, effectiveArrangement(p))
  const key = loudnessKey(ev, DEFAULT_AUDIO_MIX, 10)
  // The master gain and limiter come after normalization: same key.
  assert.equal(loudnessKey(ev, { ...DEFAULT_AUDIO_MIX, master: -6, limiter: true }, 10), key)
  assert.notEqual(loudnessKey(ev, { ...DEFAULT_AUDIO_MIX, eq: mix.eq }, 10), key)
  assert.notEqual(loudnessKey(ev.map((e, i) => (i ? e : { ...e, gain: e.gain / 2 })), DEFAULT_AUDIO_MIX, 10), key)
  assert.notEqual(loudnessKey(ev, DEFAULT_AUDIO_MIX, 11), key)
})

test('the listening volume is outside the project and the export', () => {
  const p = project()
  const snapshot = JSON.stringify(p)
  const ev = JSON.stringify(audioEvents(p, effectiveArrangement(p)))
  const chain = JSON.stringify(masterFilters(DEFAULT_AUDIO_MIX, 0))
  setMonitor({ db: -18, mute: false })
  assert.equal(getMonitor().db, -18)
  near(monitorGain(getMonitor()), dbToGain(-18), 1e-12)
  setMonitor({ db: -18, mute: true })
  assert.equal(monitorGain(getMonitor()), 0)
  assert.equal(JSON.stringify(p), snapshot)
  assert.equal(JSON.stringify(audioEvents(p, effectiveArrangement(p))), ev)
  assert.equal(JSON.stringify(masterFilters(DEFAULT_AUDIO_MIX, 0)), chain)
  setMonitor({ db: 0, mute: false })
})
