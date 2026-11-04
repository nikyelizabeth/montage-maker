import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import { produce } from 'immer'
import { plainStack } from '../src/main/graphs'
import { cornerMask, isRounded, ringSource, shadowSource } from '../src/main/panelEdgesGraph'
import { ffOpacity } from '../src/shared/montage/panelOpacity'
import { sceneGraph } from '../src/main/sceneGraph'
import { generateArrangement, sceneTimeline } from '../src/shared/montage/generate'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { cleanBorder, cleanColor, cleanRadius, cleanShadow, copyEdges, edgesOf, effRadius, laneEdges, normalizeEdges, ringCoverage, roundedCoverage } from '../src/shared/montage/panelEdges'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { scenePlans } from './sceneFixture'

const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [i % 4] })
const arr = (p: Project): Arrangement => p.arrangement as unknown as Arrangement

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout: 4 }
  const r = { media: Array.from({ length: 8 }, (_, i) => item(i)), audio: [], render, panels: normalizePanels([], 4), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('edges: unset means none; an old project has no edges, plain graph and the same lanes', () => {
  const p = project()
  assert.deepEqual(edgesOf(arr(p).scenes[0].panels[0]), {})
  assert.deepEqual(laneEdges(arr(p).scenes[0].panels[0]), {})
  const tl = sceneTimeline(arr(p), p.media, 0)
  assert.ok(tl.lanes.every((l) => !('edges' in l)))
  const loaded = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(arr(loaded).scenes, arr(p).scenes)
  const { project: pr, plans, files } = scenePlans({}, ['2x1'], 2)
  const g = sceneGraph(plans[0], files[0], pr.render).graph
  assert.ok(!g.includes('geq') && !g.includes('boxblur') && g.includes('xstack'))
})

test('edges: junk is dropped, numbers clamped, defaults filled', () => {
  assert.equal(cleanBorder({ w: 0, color: '#fff' }), undefined)
  assert.equal(cleanBorder({ w: 'x' }), undefined)
  assert.deepEqual(cleanBorder({ w: 6.4, color: '#FF8800', a: 2 }), { w: 6, color: '#ff8800' })
  assert.deepEqual(cleanBorder({ w: 999, color: 'red', a: 0.5 }), { w: 200, color: '#ffffff', a: 0.5 })
  assert.equal(cleanRadius(0), undefined)
  assert.equal(cleanRadius(-4), undefined)
  assert.equal(cleanRadius(12.6), 13)
  assert.equal(cleanRadius(1e9), 2000)
  assert.deepEqual(cleanShadow({ dx: 'a', blur: -3 }), { dx: 0, dy: 0, blur: 0, color: '#000000' })
  assert.equal(cleanShadow(5), undefined)
  assert.equal(cleanColor('#12345g'), undefined)
  assert.equal(effRadius(500, 100, 60), 30)
  const a = arr(project())
  assert.equal(normalizeEdges(a), a)
  const bad = produce(a, (d) => {
    ;(d.scenes[0].panels[0] as { border?: unknown }).border = { w: 'x' }
    d.scenes[0].panels[1].radius = 20.4
    ;(d.scenes[0].panels[2] as { shadow?: unknown }).shadow = { dx: 5, blur: 4, color: '#112233' }
  })
  const fixed = normalizeEdges(bad)
  const ps = fixed.scenes[0].panels
  assert.ok(!('border' in ps[0]))
  assert.equal(ps[1].radius, 20)
  assert.deepEqual(ps[2].shadow, { dx: 5, dy: 0, blur: 4, color: '#112233' })
  assert.equal(normalizeEdges(fixed), fixed)
})

test('edges: they are saved in the project file and load back unchanged', () => {
  const p = produce(project(), (d) => {
    const s = arr(d as Project).scenes[0].panels[0]
    s.border = { w: 6, color: '#ffffff', a: 0.5 }
    s.radius = 24
    s.shadow = { dx: 8, dy: 8, blur: 10, color: '#000000', a: 0.5 }
  })
  const back = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(arr(back).scenes[0].panels[0].border, { w: 6, color: '#ffffff', a: 0.5 })
  assert.equal(arr(back).scenes[0].panels[0].radius, 24)
  assert.equal(arr(back).scenes[0].panels[0].shadow?.blur, 10)
  assert.equal(back.version, 4)
  const tl = sceneTimeline(arr(back), back.media, 0)
  assert.equal(tl.lanes[0].edges?.radius, 24)
  assert.equal(tl.lanes[1].edges, undefined)
  assert.equal(plainStack({ mediaBackground: false, plainGrid: true, background: '#000000', rects: [{ w: 1, h: 1 }], lanes: tl.lanes, panels: 4 }), false)
})

test('edges: the op sets, merges and clears fields; it undoes as one step; refusals', () => {
  const p = project()
  const scene = arr(p).scenes[0].id
  const run = (base: Project, args: Record<string, unknown>): Project => {
    const batch = { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.setEdges', args: { scene, panel: 'p1', ...args } }] }
    assert.equal(planBatch(base, batch, 'user', ctx, 0).ok, true, JSON.stringify(args))
    return produce(base, (d) => applyProjectBatch(d, batch as never, ctx))
  }
  const a = run(p, { borderW: 6, radius: 30, shadow: true })
  assert.deepEqual(arr(a).scenes[0].panels[0].border, { w: 6, color: '#ffffff' })
  assert.equal(arr(a).scenes[0].panels[0].radius, 30)
  assert.deepEqual(arr(a).scenes[0].panels[0].shadow, { dx: 8, dy: 8, blur: 10, color: '#000000', a: 0.5 })
  assert.ok(!('border' in arr(p).scenes[0].panels[0]))
  const b = run(a, { borderColor: '#FF0000', borderOpacity: 0.4, shadowBlur: 3 })
  assert.deepEqual(arr(b).scenes[0].panels[0].border, { w: 6, color: '#ff0000', a: 0.4 })
  assert.equal(arr(b).scenes[0].panels[0].shadow?.blur, 3)
  assert.equal(arr(b).scenes[0].panels[0].radius, 30)
  const c = run(b, { borderW: 0, radius: 0, shadow: false })
  assert.deepEqual(edgesOf(arr(c).scenes[0].panels[0]), {})
  assert.ok(!('border' in arr(c).scenes[0].panels[0]) && !('radius' in arr(c).scenes[0].panels[0]) && !('shadow' in arr(c).scenes[0].panels[0]))
  const bad = { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.setEdges', args: { scene, panel: 'p1', borderColor: 'red' } }] }
  assert.equal(planBatch(p, bad, 'user', ctx, 0).ok, false)
  const gone = { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.setEdges', args: { scene, panel: 'nope', radius: 4 } }] }
  assert.equal(planBatch(p, gone, 'user', ctx, 0).ok, false)
})

test('edges: Apply to all panels copies to the scene or to every scene', () => {
  const base = produce(project(), (d) => {
    const s = arr(d as Project).scenes
    s[0].panels[0].border = { w: 4, color: '#00ff00' }
    s[0].panels[0].radius = 16
  })
  const scene = produce(arr(base), (d) => void copyEdges(d, arr(base).scenes[0].id, 'p1', 'scene'))
  assert.ok(scene.scenes[0].panels.every((q) => q.radius === 16 && q.border?.w === 4))
  assert.ok(scene.scenes.slice(1).every((s) => s.panels.every((q) => !('radius' in q))))
  const all = produce(arr(base), (d) => void copyEdges(d, arr(base).scenes[0].id, 'p1', 'project'))
  assert.ok(all.scenes.every((s) => s.panels.every((q) => q.radius === 16)))
  // A panel without edges copies "none" to the others.
  const cleared = produce(all, (d) => {
    delete d.scenes[0].panels[0].radius
    delete d.scenes[0].panels[0].border
    copyEdges(d, d.scenes[0].id, 'p1', 'scene')
  })
  assert.ok(cleared.scenes[0].panels.every((q) => !('radius' in q) && !('border' in q)))
  const batch = { v: 1, label: 'x', ops: [{ id: 'o1', op: 'panel.copyEdges', args: { scene: arr(base).scenes[0].id, panel: 'p1', to: 'scene' } }] }
  assert.equal(planBatch(base, batch, 'user', ctx, 0).ok, true)
})

test('edges: the scene graph overlays border, corners and shadow, in the stacking order, with namespaced labels', () => {
  const { project: pr, plans, files } = scenePlans({}, ['2x1'], 2)
  const plan = plans[0]
  const lanes = plan.timeline.lanes.map((l, i) => (i === 0 ? { ...l, edges: { border: { w: 6, color: '#ffffff' }, radius: 20, shadow: { dx: 8, dy: 8, blur: 10, color: '#000000', a: 0.5 } } } : l))
  const g = sceneGraph({ ...plan, timeline: { ...plan.timeline, lanes } }, files[0], pr.render).graph
  assert.ok(!g.includes('xstack'))
  assert.match(g, /overlay=x=0:y=0:shortest=1/)
  assert.match(g, /boxblur=luma_radius=0:chroma_radius=0:alpha_radius=10:alpha_power=2/)
  assert.match(g, /\[b0\]\[h0\]overlay=.*\[c0\];\[c0\]\[p0\]overlay=/)
  const named = sceneGraph({ ...plan, timeline: { ...plan.timeline, lanes } }, files[0], pr.render, 0, 'z').graph
  assert.ok(!/(^|[^a-z])\[(?:[sbcegh]|p)\d+\]/.test(named.replace(/\[z[a-z0-9]+\]/g, '')))
})

// --- FFmpeg draws what the shared coverage maths says (the Preview draws the same shapes) ------------------------

const env = { fps: 30, hdr: false, gfx: '' }
const W = 200
const H = 160
const PX = 50
const PY = 40
const PW = 100
const PH = 80

function exportFrame(edges: { border?: { w: number; color: string; a?: number }; radius?: number; shadow?: { dx: number; dy: number; blur: number; color: string; a?: number } }, opacity = 1, fmt = 'rgb24'): Buffer {
  const parts: string[] = [`color=c=0x808080:s=${W}x${H}:r=30,format=yuv420p[b0]`, `color=c=0x404040:s=${PW}x${PH}:r=30,format=yuv420p,trim=start_frame=0,setpts=PTS-STARTPTS[e0]`]
  const a8 = Math.round(opacity * 255)
  // The chain `sceneGraph` builds for a panel with edges.
  if (edges.border) parts.push(`${ringSource(PW, PH, edges, env)}[g0]`, `[e0][g0]overlay=x=0:y=0:shortest=1[f0]`)
  else parts.push(`[e0]null[f0]`)
  if (isRounded(edges, PW, PH)) parts.push(`${cornerMask(PW, PH, edges.radius, a8, env)}[m0]`, `[f0][m0]alphamerge[p0]`)
  else parts.push(`[f0]null${ffOpacity(opacity)}[p0]`)
  let from = '[b0]'
  if (edges.shadow) {
    const sh = shadowSource(PW, PH, edges.shadow, edges.radius, env)
    parts.push(`${sh.source}[h0]`, `[b0][h0]overlay=x=${PX + sh.x}:y=${PY + sh.y}:eof_action=pass:repeatlast=0[c0]`)
    from = '[c0]'
  }
  parts.push(`${from}[p0]overlay=x=${PX}:y=${PY}:eof_action=pass:repeatlast=0[o]`, `[o]format=${fmt}[v]`)
  const r = spawnSync(ffmpegPath as unknown as string, ['-v', 'error', '-filter_complex', parts.join(';'), '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
  assert.equal(r.status, 0, r.stderr?.toString())
  return r.stdout
}

const red = (f: Buffer, x: number, y: number): number => f[(y * W + x) * 3]

test('FFmpeg draws the border, rounded corners and opacity as the shared coverage maths says', () => {
  const radius = 20
  const bw = 6
  const f = exportFrame({ border: { w: bw, color: '#ffffff' }, radius })
  let worst = 0
  let where = ''
  const bad: string[] = []
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      const cov = roundedCoverage(x, y, PW, PH, radius)
      const ring = Math.min(cov, ringCoverage(x, y, PW, PH, radius, bw))
      const pic = 0x40 * (1 - ring) + 255 * ring
      const want = 0x80 * (1 - cov) + pic * cov
      const d = Math.abs(red(f, PX + x, PY + y) - want)
      if (d > 6) bad.push(`(${x},${y}):${red(f, PX + x, PY + y)}/${Math.round(want)}`)
      if (d > worst) {
        worst = d
        where = `(${x},${y}) got ${red(f, PX + x, PY + y)} want ${want} cov ${cov} ring ${ring}`
      }
    }
  }
  assert.ok(worst <= 6, `largest difference ${worst} at ${where}\n${bad.length} bad: ${bad.slice(0, 40).join(' ')}`)
  // Outside the panel nothing changed; the very corner is the background.
  assert.ok(Math.abs(red(f, 10, 10) - 0x80) <= 2)
  assert.ok(Math.abs(red(f, PX, PY) - 0x80) <= 2)
})

test('FFmpeg: border only (no radius) and a half-opaque border blend over the picture', () => {
  const f = exportFrame({ border: { w: 6, color: '#ffffff', a: 0.5 } })
  // Middle of the top edge: half way between the picture (0x40) and white.
  assert.ok(Math.abs(red(f, PX + 50, PY + 2) - Math.round((0x40 + 255) / 2)) <= 4)
  assert.ok(Math.abs(red(f, PX + 50, PY + 40) - 0x40) <= 2)
  // The picture's corner is square.
  assert.ok(red(f, PX, PY) > 0x80)
})

test('FFmpeg: opacity and rounded corners combine; the shadow is blurred, offset and behind the panel', () => {
  const half = exportFrame({ radius: 20 }, 0.5)
  assert.ok(Math.abs(red(half, PX + 50, PY + 40) - Math.round((0x40 + 0x80) / 2)) <= 3)
  const f = exportFrame({ radius: 20, shadow: { dx: 10, dy: 10, blur: 4, color: '#000000', a: 0.5 } })
  // Inside the shadow, outside the panel: the background darkened by the shadow's 50 %.
  assert.ok(Math.abs(red(f, PX + PW + 1, PY + 40) - 0x40) <= 4, `got ${red(f, PX + PW + 1, PY + 40)}`)
  // Far from the panel: untouched; under the panel: the picture.
  assert.ok(Math.abs(red(f, 190, 10) - 0x80) <= 2)
  assert.ok(Math.abs(red(f, PX + 50, PY + 40) - 0x40) <= 2)
  // The shadow's edge fades (blur): just outside its offset rectangle it is lighter than inside.
  assert.ok(red(f, PX + PW + 10 + 6, PY + 40) > red(f, PX + PW + 1, PY + 40))
})

test('FFmpeg: the alpha expressions work on 10-bit planes (HDR export) too', () => {
  const env10 = { fps: 30, hdr: true, gfx: '' }
  const mask = cornerMask(PW, PH, 20, 255, env10)
  assert.match(mask, /gray10le/)
  const graph = `color=c=0x404040:s=${PW}x${PH}:r=30,format=yuv420p10le[a];${mask}[m];[a][m]alphamerge,alphaextract,format=gray10le[v]`
  const r = spawnSync(ffmpegPath as unknown as string, ['-v', 'error', '-filter_complex', graph, '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
  assert.equal(r.status, 0, r.stderr?.toString())
  const at = (x: number, y: number): number => r.stdout.readUInt16LE((y * PW + x) * 2)
  assert.ok(at(50, 40) >= 1020 && at(0, 0) <= 3, `centre ${at(50, 40)} corner ${at(0, 0)}`)
  assert.match(ringSource(PW, PH, { border: { w: 4, color: '#ffffff' }, radius: 10 }, env10), /1023/)
})
