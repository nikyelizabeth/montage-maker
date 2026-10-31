import type { Transition, TransitionKind } from '../types'

/**
 * Shaped transitions (everything except cut, dissolve and fade), written once and emitted three
 * ways: FFmpeg expressions (zooms, luma masks), GLSL (the preview) and JavaScript (the export's
 * spatial masks, made in-process because FFmpeg's per-pixel expressions are too slow at 1080p).
 *
 * Each kind is a mask - the weight of the incoming picture at each pixel - plus an optional zoom of
 * each picture about its centre. Variables: P progress (0..1, never reaching either end), U and V
 * the pixel centre (0..1, y down), L the outgoing picture's luma there (0..1), W and H the picture
 * size in pixels.
 */
export interface Ex {
  ff: string
  gl: string
  js: string
  ev: (e: Env) => number
  /** Which variables it reads (bit flags below). */
  uses: number
  /** Its value when it reads none. */
  value?: number
}

export interface Env {
  P: number
  U: number
  V: number
  L: number
  W: number
  H: number
}

const USES_P = 1
const USES_UV = 2
const USES_L = 4

/** Bumped whenever a shaped transition's look changes, so their cached joins are made again. */
export const TX_PIPELINE = 1

export type ShapedKind = Exclude<TransitionKind, 'cut' | 'dissolve' | 'fade'>

const SHAPED: ReadonlySet<string> = new Set<ShapedKind>(['spiral', 'pulseZoom', 'radialWipe', 'breathe', 'tunnel', 'lumaWipe', 'lumaWipeInverse'])

/** False for kinds this version doesn't know (a hand-edited or newer file); those play as a dissolve. */
export const isShaped = (k: TransitionKind): k is ShapedKind => SHAPED.has(k)

// Full precision, so every form computes exactly the same numbers.
const fmt = (v: number): string => String(v)
const glNum = (v: number): string => {
  const s = fmt(Math.abs(v))
  const f = /[.e]/.test(s) ? s : `${s}.0`
  return v < 0 ? `(-${f})` : f
}

export const num = (v: number): Ex => ({ ff: v < 0 ? `(${fmt(v)})` : fmt(v), gl: glNum(v), js: v < 0 ? `(${fmt(v)})` : fmt(v), ev: () => v, uses: 0, value: v })

const variable = (name: keyof Env, gl: string, uses: number): Ex => ({ ff: `{${name}}`, gl, js: name, ev: (e) => e[name], uses })
export const P = variable('P', 'uP', USES_P)
export const U = variable('U', 'q.x', USES_UV)
export const V = variable('V', 'q.y', USES_UV)
export const L = variable('L', 'lum', USES_L)
export const W = variable('W', 'uSize.x', 0)
export const H = variable('H', 'uSize.y', 0)

const lift = (x: Ex | number): Ex => (typeof x === 'number' ? num(x) : x)
const fold = (e: Ex): Ex => (e.uses === 0 && !/\{[WH]\}/.test(e.ff) ? num(e.ev({ P: 0, U: 0, V: 0, L: 0, W: 0, H: 0 })) : e)

function binary(a0: Ex | number, b0: Ex | number, op: '+' | '-' | '*' | '/', f: (x: number, y: number) => number): Ex {
  const [a, b] = [lift(a0), lift(b0)]
  if (op === '+' && a.value === 0) return b
  if ((op === '+' || op === '-') && b.value === 0) return a
  if (op === '*' && (a.value === 0 || b.value === 0)) return num(0)
  if (op === '*' && a.value === 1) return b
  if ((op === '*' || op === '/') && b.value === 1) return a
  return fold({
    ff: `(${a.ff}${op}${b.ff})`,
    gl: `(${a.gl}${op}${b.gl})`,
    js: `(${a.js}${op}${b.js})`,
    ev: (e) => f(a.ev(e), b.ev(e)),
    uses: a.uses | b.uses
  })
}

export const add = (a: Ex | number, b: Ex | number): Ex => binary(a, b, '+', (x, y) => x + y)
export const sub = (a: Ex | number, b: Ex | number): Ex => binary(a, b, '-', (x, y) => x - y)
export const mul = (a: Ex | number, b: Ex | number): Ex => binary(a, b, '*', (x, y) => x * y)
export const div = (a: Ex | number, b: Ex | number): Ex => binary(a, b, '/', (x, y) => x / y)

type Form = (...args: string[]) => string
const named =
  (name: string): Form =>
  (...a) =>
    `${name}(${a.join(',')})`

function call(forms: { ff: Form; gl: Form; js: Form }, f: (...v: number[]) => number, ...args0: (Ex | number)[]): Ex {
  const args = args0.map(lift)
  return fold({
    ff: forms.ff(...args.map((a) => a.ff)),
    gl: forms.gl(...args.map((a) => a.gl)),
    js: forms.js(...args.map((a) => a.js)),
    ev: (e) => f(...args.map((a) => a.ev(e))),
    uses: args.reduce((u, a) => u | a.uses, 0)
  })
}

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (t: number): number => t * t * (3 - 2 * t)

