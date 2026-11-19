// R14-modulation-video-b cp2: music-driven picture modulation reads one function in Preview and export.
// Preview: visualModAt (sampleKeys over the thinned tracks). Export: kfExpr of the same keys inside eq / perspective /
// blend, and sendcmd hold keys for blur. Checked on every frame (past the song end too), and a real FFmpeg render.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { FFMPEG } from '../src/main/ffmpeg'
import { withPictureModulation } from '../src/main/visualModExport'
import { combinedMusicSection } from '../src/main/renderCombinedMix'
import { modFilter, previewPictureKeys } from '../src/renderer/src/preview/visualModPreview'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { kfExpr } from '../src/shared/montage/kfExpr'
import { sampleKeys } from '../src/shared/montage/keyframes'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import type { Modulator } from '../src/shared/music/modulation'
import { defaultSync, fpsToRational } from '../src/shared/music/timebase'
import { prepareVisualModulation, type VisualModBinding } from '../src/shared/music/visualModulation'
import {
  outputKeys, pictureModulation, thinHold, thinLinear, unappliedLayers, visualModAt, visualModOutputChain, visualModTracks, VISUAL_MOD_TOLERANCE
} from '../src/shared/music/visualModTrack'
import { PICTURE_MOD_LABS_ID, VISUAL_PROP_IDS } from '../src/shared/music/visualModulationModel'
import { commandById, commandState, type CommandContext } from '../src/shared/commands'
import { labsFlagById } from '../src/shared/flags'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
function song(mods: Modulator[], visual: VisualModBinding[]): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  s = must(s, { op: 'setLoop', range: { start: 0, end: 2 * SR, enabled: true } })
  s = must(s, { op: 'setModulation', modulators: mods })
  return must(s, { op: 'setVisualModulation', bindings: visual })
}
const lfo: Modulator = { id: 'lf', name: 'Wobble', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 2, targets: [] }
const step: Modulator = { id: 'st', name: 'Steps', kind: 'step', bipolar: false, steps: [0, 1], stepBeats: 1, targets: [] }
const out = (modulator: string, prop: VisualModBinding['prop'], depth: number): VisualModBinding => ({ modulator, layer: 'output', prop, depth })

