// FIX-REVIEW-1.6.16 M4 / M5 / M8: preview draws the burn-in after the picture modulation (as the export lays it last);
// picture-modulation keys are capped per property with a notice; the preview reframes only for the explicit aspect chip.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { projectForReframe, reframeAspectOf } from '../src/shared/montage/aspectReframe'
import { sampleKeys } from '../src/shared/montage/keyframes'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import type { Modulator } from '../src/shared/music/modulation'
import { defaultSync, fpsToRational } from '../src/shared/music/timebase'
import { prepareVisualModulation, type VisualModBinding } from '../src/shared/music/visualModulation'
import {
  outputKeys, simplifiedTracks, visualModAt, visualModOutputChain, visualModTracks, VISUAL_MOD_MAX_KEYS
} from '../src/shared/music/visualModTrack'
import type { Project } from '../src/shared/types'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}

test('M5: a fast LFO over a long song is capped per property, flagged, and preview == export keys', () => {
  const lfo: Modulator = { id: 'lf', name: 'Fast', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 7.3, targets: [] }
  let s = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 1200 * SR, enabled: true } })
  s = must(s, { op: 'setModulation', modulators: [lfo] })
  const bind = (prop: VisualModBinding['prop']): VisualModBinding => ({ modulator: 'lf', layer: 'output', prop, depth: 0.4 })
  s = must(s, { op: 'setVisualModulation', bindings: [bind('opacity'), bind('blur')] })
  const fps = 25
  const p = prepareVisualModulation(s, fpsToRational(fps)!, defaultSync())
  const tracks = visualModTracks(p, 30_000, fps)
  const keys = outputKeys(tracks)!
  assert.ok(keys.opacity!.length <= VISUAL_MOD_MAX_KEYS, `opacity ${keys.opacity!.length}`)
  assert.ok(keys.blur!.length <= VISUAL_MOD_MAX_KEYS, `blur ${keys.blur!.length}`)
  assert.ok(simplifiedTracks(tracks).includes('output.opacity'))
  // the blur sendcmd list follows the capped keys
  const chain = visualModOutputChain(keys, 64, 36, fps, '[0:v]', '[v]')
  const cmds = /sendcmd=c='([^']*)'/.exec(chain)?.[1] ?? ''
  assert.ok(cmds.split(';').length <= VISUAL_MOD_MAX_KEYS)
  // preview reads the same capped keys the export turns into expressions
  for (const t of [0, 1.23, 600.5, 1199]) assert.equal(visualModAt(keys, t).opacity, sampleKeys(keys.opacity, t, 1))
  // a slow modulation is untouched
  const slow = visualModTracks(prepareVisualModulation(must(s, { op: 'setModulation', modulators: [{ ...lfo, rateHz: 0.05 }] }), fpsToRational(fps)!, defaultSync()), 3000, fps)
  assert.deepEqual(simplifiedTracks(slow), [])
})

test('M8: only the explicit aspect chip reframes; a square project previews as itself', () => {
  const square = { render: { resolution: '1080x1080', fps: 30 } } as unknown as Project
  assert.equal(reframeAspectOf(square), null)
  const wide = { render: { resolution: '1920x1080', fps: 30 } } as unknown as Project
  assert.equal(reframeAspectOf(projectForReframe(wide, '1:1')), '1:1')
  assert.equal(reframeAspectOf(projectForReframe(wide, '9:16')), '9:16')
  assert.equal(reframeAspectOf(wide), null)
})

test('M4: preview draws the burn-in after the picture modulation (export lays it last)', () => {
  const src = readFileSync(new URL('../src/renderer/src/preview/engine.ts', import.meta.url), 'utf8')
  const body = src.slice(src.indexOf('private render(t: number'), src.indexOf('private drawBurnIn('))
  const mod = body.indexOf('this.pictureMod.apply(')
  const burn = body.indexOf('this.drawBurnIn(F)')
  assert.ok(mod > 0 && burn > mod, `pictureMod at ${mod}, burn-in at ${burn}`)
})
