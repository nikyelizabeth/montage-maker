// SDR goldens (HDR plan §7.3): with no HDR source and HDR export off, the planned background cache
// keys and the background/framing/join graphs must not change. Regenerate on purpose with
// UPDATE_GOLDEN=1 (only when a change is meant to alter SDR output).
// `render.ts` and `encoders.ts` can't be loaded by `node --test` (they reach a bundler-only worker),
// so segment keys/graphs and encoder arguments get their goldens when A2 splits them into loadable modules.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { sceneBaseColor } from '../src/shared/montage/background'
import { resolveEffects } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { bgPieceJob, planBackground } from '../src/main/bgSegments'
import { framedGraph, joinGraph } from '../src/main/graphs'
import { segmentKey, segmentPicture } from '../src/main/segmentGraph'
import { ffLook, type DynamicLook } from '../src/shared/montage/filters'
import { txParams } from '../src/shared/montage/txmath'
import { shapedGraph } from '../src/main/txgraph'

const GOLDEN = path.join(import.meta.dirname, 'golden', 'sdr-output.json')
const W = 1920
const H = 1080
const FPS = 30

const item = (i: number, kind: MediaItem['kind']): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}.${kind === 'video' ? 'mp4' : kind === 'gif' ? 'gif' : 'jpg'}`,
  name: `${i}`,
  kind,
  naturalDuration: kind === 'image' ? null : 5,
  width: kind === 'video' ? 1920 : 1000,
  height: kind === 'video' ? 1080 : 1500,
  durationOverride: kind === 'image' ? 2 : null,
  filter: 'inherit',
  panels: []
})

function fixture(): Project {
  const media = Array.from({ length: 12 }, (_, i) => item(i, i % 3 === 0 ? 'video' : i % 3 === 1 ? 'image' : 'gif'))
  const bgVideo = { ...item(100, 'video'), id: 'bgv', path: 'C:/bg/clip.mp4', width: 1280, height: 720 }
  const bgPhoto = { ...item(101, 'image'), id: 'bgp', path: 'C:/bg/photo.jpg' }
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: FPS,
    resolution: `${W}x${H}` as const,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 },
    effects: { background: { mode: 'override' as const, value: { pick: 'cycle' as const, options: [{ kind: 'media' as const, sourceId: 'bgv' }, { kind: 'media' as const, sourceId: 'bgp' }] } } }
  }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 777 }
  return { version: 4, ...r, arrangement: generateArrangement(r), layerMedia: [bgVideo, bgPhoto] }
}

function snapshot(): unknown {
  const project = fixture()
  const arrangement = resolveEffects(project.arrangement, project.render, project.seed).arrangement
  const signatures = new Map([...project.media, ...(project.layerMedia ?? [])].map((m, i) => [m.path, `${1000 + i}|${2000 + i}`]))
  const media = new Map((project.layerMedia ?? []).map((m) => [m.id, m]))
  const plans = arrangement.scenes.map((s) =>
    planBackground(s, { W, H, fps: FPS, base: sceneBaseColor(s, project.render.background), media, signatures, colors: new Map(), tag: '', cache: 'C:/cache' })
  )
  const pieces = plans.flatMap((p) => p?.pieces ?? [])
  const clip = { item: project.media[0], start: 0, duration: 3, hold: 0, filter: 'none' as const }
  const looks = [
    { cw: 960, ch: 1080, fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' },
    { cw: 960, ch: 1080, fit: 'cover' as const, focusX: 0.3, focusY: 0.5, letterbox: 'blur' as const, background: '#112233' }
  ]
  const joinOf = (kind: 'dissolve' | 'fade') => ({ index: 1, at: 30, before: 6, after: 6, kind, color: '#000000' }) as Parameters<typeof joinGraph>[0]
  const fx = (w: number, h: number): string => ffLook([{ name: 'colorBoost' }], w, h)
  type TClip = Omit<typeof clip, 'dynamic'> & { dynamic?: DynamicLook; crop?: { x: number; y: number; w: number; h: number }; flip?: 'h'; in?: number }
  const clips: TClip[] = [
    clip,
    { ...clip, in: 1.5, crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, flip: 'h' },
    { ...clip, dynamic: { options: [[{ name: 'colorBoost' }], [{ name: 'sepia' }]], frames: 15, pick: 'cycle', seed: 3 } },
    { ...clip, item: project.media[1] }
  ]
  const settings = project.render
  const segs = clips.flatMap((c, ci) =>
    looks.map((l, li) => {
      const range = { skip: ci, lead: li, count: 40 }
      const seg = { clip: c, look: l, play: 60, skip: ci, lead: li }
      return {
        key: segmentKey(c, 90, 60, settings, l, '10|20', '', range),
        keyGpu: segmentKey(c, 90, 60, settings, l, '10|20', 'nv', range),
        picture: c.item?.kind === 'image' ? '' : segmentPicture(seg, FPS, fx)
      }
    })
  )
  return {
    segments: segs,
    background: plans.map((p) => (p ? { key: p.key, file: p.file, frames: p.frames, pieces: p.pieces.map((x) => x.key) } : null)),
    backgroundJobs: pieces.map((p) => {
      const job = bgPieceJob(p, W, H, FPS)
      return { key: p.key, inputs: job.inputs.map((a) => (typeof a === 'string' ? a : String(a))), graph: job.graph }
    }),
    framed: looks.map((l) => [framedGraph(clip, l, () => '', false), framedGraph(clip, l, () => '', true), framedGraph(clip, l, () => '', false, true)]),
    joins: (['dissolve', 'fade'] as const).map((k) => joinGraph(joinOf(k), 960, 1080, FPS)),
    shaped: (['radialWipe', 'lumaWipe', 'breathe'] as const).map((kind) => shapedGraph({ index: 1, at: 30, before: 6, after: 6, kind, color: '#000000', params: txParams({}) }, 960, 1080).graph)
  }
}

test('SDR output: background keys, graphs and encoder arguments match the goldens', () => {
  const now = JSON.parse(JSON.stringify(snapshot()))
  assert.ok(now.background.some((b: unknown) => b), 'the fixture plans background segments')
  if (process.env.UPDATE_GOLDEN === '1' || !existsSync(GOLDEN)) {
    writeFileSync(GOLDEN, JSON.stringify(now, null, 1) + '\n')
    return
  }
  assert.deepEqual(now, JSON.parse(readFileSync(GOLDEN, 'utf8')))
})