function evalExpr(expr: string, t: number): number {
  const js = expr.replace(/\bif\(/g, 'iff(')
  return new Function('t', 'iff', 'lt', `return ${js}`)(t, (c: boolean, a: number, b: number) => (c ? a : b), (a: number, b: number) => a < b) as number
}

test('thinning keeps every frame within the tolerance; hold keys change only past it', () => {
  const vals = Array.from({ length: 300 }, (_, f) => Math.sin(f / 40) * 0.4 + (f > 150 ? 0.3 : 0))
  const keys = thinLinear(vals, 30, 0.002)
  assert.ok(keys.length < vals.length / 2, `thinned ${keys.length}`)
  for (let f = 0; f < vals.length; f++) {
    const v = sampleKeys(keys, f / 30, NaN)
    assert.ok(Math.abs(v - vals[f]) <= 0.002 + 1e-9, `frame ${f}: ${v} vs ${vals[f]}`)
  }
  assert.deepEqual(thinHold([0, 0.05, 0.2, 0.2, 0], 10, 0.1).map((k) => [k.t, k.v]), [[0, 0], [0.2, 0.2], [0.4, 0]])
  assert.deepEqual(thinLinear([5, 5, 5, 5], 10, 0.01).map((k) => k.v), [5, 5])
})

test('preview value == export expression value on every frame for every property, incl. past the song end', () => {
  const fps = 25
  const list = VISUAL_PROP_IDS.map((p, i) => out(i % 2 ? 'st' : 'lf', p, 0.3))
  const p = prepareVisualModulation(song([lfo, step], list), fpsToRational(fps)!, defaultSync())
  // song end 2 s + tail; 200 frames = 8 s, far past it
  const frames = 200
  const keys = outputKeys(visualModTracks(p, frames, fps))!
  assert.deepEqual(Object.keys(keys).sort(), [...VISUAL_PROP_IDS].sort())
  for (const prop of VISUAL_PROP_IDS) {
    const k = keys[prop]!
    const expr = kfExpr(k, 't')
    for (let f = 0; f < frames; f++) {
      const t = f / fps
      const preview = visualModAt(keys, t)[prop]
      // blur is a hold track (sendcmd); kfExpr of hold keys is the same step function
      const exported = evalExpr(expr, t)
      assert.ok(Math.abs(preview - exported) <= 1e-4, `${prop} frame ${f}: ${preview} vs ${exported}`)
      const raw = p.at(f).get('output')![prop]!
      assert.ok(Math.abs(preview - raw) <= VISUAL_MOD_TOLERANCE[prop] + 1e-6, `${prop} frame ${f}: thinned ${preview} vs modulator ${raw}`)
    }
  }
  // past the end the value holds
  const last = visualModAt(keys, (frames - 1) / fps)
  assert.deepEqual(visualModAt(keys, 1000), last)
})

test('whole picture and panel lanes are drawn; other layer bindings are reported as not applied; no bindings, no chain', () => {
  const p = prepareVisualModulation(song([step], [{ ...out('st', 'opacity', -1), layer: 'layer-3' }, { ...out('st', 'opacity', -1), layer: 'p1' }, out('st', 'scale', 0.1)]), fpsToRational(25)!, defaultSync())
  const tracks = visualModTracks(p, 50, 25)
  assert.deepEqual(unappliedLayers(tracks), ['layer-3'])
  assert.equal(visualModOutputChain(undefined, 64, 36, 25, '[a]', '[b]'), '')
  assert.equal(visualModTracks(prepareVisualModulation(song([step], []), fpsToRational(25)!, defaultSync()), 50, 25).size, 0)
})

test('export apply point: the chain follows the overlays (or stands alone), video-only projects add nothing', () => {
  const s = song([step], [out('st', 'opacity', -1)])
  const keys = outputKeys(pictureModulation(s, 25, 50))
  assert.ok(keys?.opacity?.length)
  assert.equal(withPictureModulation(null, undefined, 64, 36, 25), null)
  assert.equal(pictureModulation(null, 25, 50).size, 0, 'no music section: nothing (no audio service needed)')
  assert.equal(pictureModulation(s, 0, 50).size, 0)
  const alone = withPictureModulation(null, keys, 64, 36, 25)!
  assert.equal(alone.count, 0)
  const g = alone.graph('[vbase]', '[v]', 2, null)
  assert.ok(g.startsWith('[vbase]null[mmvmi];[mmvmi]'), g.slice(0, 40))
  assert.ok(g.endsWith('[mmvmo]setsar=1[v]'))
  const plan = { inputs: ['-i', 'x.png'], count: 1, graph: (i: string, o: string) => `${i}[2:v]overlay${o}` }
  const both = withPictureModulation(plan, keys, 64, 36, 25)!
  assert.deepEqual(both.inputs, ['-i', 'x.png'])
  assert.ok(both.graph('[vbase]', '[v]', 2, null).startsWith('[vbase][2:v]overlay[mmvmi];[mmvmi]'))
  assert.match(both.graph('[a]', '[b]', 2, { transfer: 'pq' } as never), /format=yuv420p10le/)
})

test('preview apply point reads the same keys as the export; preview filter follows the values', () => {
  const s = song([lfo, step], [out('st', 'opacity', -1), out('lf', 'blur', 0.1), out('lf', 'contrast', 0.2)])
  const fps = 30
  const project = { music: s as unknown as Record<string, unknown>, render: { fps } as never, arrangement: { duration: 7.5 } as never }
  const exported = outputKeys(pictureModulation(combinedMusicSection(project), fps, Math.round(7.5 * fps)))
  assert.deepEqual(previewPictureKeys(project), exported)
  assert.equal(previewPictureKeys({ ...project, music: undefined }), undefined, 'video-only project: nothing')
  assert.equal(modFilter(visualModAt(undefined, 0), 1), 'none')
  assert.equal(modFilter({ ...visualModAt(undefined, 0), contrast: 1.2, blur: 4 }, 0.5), 'contrast(1.2) blur(2px)')
})

test('Ctrl K: Modulate picture shows only in Music Video with the Labs flag on; the flag is registered and off by default', () => {
  const c = commandById('music.modulatePicture')!
  assert.ok(c)
  const ctx: CommandContext = { locked: false, workspace: 'montage', musicStudio: true, studio: 'combined', capabilities: { assistant: true, aiModels: true } } as CommandContext
  assert.equal(commandState(c, ctx).visible, false, 'flag off')
  assert.equal(commandState(c, { ...ctx, pictureModulation: true }).visible, true)
  assert.equal(commandState(c, { ...ctx, pictureModulation: true, studio: 'music' }).visible, false, 'not in Music')
  assert.equal(commandState(c, { ...ctx, pictureModulation: true, studio: 'video' }).visible, false, 'not in Video')
  const f = labsFlagById(PICTURE_MOD_LABS_ID)
  assert.equal(f?.defaultEnabled, false)
})

test('real FFmpeg: the whole-picture chain parses and follows the step modulator (opacity, blur, colour, scale)', () => {
  const fps = 25
  // 120 bpm: a beat is 12.5 frames; steps 0,1 -> opacity 1 on beat 0, 0 on beat 1
  const list = [out('st', 'opacity', -1), out('st', 'blur', 0.1), out('lf', 'saturation', 0.2), out('lf', 'scale', 0.05)]
  const p = prepareVisualModulation(song([lfo, step], list), fpsToRational(fps)!, defaultSync())
  const keys = outputKeys(visualModTracks(p, 50, fps))!
  const W = 64
  const H = 36
  const chain = visualModOutputChain(keys, W, H, fps, '[0:v]', '[v]')
  assert.match(chain, /sendcmd=c='/)
  assert.match(chain, /eq=saturation='/)
  // Long graphs go through a file (FFmpeg 7+: `-/filter_complex <file>`).
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-modvid-'))
  const script = path.join(dir, 'graph.txt')
  writeFileSync(script, chain)
  const r = spawnSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=gray:s=${W}x${H}:r=${fps}:d=2,format=yuv420p`, '-/filter_complex', script, '-map', '[v]', '-frames:v', '50', '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1'], { maxBuffer: 1 << 26 })
  rmSync(dir, { recursive: true, force: true })
  assert.equal(r.status, 0, `${String(r.stderr)} ${String(r.error)}`)
  const frame = (f: number): number => {
    const px = r.stdout.subarray(f * W * H, (f + 1) * W * H)
    return px.reduce((a, b) => a + b, 0) / px.length
  }
  assert.equal(r.stdout.length, 50 * W * H)
  const shown = visualModAt(keys, 5 / fps).opacity
  const hidden = visualModAt(keys, 18 / fps).opacity
  assert.ok(shown > 0.99 && hidden < 0.01, `${shown} ${hidden}`)
  assert.ok(frame(5) > 100, `beat 0 visible: ${frame(5)}`)
  assert.ok(frame(18) < 5, `beat 1 faded to black: ${frame(18)}`)
})
