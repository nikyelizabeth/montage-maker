/**
 * R14-cut-beat-K7-ui2 cp5: click tracks 60 / 120 / 128 bpm through the real detector, then cutToBeat;
 * resulting cuts within ±1 frame of the detected beat grid.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { cutToBeat } from '../src/shared/montage/cutToBeat'
import { detectTempo } from '../src/shared/music/musicDetect'
import type { MediaItem } from '../src/shared/types'

const FPS = 30
const SR = 48000
const frame = 1 / FPS

function clicks(out: Float32Array, sr: number, bpm: number): void {
  const period = (60 / bpm) * sr
  const len = Math.round(0.04 * sr)
  for (let k = 0; ; k++) {
    const start = Math.round(k * period)
    if (start >= out.length) break
    for (let i = 0; i < len && start + i < out.length; i++) {
      const e = Math.exp(-i / (0.006 * sr))
      const t = i / sr
      out[start + i] +=
        0.6 * e * (Math.sin(2 * Math.PI * 900 * t) + 0.5 * Math.sin(2 * Math.PI * 1800 * t) + 0.25 * Math.sin(2 * Math.PI * 3600 * t))
    }
  }
}

const video = (id: string): MediaItem => ({
  id,
  path: `C:/lib/${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: 60,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})
const media = (id: string | null | undefined): MediaItem | undefined => (id ? video(id) : undefined)

function lane(durs: number[]): Arrangement {
  let t = 0
  const clips: ClipInstance[] = durs.map((d, i) => {
    const c: ClipInstance = { id: `c${i}`, sourceId: `v${i}`, start: t, duration: d, hold: 0, filter: 'none', in: 5 }
    t += d
    return c
  })
  const p: ScenePanel = { id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: t, clips, itemCount: clips.length, passLength: t }
  return {
    scenes: [{ id: 's1', start: 0, duration: t, panels: [p], layout: { kind: 'auto-grid', count: 1 } }],
    duration: t,
    mediaDuration: t,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 't',
    edited: true
  }
}

const cutsOf = (a: Arrangement): number[] => {
  const c = a.scenes[0].panels[0].clips
  const out: number[] = []
  let t = 0
  for (let i = 0; i < c.length - 1; i++) {
    t += c[i].duration
    out.push(t)
  }
  return out
}

for (const bpm of [60, 120, 128] as const) {
  test(`detector ${bpm} bpm click track → cutToBeat within ±1 frame`, () => {
    const x = new Float32Array(12 * SR)
    clicks(x, SR, bpm)
    const tempo = detectTempo(x, SR)
    assert.ok(tempo, `no tempo for ${bpm}`)
    assert.ok(Math.abs(tempo.bpm - bpm) <= 1, `tempo ${tempo.bpm} for label ${bpm}`)
    const beats = tempo.beats.map((s) => s / SR)
    assert.ok(beats.length >= 8, `too few beats for ${bpm}`)
    // Off-grid cuts that the roll can reach.
    const a = lane([1.3, 2.1, 1.7, 2.4])
    cutToBeat(a, { step: 1, beats, fps: FPS }, media)
    for (const c of cutsOf(a)) {
      let best = Infinity
      for (const b of beats) best = Math.min(best, Math.abs(b - c))
      assert.ok(best <= frame + 1e-6, `cut ${c} is ${best}s from nearest detected beat @ ${bpm}`)
    }
  })
}
