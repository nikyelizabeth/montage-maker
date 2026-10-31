import assert from 'node:assert/strict'
import { test } from 'node:test'
import { maskInput, shapedGraph, shapedKey } from '../src/main/txgraph'
import { effectiveArrangement, resolveEffects, storePicks, type Scoped, type TransitionRule } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import { laneJoins, mixAt, trimsOf } from '../src/shared/montage/transitions'
import { compile, ffOf, ffZoom, maskFrames, txParams, txProgress, txShape, zoomBox, type Ex, type ShapedKind } from '../src/shared/montage/txmath'
import { normalizePanels } from '../src/shared/project'
import { CUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings, type Transition } from '../src/shared/types'

const KINDS: ShapedKind[] = ['spiral', 'pulseZoom', 'radialWipe', 'breathe', 'tunnel', 'lumaWipe', 'lumaWipeInverse']
const SETTINGS = [{}, { direction: 'ccw' as const, intensity: 1, softness: 0 }, { intensity: 0, softness: 1 }]

/** FFmpeg's expression language as JavaScript (for the functions the shapes use). */
function ffEval(ff: string): (env: Record<string, number>) => number {
  const js = ff
    .replace(/\bclip\(/g, 'clip3(')
    .replace(/\b(atan2|hypot|floor|sin)\(/g, 'Math.$1(')
    .replace(/\{(P|U|V|L|W|H)\}/g, 'e.$1')
  return new Function('e', `const clip3 = (x, a, b) => Math.min(b, Math.max(a, x)); return ${js};`) as (env: Record<string, number>) => number
}

test('each shaped kind has one definition: its FFmpeg, JavaScript and evaluated forms agree', () => {
  let rnd = 12345
  const r = (): number => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648)
  for (const kind of KINDS) {
    for (const t of SETTINGS) {
      const shape = txShape(kind, txParams(t))
      for (const ex of [shape.mask, shape.zoomA, shape.zoomB] as Ex[]) {
        const js = compile(ex)
        const ff = ffEval(ex.ff)
        for (let i = 0; i < 200; i++) {
          const env = { P: r(), U: r(), V: r(), L: r(), W: 640, H: 360 }
          const v = ex.ev(env)
          assert.ok(Number.isFinite(v), `${kind} ${JSON.stringify(t)}`)
          assert.ok(Math.abs(js(env.P, env.U, env.V, env.L, env.W, env.H) - v) < 1e-9, `${kind} js`)
          assert.ok(Math.abs(ff(env) - v) < 1e-9, `${kind} ff ${ex.ff.slice(0, 80)}`)
        }
      }
      // The GLSL form names only the shader's variables and functions.
      assert.doesNotMatch(shape.mask.gl, /\{|Math\.|\bclip\(/, kind)
    }
  }
})

test('masks open from nothing to everything, never going back, and zooms start and end unzoomed', () => {
  const n = 24
  for (const kind of KINDS) {
    for (const t of SETTINGS) {
      const shape = txShape(kind, txParams(t))
      const f = compile(shape.mask)
      const grid: [number, number, number][] = []
      for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) for (const L of [0.1, 0.5, 0.9]) grid.push([(x + 0.5) / 16, (y + 0.5) / 9, L])
      const at = (P: number): number[] => grid.map(([U, V, L]) => f(P, U, V, L, 640, 360))
      let prev = at(0)
      assert.ok(prev.every((v) => v < 0.05), `${kind} starts covered`)
      for (let k = 0; k < n; k++) {
        const cur = at(txProgress(k, n))
        cur.forEach((v, i) => assert.ok(v >= prev[i] - 1e-9 && v >= 0 && v <= 1, `${kind} ${JSON.stringify(t)} frame ${k}`))
        prev = cur
      }
      assert.ok(at(1).every((v) => v > 0.95), `${kind} ends open`)
      const z = (e: Ex, P: number): number => e.ev({ P, U: 0, V: 0, L: 0, W: 640, H: 360 })
      for (let k = 0; k <= 20; k++) assert.ok(z(shape.zoomA, k / 20) >= 1 && z(shape.zoomB, k / 20) >= 1, kind)
      assert.ok(Math.abs(z(shape.zoomA, 0) - 1) < 1e-9 && Math.abs(z(shape.zoomB, 1) - 1) < 1e-9, `${kind} zoom continuity`)
    }
  }
})

test('wipe geometry: the radial wipe starts at twelve o clock and sweeps clockwise (or anticlockwise)', () => {
  const cw = compile(txShape('radialWipe', txParams({ softness: 0 })).mask)
  const ccw = compile(txShape('radialWipe', txParams({ softness: 0, direction: 'ccw' })).mask)
  // A quarter of the way: the top-right quadrant is open clockwise, the top-left anticlockwise.
  const P = 0.3
  assert.equal(cw(P, 0.75, 0.25, 0, 640, 360), 1)
  assert.equal(cw(P, 0.25, 0.25, 0, 640, 360), 0)
  assert.equal(ccw(P, 0.25, 0.25, 0, 640, 360), 1)
  assert.equal(ccw(P, 0.75, 0.25, 0, 640, 360), 0)
  // Luma wipes: the bright part first, or the dark part first.
  const luma = compile(txShape('lumaWipe', txParams({ softness: 0 })).mask)
  const inverse = compile(txShape('lumaWipeInverse', txParams({ softness: 0 })).mask)
  assert.ok(luma(0.3, 0.5, 0.5, 0.95, 640, 360) > luma(0.3, 0.5, 0.5, 0.05, 640, 360))
  assert.ok(inverse(0.3, 0.5, 0.5, 0.05, 640, 360) > inverse(0.3, 0.5, 0.5, 0.95, 640, 360))
})

test('frame mathematics: progress, mask frames and the zoom box the preview copies', () => {
  const j = { index: 1, at: 10, before: 4, after: 4, kind: 'radialWipe' as const, color: '#000000', params: txParams({}) }
  const m = mixAt(j, 3)
  assert.deepEqual(m, { show: 'shaped', p: 4 / 9 })
  assert.equal(txProgress(0, 8), 1 / 9)
  const frames = [...maskFrames(txShape('radialWipe', j.params).mask, 32, 18, 8)]
  assert.equal(frames.length, 8)
  assert.ok(frames.every((f) => f.length === 32 * 18))
  // Opening only: each pixel's weight never drops from one frame to the next.
  for (let k = 1; k < 8; k++) frames[k].forEach((v, i) => assert.ok(v >= frames[k - 1][i]))
  assert.deepEqual(zoomBox(1, 640, 360), { sw: 640, sh: 360, ox: 0, oy: 0 })
  assert.deepEqual(zoomBox(1.25, 640, 360), { sw: 800, sh: 450, ox: 80, oy: 45 })
  assert.deepEqual(zoomBox(1.003, 641, 361), { sw: 643, sh: 362, ox: 1, oy: 0 })
  // No zoom, no scaling in the export.
  assert.equal(ffZoom(txShape('radialWipe', j.params).zoomA, 640, 360, 8), '')
  assert.match(ffZoom(txShape('tunnel', j.params).zoomA, 640, 360, 8), /scale=w='trunc\(640\*.*eval=frame.*crop=640:360/)
})

test('export graphs: pixel masks come in raw, luma masks from the outgoing picture, even masks are a blend', () => {
  const join = (kind: ShapedKind) => ({ index: 1, at: 8, before: 4, after: 4, kind, color: '#000000', params: txParams({}) })
  const radial = shapedGraph(join('radialWipe'), 320, 180)
  assert.ok(radial.mask && radial.graph.includes('[2:v]split=3') && radial.graph.includes('maskedmerge'))
  const luma = shapedGraph(join('lumaWipe'), 320, 180)
  assert.ok(!luma.mask && luma.graph.includes("geq=lum='255*") && luma.graph.includes('extractplanes=y'))
  const breathe = shapedGraph(join('breathe'), 320, 180)
  assert.ok(!breathe.mask && breathe.graph.includes("blend=all_expr='A+(B-A)*") && breathe.graph.includes('eval=frame'))
  // Dissolves and fades keep their cache keys; shaped kinds key their settings.
  assert.deepEqual(shapedKey({ index: 1, at: 8, before: 4, after: 4, kind: 'dissolve', color: '#000000' }), [])
  assert.notDeepEqual(shapedKey(join('spiral')), shapedKey({ ...join('spiral'), params: txParams({ intensity: 1 }) }))
  // The luma mask's FFmpeg form is a plain expression of the geq variables.
  assert.doesNotMatch(ffOf(txShape('lumaWipe', txParams({})).mask, { P: '(N+1)/9', L: 'clip((p(X,Y)-16)/219,0,1)', U: '(X+0.5)/W', V: '(Y+0.5)/H', W: 'W', H: 'H' }), /\{/)
})

test('mask frames on stdin: shared between joins of one style, identical to a fresh generation', async () => {
  const join = (at: number) => ({ index: 1, at, before: 3, after: 3, kind: 'spiral' as const, color: '#000000', params: txParams({ intensity: 0.7 }) })
  const all = async (it: AsyncIterable<Uint8Array>) => {
    const out: Uint8Array[] = []
    for await (const f of it) out.push(f)
    return out
  }
  const a = maskInput(join(10), 64, 36, 30)
  const b = maskInput(join(40), 64, 36, 30)
  assert.deepEqual(a.args, ['-f', 'rawvideo', '-pix_fmt', 'gray', '-s', '64x36', '-r', '30', '-i', 'pipe:0'])
  const [fa, fb] = await Promise.all([all(a.input!), all(b.input!)])
  assert.equal(fa.length, 6)
  assert.ok(fa.every((f, i) => f === fb[i]))
  assert.deepEqual(fa, [...maskFrames(txShape('spiral', join(0).params).mask, 64, 36, 6)])
  assert.equal(maskInput({ ...join(10), kind: 'breathe' }, 64, 36, 30).input, undefined)
})

test('clamping: a shaped transition too long for its clips plays as a cut, and nothing moves in time', () => {
  const fps = 30
  const tunnel: Transition = { kind: 'tunnel', duration: 1, intensity: 0.7 }
  const clips = [
    { start: 0, duration: 2, hold: 0 },
    { start: 2, duration: 0.4, hold: 0, transition: tunnel },
    { start: 2.4, duration: 2, hold: 0, transition: tunnel },
    { start: 4.4, duration: 2, hold: 0, transition: { ...tunnel, kind: 'spiral' as const } }
  ]
  const j = laneJoins(clips, fps, CUT)
  // The 0.4 s clip can't give 15 frames each side: both of its joins are cuts.
  assert.deepEqual(j.short, [1, 2])
  assert.equal(j.joins.length, 1)
  assert.equal(j.joins[0].kind, 'spiral')
  assert.equal(j.joins[0].at, 132)
  assert.deepEqual(j.joins[0].params, txParams({ intensity: 0.7 }))
  // Trims come out of the pictures' own frames; every clip keeps its start and length.
  const trims = trimsOf(j.joins)
  assert.deepEqual(trims(3), { head: 15, tail: 0 })
  assert.deepEqual(trims(2), { head: 0, tail: 15 })
})

test('a transition kind this version does not know (hand-edited or newer file) plays as a dissolve', () => {
  const odd = { kind: 'crossDissolve', duration: 0.5 } as unknown as Transition
  const j = laneJoins([{ start: 0, duration: 2, hold: 0 }, { start: 2, duration: 2, hold: 0, transition: odd }], 30, CUT)
  assert.equal(j.joins.length, 1)
  assert.equal(j.joins[0].kind, 'dissolve')
  assert.equal(j.joins[0].params, undefined)
})

function project(over: Partial<RenderSettings> = {}, n = 40): Project {
  const media: MediaItem[] = Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image',
    naturalDuration: null,
    width: 1920,
    height: 1080,
    durationOverride: 1.5,
    filter: 'inherit',
    panels: []
  }))
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 31 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

test('a pool of shaped transitions: weighted random, no immediate repeats, Hard Cut where none occurs', () => {
  const pool: Scoped<TransitionRule> = {
    mode: 'override',
    value: {
      pick: 'random',
      options: [
        { kind: 'spiral', duration: 0.4 },
        { kind: 'tunnel', duration: 0.4 },
        { kind: 'lumaWipe', duration: 0.4 }
      ],
      weights: [3, 1, 1],
      noRepeat: true,
      every: 2
    }
  }
  const p = project({ effects: { transition: pool } }, 120)
  const a = structuredClone(p.arrangement)
  const r = resolveEffects(a, p.render, p.seed)
  storePicks(a, r.made, r.stale)
  const lane = effectiveArrangement({ ...p, arrangement: a }).scenes[0].panels[0].clips
  const kinds = lane.slice(1).map((c) => c.transition?.kind ?? 'cut')
  kinds.forEach((k, i) => (i % 2 === 0 ? assert.equal(k, 'cut', `boundary ${i + 1}`) : assert.notEqual(k, 'cut')))
  const used = kinds.filter((k) => k !== 'cut')
  used.forEach((k, i) => i > 0 && assert.notEqual(k, used[i - 1]))
  // Weights give approximate proportions: the heavier option is the most common.
  const count = (k: string): number => used.filter((x) => x === k).length
  assert.ok(count('spiral') > count('tunnel') && count('spiral') > count('lumaWipe'), JSON.stringify({ s: count('spiral'), t: count('tunnel'), l: count('lumaWipe') }))
})
