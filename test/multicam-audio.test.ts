import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { audioEvents } from '../src/shared/montage/audio'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const video = (i: number): MediaItem =>
  ({ id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 30, hasAudio: true, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], assetId: `a${i}` }) as MediaItem

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false }, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 } }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('audioEvents reads the sound from a clip\u2019s derived audioFrom source and in-point; muteAudio is silent', () => {
  const p = project()
  const clip = p.arrangement.scenes[0]!.panels[0]!.clips[0]!
  clip.sourceId = 'm0'
  clip.in = 2
  const own = audioEvents(p, p.arrangement).find((e) => e.key.endsWith(`:${clip.id}`))!
  assert.equal(own.path, 'C:/lib/0.mp4')
  clip.audioFrom = { sourceId: 'm1', in: 5 }
  const ref = audioEvents(p, p.arrangement).find((e) => e.key.endsWith(`:${clip.id}`))!
  assert.equal(ref.path, 'C:/lib/1.mp4')
  assert.ok(Math.abs(ref.in - 5) < 1e-6)
  assert.ok(Math.abs(ref.at - own.at) < 1e-9 && Math.abs(ref.duration - own.duration) < 1e-9)
  clip.muteAudio = true
  assert.equal(audioEvents(p, p.arrangement).some((e) => e.key.endsWith(`:${clip.id}`)), false)
})