// FFmpeg has no clamp-to-unit, fract or smoothstep, so those are spelt out there.
/** Clamped to 0..1. */
export const cl = (x: Ex | number): Ex => call({ ff: (a) => `clip(${a},0,1)`, gl: (a) => `clamp(${a},0.0,1.0)`, js: named('cl') }, clamp01, x)
export const floor = (x: Ex | number): Ex => call({ ff: named('floor'), gl: named('floor'), js: named('Math.floor') }, Math.floor, x)
export const sin = (x: Ex | number): Ex => call({ ff: named('sin'), gl: named('sin'), js: named('Math.sin') }, Math.sin, x)
export const atan2 = (y: Ex | number, x: Ex | number): Ex => call({ ff: named('atan2'), gl: named('atan'), js: named('Math.atan2') }, Math.atan2, y, x)
export const hypot = (x: Ex | number, y: Ex | number): Ex => call({ ff: named('hypot'), gl: named('hyp'), js: named('Math.hypot') }, Math.hypot, x, y)
/** Fractional part. */
export const fr = (x: Ex | number): Ex => call({ ff: (a) => `(${a}-floor(${a}))`, gl: named('fract'), js: named('fr') }, (v) => v - Math.floor(v), x)
/** Smoothstep of an already clamped 0..1 value. */
export const sm = (x: Ex | number): Ex => call({ ff: (a) => `(${a}*${a}*(3-2*${a}))`, gl: named('sm'), js: named('sm') }, smooth, x)

/** FFmpeg form with its variables bound (`{P}` etc. become the given expressions). */
export function ffOf(e: Ex, vars: Partial<Record<keyof Env, string>>): string {
  let s = e.ff
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(`(${v})`)
  return s
}

export const GL_PRELUDE = `float sm(float t) { return t * t * (3.0 - 2.0 * t); }
float hyp(float x, float y) { return length(vec2(x, y)); }`

const JS_PRELUDE = 'const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), fr = (x) => x - Math.floor(x), sm = (t) => t * t * (3 - 2 * t);'

/** The JavaScript form compiled (main process and tests only: the renderer's policy forbids eval). */
export function compile(e: Ex): (P: number, U: number, V: number, L: number, W: number, H: number) => number {
  return new Function('P', 'U', 'V', 'L', 'W', 'H', `${JS_PRELUDE} return ${e.js};`) as (P: number, U: number, V: number, L: number, W: number, H: number) => number
}

export const readsPixels = (e: Ex): boolean => (e.uses & USES_UV) !== 0
export const readsLuma = (e: Ex): boolean => (e.uses & USES_L) !== 0

// ---- The kinds ----

export interface TxParams {
  direction: 1 | -1
  intensity: number
  softness: number
}

export function txParams(t: Pick<Transition, 'direction' | 'intensity' | 'softness'>): TxParams {
  const unit = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? clamp01(v) : d)
  return { direction: t.direction === 'ccw' ? -1 : 1, intensity: unit(t.intensity, 0.5), softness: unit(t.softness, 0.3) }
}

export interface TxShape {
  /** Weight of the incoming picture at each pixel, 0..1. */
  mask: Ex
  /** Zoom of the outgoing / incoming picture about its centre (P only; never below 1). */
  zoomA: Ex
  zoomB: Ex
}

const TAU = Math.PI * 2

/** Distance from the centre in pixels, 0 there and 1 in the corners. */
const radius = (): Ex => div(hypot(mul(sub(U, 0.5), W), mul(sub(V, 0.5), H)), hypot(mul(W, 0.5), mul(H, 0.5)))

/** Angle from twelve o'clock, 0..1, clockwise (or anticlockwise for direction -1). */
const angle = (dir: 1 | -1): Ex => fr(add(div(atan2(mul(mul(sub(U, 0.5), W), dir), mul(sub(V, 0.5), mul(H, -1))), TAU), 1))

/** 0 until progress reaches `key`, then 1 across a soft edge (`scale` narrows it). */
const reveal = (key: Ex, soft: number, scale = 1): Ex => {
  const e = (0.02 + 0.3 * soft) * scale
  return sm(cl(div(sub(mul(P, 1 + e), key), e)))
}

export function txShape(kind: ShapedKind, p: TxParams): TxShape {
  const I = p.intensity
  const none = num(1)
  switch (kind) {
    case 'radialWipe':
      return { mask: reveal(angle(p.direction), p.softness), zoomA: none, zoomB: none }
    case 'spiral': {
      const turns = 1 + 3 * I
      const a = angle(p.direction)
      const theta = add(floor(add(sub(mul(radius(), turns), a), 0.5)), a)
      // The edge is relative to one winding, so the arms stay distinct.
      return { mask: reveal(cl(div(theta, turns + 1)), p.softness, 1 / (turns + 1)), zoomA: none, zoomB: none }
    }
    case 'tunnel':
      return { mask: reveal(radius(), p.softness), zoomA: add(1, mul(1.2 * I, mul(P, P))), zoomB: add(1, mul(0.6 * I, mul(sub(1, P), sub(1, P)))) }
    case 'pulseZoom': {
      const z = add(1, mul(0.5 * I, sin(mul(P, Math.PI))))
      return { mask: sm(cl(add(div(sub(P, 0.5), 0.1 + 0.6 * p.softness), 0.5))), zoomA: z, zoomB: z }
    }
    case 'breathe':
      return { mask: sm(P), zoomA: add(1, mul(0.15 * I, sm(P))), zoomB: add(1, mul(0.15 * I, sub(1, sm(P)))) }
    case 'lumaWipe':
      return { mask: reveal(sub(1, L), p.softness), zoomA: none, zoomB: none }
    case 'lumaWipeInverse':
      return { mask: reveal(L, p.softness), zoomA: none, zoomB: none }
  }
}

