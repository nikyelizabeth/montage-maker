// R14-modulation-video-c cp1: music-driven modulation of one panel lane (ScenePanel id p1, p2, ...) in the export.
// Each scene gets its window of the lane's keys (sliceVisualKeys); the Preview samples the full keys at the scene's start
// frame + the local frame. Checked on every frame of two scenes (past the song end too), the graph, the cache key part,
// and a real FFmpeg render of one lane following a step modulator.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { FFMPEG } from '../src/main/ffmpeg'
import { sceneGraph, sceneGraphRaw } from '../src/main/sceneGraph'
import { laneIdOf, laneModKey, withLaneModulation } from '../src/main/visualModExport'
import { kfExpr } from '../src/shared/montage/kfExpr'
import { gutterPx, panelRects } from '../src/shared/montage/layouts'
import { sceneFrames } from '../src/shared/montage/resolve'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import type { Modulator } from '../src/shared/music/modulation'
import type { VisualModBinding } from '../src/shared/music/visualModulation'
import { isLaneLayer, laneTracks, pictureModulation, sliceVisualKeys, unappliedLayers, visualModAt, visualModGeometry, type VisualModKeys } from '../src/shared/music/visualModTrack'
import { visualAt } from '../src/shared/montage/kfVisual'
import { combineLaneMod, modFilter } from '../src/renderer/src/preview/visualModPreview'
import { VISUAL_PROP_IDS } from '../src/shared/music/visualModulationModel'
import { scenePlans } from './sceneFixture'

const SR = 48000
const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
function song(mods: Modulator[], visual: VisualModBinding[], seconds = 2): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'sy', name: 'Synth' })
  s = must(s, { op: 'setLoop', range: { start: 0, end: seconds * SR, enabled: true } })
  s = must(s, { op: 'setModulation', modulators: mods })
  return must(s, { op: 'setVisualModulation', bindings: visual })
}
const lfo: Modulator = { id: 'lf', name: 'Wobble', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 2, targets: [] }
const step: Modulator = { id: 'st', name: 'Steps', kind: 'step', bipolar: false, steps: [0, 1], stepBeats: 1, targets: [] }
const bind = (layer: string, modulator: string, prop: VisualModBinding['prop'], depth: number): VisualModBinding => ({ modulator, layer, prop, depth })