/** Progress at frame k of an n-frame transition (the weights a dissolve uses). */
export const txProgress = (k: number, n: number): number => (k + 1) / (n + 1)

/**
 * A zoom as the export does it: the picture scaled to whole pixels, then cropped back from the
 * centre (rounded down). The preview samples source = (output + offset) / scaled size.
 */
export function zoomBox(z: number, w: number, h: number): { sw: number; sh: number; ox: number; oy: number } {
  const sw = Math.trunc(w * z + 0.5)
  const sh = Math.trunc(h * z + 0.5)
  return { sw, sh, ox: Math.floor((sw - w) / 2), oy: Math.floor((sh - h) / 2) }
}

/** FFmpeg filters zooming a w x h, n-frame input by `z` (empty when it never zooms). */
export function ffZoom(z: Ex, w: number, h: number, n: number): string {
  if (z.value === 1) return ''
  const Z = ffOf(z, { P: `(n+1)/${n + 1}` })
  const sw = `trunc(${w}*${Z}+0.5)`
  const sh = `trunc(${h}*${Z}+0.5)`
  return `,scale=w='${sw}':h='${sh}':eval=frame:flags=bilinear,crop=${w}:${h}:x='floor((${sw}-${w})/2)':y='floor((${sh}-${h})/2)':exact=1`
}

/** The mask of every frame as 8-bit grey rows (w x h each), for the export. */
export function* maskFrames(mask: Ex, w: number, h: number, n: number): Generator<Uint8Array> {
  const f = compile(mask)
  for (let k = 0; k < n; k++) {
    const P = txProgress(k, n)
    const buf = new Uint8Array(w * h)
    let i = 0
    for (let y = 0; y < h; y++) {
      const V = (y + 0.5) / h
      for (let x = 0; x < w; x++) buf[i++] = Math.round(clamp01(f(P, (x + 0.5) / w, V, 0, w, h)) * 255)
    }
    yield buf
  }
}

export const TRANSITION_LABELS: Record<TransitionKind, string> = {
  cut: 'Hard cut',
  fade: 'Fade through colour',
  dissolve: 'Cross-dissolve',
  spiral: 'Spiral',
  pulseZoom: 'Pulse zoom',
  radialWipe: 'Radial wipe',
  breathe: 'Breathe',
  tunnel: 'Tunnel',
  lumaWipe: 'Luma wipe',
  lumaWipeInverse: 'Inverse luma wipe'
}

/** What each kind does. Several are this app's own interpretation of a common name. */
export const TRANSITION_HELP: Record<TransitionKind, string> = {
  cut: 'The next picture replaces the last one at once.',
  fade: 'The outgoing picture fades to a colour, then the incoming one fades in from it.',
  dissolve: 'The incoming picture gradually shows through the outgoing one.',
  spiral: "This app's own spiral: the incoming picture is revealed along a spiral arm sweeping out from the centre. Intensity sets the number of turns; direction sets the sweep.",
  pulseZoom: "This app's own pulse: both pictures punch in towards the centre, swapping at the peak, and the incoming one settles back to normal size. Intensity sets the zoom; softness widens the swap.",
  radialWipe: 'A clock hand sweeps round from twelve o\'clock, revealing the incoming picture behind it. Direction sets the sweep; softness blurs the edge.',
  breathe: "This app's own breath: a slow, eased crossfade in which the outgoing picture gently swells and the incoming one settles from slightly enlarged. Intensity sets how far they swell.",
  tunnel: "This app's own tunnel: the outgoing picture rushes towards you while the incoming one opens from the centre in a growing circle, settling from a close-up. Intensity sets the zoom; softness blurs the circle's edge.",
  lumaWipe: 'The incoming picture appears first where the outgoing picture is brightest, spreading to its darkest parts. Softness blurs the edge.',
  lumaWipeInverse: 'The incoming picture appears first where the outgoing picture is darkest, spreading to its brightest parts. Softness blurs the edge.'
}

/** Which settings a kind uses. */
export function txSettings(kind: TransitionKind): { color: boolean; direction: boolean; intensity: boolean; softness: boolean } {
  return {
    color: kind === 'fade',
    direction: kind === 'radialWipe' || kind === 'spiral',
    intensity: kind === 'spiral' || kind === 'tunnel' || kind === 'pulseZoom' || kind === 'breathe',
    softness: kind === 'radialWipe' || kind === 'spiral' || kind === 'tunnel' || kind === 'pulseZoom' || kind === 'lumaWipe' || kind === 'lumaWipeInverse'
  }
}