function evalExpr(expr: string, t: number): number {
  const js = expr.replace(/\bif\(/g, 'iff(')
  return new Function('t', 'iff', 'lt', `return ${js}`)(t, (c: boolean, a: number, b: number) => (c ? a : b), (a: number, b: number) => a < b) as number
}

const small = { resolution: '128x72' as const, fps: 25 }

test('lane layers are drawn: p1, p2 are lanes; other layer ids stay not applied', () => {
  assert.equal(isLaneLayer('p1'), true)
  assert.equal(isLaneLayer('p12'), true)
  assert.equal(isLaneLayer('p0'), false)
  assert.equal(isLaneLayer('output'), false)
  assert.equal(isLaneLayer('layer-3'), false)
  const tracks = pictureModulation(song([step], [bind('p1', 'st', 'opacity', -1), bind('layer-3', 'st', 'scale', 0.1), bind('output', 'st', 'scale', 0.1)]), 25, 50)
  assert.deepEqual(unappliedLayers(tracks), ['layer-3'])
  assert.deepEqual([...laneTracks(tracks).keys()], ['p1'])
})

test('lane value in Preview == export expression on every frame of two scenes, every property, past the song end', () => {
  const { project, plans } = scenePlans(small, ['2x1'], 2)
  assert.ok(plans.length >= 2, `scenes ${plans.length}`)
  const fps = small.fps
  const frames = Math.round(project.arrangement.duration * fps)
  // song (loop 2 s) ends long before the timeline does
  assert.ok(frames / fps > 6, `timeline ${frames / fps} s`)
  const list = VISUAL_PROP_IDS.map((p, i) => bind('p2', i % 2 ? 'st' : 'lf', p, 0.3))
  const full = laneTracks(pictureModulation(song([lfo, step], list), fps, frames))
  const keys = full.get('p2')!
  assert.deepEqual(Object.keys(keys).sort(), [...VISUAL_PROP_IDS].sort())
  for (const plan of plans.slice(0, 2)) {
    const sc = withLaneModulation(plan, full, fps)
    const n = plan.timeline.lanes.find((l) => laneIdOf(plan, l.panel) === 'p2')!.panel
    const sliced = sc.laneMod!.get(n)!
    const { f0, f1 } = sceneFrames(plan.scene, fps)
    for (const prop of VISUAL_PROP_IDS) {
      const expr = kfExpr(sliced[prop]!, 't')
      for (let local = 0; local < f1 - f0; local++) {
        const preview = visualModAt(keys, (f0 + local) / fps)[prop]
        const exported = evalExpr(expr, local / fps)
        assert.ok(Math.abs(preview - exported) <= 1e-4, `scene@${f0} ${prop} frame ${local}: ${preview} vs ${exported}`)
      }
    }
  }
})

test('sliceVisualKeys: values inside the window are the full keys\' values; hold keys stay holds', () => {
  const keys: VisualModKeys = {
    opacity: [{ t: 0, v: 1, e: { k: 'linear' } }, { t: 2, v: 0, e: { k: 'linear' } }, { t: 4, v: 1, e: { k: 'linear' } }],
    blur: [{ t: 0, v: 0, e: { k: 'hold' } }, { t: 1.5, v: 8, e: { k: 'hold' } }, { t: 3, v: 2, e: { k: 'hold' } }]
  }
  const s = sliceVisualKeys(keys, 1, 3.5)
  // between key times (a key time itself is a float tie: the export puts blur commands half a frame early for that)
  for (let i = 0; i < 50; i++) {
    const t = i * 0.05 + 0.01
    assert.ok(Math.abs(visualModAt(s, t).opacity - visualModAt(keys, 1 + t).opacity) < 1e-9, `opacity ${t}`)
    assert.equal(visualModAt(s, t).blur, visualModAt(keys, 1 + t).blur, `blur ${t}`)
  }
  assert.equal(s.blur![0].e.k, 'hold')
})

test('scene graph: a modulated lane is moved before it is laid in; no keys, graph unchanged; cache key part; scene prefixes', () => {
  const { project, plans, files } = scenePlans(small, ['2x1'], 2)
  const fps = small.fps
  const frames = Math.round(project.arrangement.duration * fps)
  const plain = sceneGraphRaw(plans[0], files[0], project.render, 0).graph
  assert.ok(!plain.includes('lm'), 'no lane keys: no lane chain')
  assert.equal(withLaneModulation(plans[0], new Map(), fps), plans[0])
  assert.equal(laneModKey(plans[0]), null)
  const full = laneTracks(pictureModulation(song([step], [bind('p1', 'st', 'opacity', -1), bind('p1', 'st', 'blur', 0.1)]), fps, frames))
  const sc = withLaneModulation(plans[0], full, fps)
  const n = plans[0].timeline.lanes.find((l) => laneIdOf(plans[0], l.panel) === 'p1')!.panel
  assert.deepEqual([...sc.laneMod!.keys()], [n])
  const g = sceneGraphRaw(sc, files[0], project.render, 0).graph
  assert.match(g, new RegExp(`\\[lmi${n}\\]`))
  assert.match(g, new RegExp(`\\[lmo${n}\\]null`))
  assert.match(g, new RegExp(`gblur@lmb${n} sigma`))
  // the key part changes with the keys
  const k1 = JSON.stringify(laneModKey(sc))
  const other = withLaneModulation(plans[0], laneTracks(pictureModulation(song([step], [bind('p1', 'st', 'opacity', -0.5)]), fps, frames)), fps)
  assert.notEqual(JSON.stringify(laneModKey(other)), k1)
  // a different scene window gives different keys for the same lane
  assert.notEqual(JSON.stringify(withLaneModulation(plans[1], full, fps).laneMod?.get(n)), JSON.stringify(sc.laneMod!.get(n)))
  // joined scenes: every lane label and the blur filter name get the scene prefix
  const a = sceneGraph(sc, files[0], project.render, 0, 'A').graph
  assert.ok(!/\[lm[iok]\d/.test(a) && a.includes(`[Almi${n}]`) && a.includes(`gblur@lmbA${n}`), a.slice(0, 300))
})

test('Preview combine rule: position adds, scale and opacity multiply, rotation adds; crop stays; no clip keys = the export transform', () => {
  const clip = { ...visualAt(undefined, 0), x: 0.1, y: -0.2, scale: 1.5, rotation: 10, opacity: 0.5, cropX: 0.1, cropW: 0.8 }
  const st = { ...visualModAt(undefined, 0), positionX: 0.25, positionY: 0.05, scale: 0.5, rotation: -30, opacity: 0.4, blur: 3 }
  const c = combineLaneMod(clip, st)!
  assert.ok(Math.abs(c.x - 0.35) < 1e-12 && Math.abs(c.y + 0.15) < 1e-12)
  assert.equal(c.scale, 0.75)
  assert.equal(c.rotation, -20)
  assert.ok(Math.abs(c.opacity - 0.2) < 1e-12)
  assert.equal(c.cropX, 0.1)
  assert.equal(c.cropW, 0.8)
  assert.equal(combineLaneMod(clip, undefined), clip, 'no lane modulation: the clip keys unchanged')
  assert.equal(combineLaneMod(undefined, visualModAt(undefined, 0)), undefined, 'neutral modulation: nothing to move')
  assert.equal(combineLaneMod(clip, { ...visualModAt(undefined, 0), blur: 4 }), clip, 'colour/blur only: geometry unchanged')
  // no clip keys: the state the export's lane chain (visualChain of the geometry keys) evaluates on each frame
  const fps = 25
  const full = laneTracks(pictureModulation(song([lfo, step], [bind('p1', 'lf', 'scale', 0.2), bind('p1', 'st', 'positionX', 0.3), bind('p1', 'lf', 'rotation', 0.1), bind('p1', 'st', 'opacity', -0.5)]), fps, 100))
  const keys = full.get('p1')!
  const geo = visualModGeometry(keys)!
  for (let f = 0; f < 100; f++) {
    const pre = combineLaneMod(undefined, visualModAt(keys, f / fps))!
    const exp = visualAt(geo, f / fps)
    for (const k of ['x', 'y', 'scale', 'rotation', 'opacity'] as const) assert.ok(Math.abs(pre[k] - exp[k]) < 1e-9, `frame ${f} ${k}: ${pre[k]} vs ${exp[k]}`)
  }
  assert.equal(modFilter({ ...visualModAt(undefined, 0), saturation: 1.5, blur: 2 }, 0.5), 'saturate(1.5) blur(1px)')
})

test('real FFmpeg: a lane of the second scene follows the step modulator (scene start as time offset)', () => {
  const { project, plans } = scenePlans(small, ['2x1'], 2)
  const fps = small.fps
  const frames = Math.round(project.arrangement.duration * fps)
  // the fixture's rectangles are for 1920x1080: lay the scene out at the small size
  const plan = { ...plans[1], rects: panelRects(plans[1].scene.layout, 128, 72, gutterPx(project.render, 128, 72)) }
  const { f0, f1 } = sceneFrames(plan.scene, fps)
  assert.ok(f0 > 0)
  // a song that lasts the whole timeline
  const full = laneTracks(pictureModulation(song([step], [bind('p1', 'st', 'opacity', -1)], Math.ceil(frames / fps) + 2), fps, frames))
  const sc = withLaneModulation(plan, full, fps)
  const idx = plan.timeline.lanes.findIndex((l) => laneIdOf(plan, l.panel) === 'p1')
  const lane = plan.timeline.lanes[idx]
  const r = plan.rects[idx]
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-modlane-'))
  try {
    const files = new Map<number, string>()
    for (const [i, l] of plan.timeline.lanes.entries()) {
      const f = path.join(dir, `lane${l.panel}.mkv`)
      const rr = plan.rects[i]
      const mk = spawnSync(FFMPEG, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=white:s=${rr.w}x${rr.h}:r=${fps}:d=${(f1 - f0) / fps + 2},format=yuv420p`, '-c:v', 'ffv1', f])
      assert.equal(mk.status, 0, String(mk.stderr))
      files.set(l.panel, f)
    }
    const g = sceneGraphRaw(sc, files, project.render, 0)
    const script = path.join(dir, 'graph.txt')
    writeFileSync(script, g.graph)
    const count = f1 - f0
    const out = spawnSync(FFMPEG, ['-v', 'error', ...g.inputs, '-/filter_complex', script, '-map', '[v]', '-frames:v', String(count), '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1'], { maxBuffer: 1 << 26 })
    assert.equal(out.status, 0, String(out.stderr))
    const [W, H] = [128, 72]
    assert.equal(out.stdout.length, count * W * H)
    const cell = (f: number): number => {
      let sum = 0
      for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) sum += out.stdout[f * W * H + y * W + x]
      return sum / ((r.w - 4) * (r.h - 4))
    }
    // frames whose global time lands on a visible / a hidden step (the Preview's value at f0 + local)
    const keys = full.get('p1')!
    const on = Array.from({ length: count }, (_, k) => k).find((k) => visualModAt(keys, (f0 + k) / fps).opacity > 0.99 && visualModAt(keys, (f0 + k + 1) / fps).opacity > 0.99)!
    const off = Array.from({ length: count }, (_, k) => k).find((k) => visualModAt(keys, (f0 + k) / fps).opacity < 0.01 && visualModAt(keys, (f0 + k + 1) / fps).opacity < 0.01)!
    assert.ok(on !== undefined && off !== undefined, `on ${on} off ${off}`)
    assert.ok(cell(on) > 200, `lane visible at local ${on}: ${cell(on)}`)
    assert.ok(cell(off) < 30, `lane faded to the scene colour at local ${off}: ${cell(off)}`)
    assert.equal(lane.panel, plan.timeline.lanes[idx].panel)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
