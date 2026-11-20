/**
 * Built-in timeline generators (CE-generators).
 *
 * Design (CP1): reuse the black-filler path — `ClipInstance.sourceId: null` → export
 * `encodeSegment` lavfi branch / preview empty cell — with an optional `generator` descriptor.
 * No second clip→pixels pipeline. Disabled clips ignore `generator` (stay black/silent).
 *
 * Video: solid / bars / gradient = lavfi (`color` / `smptebars`|`pal75bars` / `geq`).
 * Countdown + missing = SVG → PNG (same as burn-in; vendor FFmpeg has no drawtext).
 * Audio: bars 1 kHz @ −18 dBFS and countdown beeps via lavfi `sine` (never the RT engine).
 */
import {
  CREDITS_FEATURE,
  CREDITS_MAX_ROWS,
  CREDITS_MAX_TEXT,
  CREDITS_RENDER_VERSION,
  cleanCredits,
  creditsFrameSvg,
  creditsLabel,
  DEFAULT_CREDITS,
  paintCredits,
  type CreditsSpec
} from './credits'
import { frameLen as editFrameLen, onGrid as snapEditSeconds } from './frameGrid'
import { hashString } from './ids'
import type { Arrangement, ClipInstance, ScenePanel } from './model'

export const GENERATORS_FEATURE = 'core-edit-generators'
export { CREDITS_FEATURE, DEFAULT_CREDITS }
export type { CreditsSpec }

/** Tone level for colour bars (broadcast reference). */
export const BARS_TONE_DB = -18
export const BARS_TONE_HZ = 1000

export type BarsStandard = 'smpte' | 'ebu'
export type GeneratorKind = 'solid' | 'bars' | 'gradient' | 'countdown' | 'credits'

export type ClipGenerator =
  | { kind: 'solid'; color: string }
  | { kind: 'bars'; standard: BarsStandard; tone?: boolean; label?: boolean }
  | { kind: 'gradient'; from: string; to: string; angle?: number }
  | { kind: 'countdown'; from: number; beep?: boolean; twoPop?: boolean }
  | { kind: 'credits'; credits: CreditsSpec }

/** Stable defaults for the Library › Generators menu. */
export const DEFAULT_SOLID: ClipGenerator = { kind: 'solid', color: '#000000' }
export const DEFAULT_BARS: ClipGenerator = { kind: 'bars', standard: 'smpte', tone: true, label: true }
export const DEFAULT_GRADIENT: ClipGenerator = { kind: 'gradient', from: '#1a1a2e', to: '#e94560', angle: 90 }
export const DEFAULT_COUNTDOWN: ClipGenerator = { kind: 'countdown', from: 5, beep: true, twoPop: true }
export const DEFAULT_CREDITS_GEN: ClipGenerator = { kind: 'credits', credits: DEFAULT_CREDITS }

const HEX = /^#([0-9a-fA-F]{6})$/
const BARS: readonly BarsStandard[] = ['smpte', 'ebu']

export function isHexColor(s: string): boolean {
  return HEX.test(s)
}

/** Normalize #rgb / #rrggbb / 0xrrggbb → #rrggbb, or null. */
export function cleanHexColor(v: unknown, fallback = '#000000'): string {
  if (typeof v !== 'string') return fallback
  let s = v.trim()
  if (/^0x[0-9a-fA-F]{6}$/i.test(s)) s = `#${s.slice(2)}`
  if (/^#[0-9a-fA-F]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`
  return HEX.test(s) ? s.toLowerCase() : fallback
}

/** FFmpeg colour spelling (matches graphs.ffColor for black). */
export function ffGenColor(hex: string): string {
  const c = cleanHexColor(hex)
  return c === '#000000' ? 'black' : `0x${c.slice(1)}`
}

function clampInt(n: unknown, lo: number, hi: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback
  return Math.max(lo, Math.min(hi, Math.round(n)))
}

/**
 * Validate / normalize a generator. Unknown `kind` → null (caller paints missing filler).
 * Extra fields on known kinds are dropped.
 */
export function cleanGenerator(v: unknown): ClipGenerator | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const kind = o.kind
  if (kind === 'solid') return { kind: 'solid', color: cleanHexColor(o.color, '#808080') }
  if (kind === 'bars') {
    const standard = typeof o.standard === 'string' && (BARS as readonly string[]).includes(o.standard) ? (o.standard as BarsStandard) : 'smpte'
    return {
      kind: 'bars',
      standard,
      tone: o.tone === false ? false : true,
      label: o.label === false ? false : true
    }
  }
  if (kind === 'gradient') {
    const angle = typeof o.angle === 'number' && Number.isFinite(o.angle) ? ((o.angle % 360) + 360) % 360 : 90
    return { kind: 'gradient', from: cleanHexColor(o.from, '#000000'), to: cleanHexColor(o.to, '#ffffff'), angle }
  }
  if (kind === 'countdown') {
    return {
      kind: 'countdown',
      from: clampInt(o.from, 1, 30, 5),
      beep: o.beep === false ? false : true,
      twoPop: o.twoPop === false ? false : true
    }
  }
  if (kind === 'credits') {
    const credits = cleanCredits(o.credits) ?? cleanCredits(DEFAULT_CREDITS)
    if (!credits) return null
    return { kind: 'credits', credits }
  }
  return null
}

export function isKnownGenerator(v: unknown): v is ClipGenerator {
  return cleanGenerator(v) !== null
}

/** True when the clip is a generator source (not disabled). */
export function clipHasGenerator(c: Pick<ClipInstance, 'disabled' | 'sourceId' | 'generator'>): boolean {
  return !c.disabled && !c.sourceId && !!c.generator
}

export function effectiveGenerator(c: Pick<ClipInstance, 'disabled' | 'sourceId' | 'generator'>): ClipGenerator | null {
  if (c.disabled || c.sourceId) return null
  return cleanGenerator(c.generator)
}

/** Unknown / corrupt generator on a null-source clip → missing filler (this build). */
export function isMissingGenerator(c: Pick<ClipInstance, 'disabled' | 'sourceId' | 'generator'>): boolean {
  return !c.disabled && !c.sourceId && c.generator != null && cleanGenerator(c.generator) === null
}

export function generatorLabel(g: ClipGenerator | null | undefined): string {
  if (!g) return 'Missing generator'
  switch (g.kind) {
    case 'solid':
      return `Solid ${g.color}`
    case 'bars':
      return g.standard === 'ebu' ? 'EBU colour bars' : 'SMPTE colour bars'
    case 'gradient':
      return 'Gradient matte'
    case 'countdown':
      return `Countdown ${g.from}`
    case 'credits':
      return creditsLabel(g.credits)
  }
}

export function arrangementUsesGenerators(a: Arrangement): boolean {
  return a.scenes.some((s) => s.panels.some((p) => p.clips.some((c) => !!c.generator)))
}

/** Cache / segment key fragment (deterministic). */
export function generatorKeyPart(g: ClipGenerator | null | undefined): string {
  const c = cleanGenerator(g)
  if (!c) return g ? 'missing' : ''
  switch (c.kind) {
    case 'solid':
      return `solid:${c.color}`
    case 'bars':
      return `bars:${c.standard}:${c.tone ? 1 : 0}:${c.label ? 1 : 0}`
    case 'gradient':
      // v2: centred geq (REVIEW-1.6.17 M2) — segments cached with the old formula are not reused.
      return `grad2:${c.from}:${c.to}:${c.angle ?? 90}`
    case 'countdown':
      return `cd:${c.from}:${c.beep ? 1 : 0}:${c.twoPop ? 1 : 0}`
    case 'credits': {
      // v2 (REVIEW-1.6.17 H3): hash the whole cleaned spec so any text/speed/column/fade edit re-renders.
      const j = JSON.stringify(c.credits)
      return `credits2:${CREDITS_RENDER_VERSION}:${hashString(j)}.${hashString(j, 0x9e3779b9)}`
    }
  }
}

/**
 * Longest `generatorJson` op argument: the JSON of the largest spec `cleanGenerator` keeps
 * (credits: CREDITS_MAX_ROWS rows of two CREDITS_MAX_TEXT fields, every char escaped at most ×2)
 * plus room for the row structure (REVIEW-1.6.17 H2).
 */
export const GENERATOR_JSON_MAX = CREDITS_MAX_ROWS * (CREDITS_MAX_TEXT * 2 * 2 + 64) + 1024

export interface GenVideoSize {
  w: number
  h: number
  fps: number
}

/**
 * Lavfi video source string for solid / bars / gradient.
 * Countdown and missing need SVG frames (see `generatorFrameSvg`) — returns null.
 */
export function lavfiVideoSource(g: ClipGenerator, size: GenVideoSize): string | null {
  const { w, h, fps } = size
  const s = `${Math.max(2, Math.round(w))}x${Math.max(2, Math.round(h))}`
  const r = Number.isFinite(fps) && fps > 0 ? fps : 30
  switch (g.kind) {
    case 'solid':
      return `color=c=${ffGenColor(g.color)}:s=${s}:r=${r}`
    case 'bars':
      return g.standard === 'ebu' ? `pal75bars=size=${s}:rate=${r}` : `smptebars=size=${s}:rate=${r}`
    case 'gradient': {
      const a = ((g.angle ?? 90) * Math.PI) / 180
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      // 0° = left→right, 90° = top→bottom (CSS-like). Centred like the preview canvas gradient
      // (`paintGenerator`, see `gradientT`), sampled at pixel centres (REVIEW-1.6.17 M2).
      const hyp = Math.hypot(w, h)
      const t = `clip(((X+0.5-${w / 2})*${cos.toFixed(6)}+(Y+0.5-${h / 2})*${sin.toFixed(6)})/${hyp.toFixed(6)}+0.5,0,1)`
      const [fr, fg, fb] = hexRgb(g.from)
      const [tr, tg, tb] = hexRgb(g.to)
      const expr = (a0: number, a1: number): string => `${a0}+(${a1}-${a0})*${t}`
      return (
        `color=c=black:s=${s}:r=${r},format=rgb24,` +
        `geq=r='${expr(fr, tr)}':g='${expr(fg, tg)}':b='${expr(fb, tb)}'`
      )
    }
    case 'countdown':
    case 'credits':
      return null
  }
}

/**
 * Gradient position 0..1 at point (x, y) of a w×h frame: the same line the preview canvas gradient
 * uses (centred, from centre − d·len to centre + d·len, len = half the diagonal). Export's geq
 * expression in `lavfiVideoSource` is this formula at pixel centres.
 */
export function gradientT(x: number, y: number, w: number, h: number, angle = 90): number {
  const a = (angle * Math.PI) / 180
  const t = ((x - w / 2) * Math.cos(a) + (y - h / 2) * Math.sin(a)) / Math.hypot(w, h) + 0.5
  return Math.max(0, Math.min(1, t))
}

/** Continuous 1 kHz tone at −18 dBFS for colour bars (lavfi). */
export function lavfiBarsTone(sampleRate = 48000): string {
  const amp = Math.pow(10, BARS_TONE_DB / 20)
  return `sine=frequency=${BARS_TONE_HZ}:sample_rate=${sampleRate},volume=${amp.toFixed(8)}`
}

/**
 * Countdown audio plan: short beep at each whole second; optional 2-pop (1-frame 1 kHz) when the
 * displayed number is 2. Caller builds lavfi/sine clips or Web Audio from this.
 */
export interface CountdownBeep {
  /** Seconds from clip start. */
  at: number
  /** Duration seconds. */
  duration: number
  hz: number
  levelDb: number
  /** True for the classic 2-pop pulse. */
  twoPop?: boolean
}

export function countdownBeeps(g: Extract<ClipGenerator, { kind: 'countdown' }>, clipDuration: number, fps: number): CountdownBeep[] {
  if (!g.beep && !g.twoPop) return []
  const F = Number.isFinite(fps) && fps > 0 ? fps : 30
  const frame = 1 / F
  const out: CountdownBeep[] = []
  const seconds = Math.max(1, Math.ceil(clipDuration - 1e-9))
  for (let i = 0; i < seconds; i++) {
    const shown = Math.max(1, g.from - i)
    const at = i
    if (g.twoPop && shown === 2) {
      out.push({ at, duration: frame, hz: BARS_TONE_HZ, levelDb: BARS_TONE_DB, twoPop: true })
    } else if (g.beep) {
      out.push({ at, duration: Math.min(0.1, Math.max(frame, clipDuration - at)), hz: BARS_TONE_HZ, levelDb: BARS_TONE_DB })
    }
  }
  return out.filter((b) => b.at < clipDuration - 1e-9)
}

/**
 * Beeps heard in a window of a countdown clip (REVIEW-1.6.17 M7). Times stay clip-local like the
 * digits (`generatorFrameSvg` draws frame `skip + i` at clip-local seconds), so a window that starts
 * `localStart` seconds into the clip (panel offset, scene trim) keeps each beep on its number.
 * Returned `at` is relative to the window start; beeps cut by the window edges are shortened.
 */
export function countdownBeepsInWindow(
  g: Extract<ClipGenerator, { kind: 'countdown' }>,
  clipDuration: number,
  fps: number,
  localStart: number,
  windowLen: number
): CountdownBeep[] {
  const end = localStart + windowLen
  const out: CountdownBeep[] = []
  for (const b of countdownBeeps(g, clipDuration, fps)) {
    const s = Math.max(b.at, localStart)
    const e = Math.min(b.at + b.duration, end)
    if (e - s <= 1e-9) continue
    out.push({ ...b, at: s - localStart, duration: e - s })
  }
  return out
}

/** Whether this generator contributes export/preview tone (not RT). */
export function generatorHasTone(g: ClipGenerator): boolean {
  if (g.kind === 'bars') return g.tone !== false
  if (g.kind === 'countdown') return !!(g.beep || g.twoPop)
  return false
}

function hexRgb(hex: string): [number, number, number] {
  const c = cleanHexColor(hex)
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
}

export function svgEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Deterministic mono 16-bit WAV bytes for a sine (preview blob URL; export uses lavfi instead).
 * Sample-exact for the given rate/duration.
 */
export function sineWavBytes(hz: number, levelDb: number, sampleRate: number, durationSec: number): Uint8Array {
  const n = Math.max(1, Math.round(durationSec * sampleRate))
  const amp = Math.pow(10, levelDb / 20)
  const data = new ArrayBuffer(44 + n * 2)
  const v = new DataView(data)
  const w = (o: number, s: string): void => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i))
  }
  w(0, 'RIFF')
  v.setUint32(4, 36 + n * 2, true)
  w(8, 'WAVE')
  w(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  w(36, 'data')
  v.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) {
    const s = Math.sin((2 * Math.PI * hz * i) / sampleRate) * amp
    v.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(s * 32767))), true)
  }
  return new Uint8Array(data)
}

/**
 * Full-frame SVG for one countdown / credits / missing / labelled-bars frame (sharp + preview canvas).
 * `localSec` = seconds into the clip (for countdown digit / credits scroll).
 * `clipDurationSec` is required for credits fit-to-duration (defaults to localSec+1 when omitted).
 */
export function generatorFrameSvg(
  g: ClipGenerator | null,
  size: GenVideoSize,
  localSec: number,
  clipDurationSec?: number
): string {
  const W = Math.max(2, Math.round(size.w))
  const H = Math.max(2, Math.round(size.h))
  if (!g) {
    return slateSvg(W, H, 'Missing generator', 'This build does not know this generator')
  }
  if (g.kind === 'credits') {
    const dur = clipDurationSec && clipDurationSec > 0 ? clipDurationSec : Math.max(localSec + 1 / Math.max(1, size.fps), 1)
    return creditsFrameSvg(g.credits, size, localSec, dur)
  }
  if (g.kind === 'countdown') {
    const n = Math.max(1, g.from - Math.floor(Math.max(0, localSec)))
    const font = Math.round(Math.min(W, H) * 0.42)
    const text = String(n)
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
      `<rect width="100%" height="100%" fill="#000000"/>` +
      `<text x="${W / 2}" y="${H / 2 + font * 0.35}" text-anchor="middle" ` +
      `font-family="Consolas,Menlo,monospace" font-size="${font}" fill="#ffffff">${svgEscape(text)}</text>` +
      `</svg>`
    )
  }
  if (g.kind === 'bars' && g.label !== false) {
    const label = g.standard === 'ebu' ? 'EBU bars · 1 kHz −18 dBFS' : 'SMPTE bars · 1 kHz −18 dBFS'
    const font = Math.max(14, Math.round(Math.min(W, H) * 0.04))
    // Transparent overlay label (composited onto bars in export/preview).
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
      `<text x="${font}" y="${H - font}" text-anchor="start" font-family="Consolas,Menlo,monospace" ` +
      `font-size="${font}" fill="white" fill-opacity="0.92" stroke="black" stroke-width="${Math.max(1, Math.round(font / 10))}" ` +
      `paint-order="stroke">${svgEscape(label)}</text></svg>`
    )
  }
  // Solid / gradient / unlabelled bars: no SVG (pure lavfi / canvas fill).
  return ''
}

function slateSvg(W: number, H: number, title: string, sub: string): string {
  const font = Math.max(18, Math.round(Math.min(W, H) * 0.06))
  const subFont = Math.max(12, Math.round(font * 0.55))
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="100%" height="100%" fill="#2a2a2a"/>` +
    `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="${font}" fill="#f0f0f0">${svgEscape(title)}</text>` +
    `<text x="${W / 2}" y="${H / 2 + font}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="${subFont}" fill="#b0b0b0">${svgEscape(sub)}</text>` +
    `</svg>`
  )
}

/**
 * Paint a generator into a 2D canvas (preview). For bars without a bitmap, draws a simple bar
 * pattern so preview stays useful offline; export uses real smptebars/pal75bars.
 */
export function paintGenerator(
  ctx: CanvasRenderingContext2D,
  g: ClipGenerator | null,
  size: GenVideoSize,
  localSec: number,
  clipDurationSec?: number
): void {
  const W = size.w
  const H = size.h
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (!g) {
    ctx.fillStyle = '#2a2a2a'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#f0f0f0'
    ctx.font = `${Math.max(14, Math.round(Math.min(W, H) * 0.06))}px sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('Missing generator', W / 2, H / 2)
    ctx.restore()
    return
  }
  if (g.kind === 'credits') {
    ctx.restore()
    const dur = clipDurationSec && clipDurationSec > 0 ? clipDurationSec : Math.max(localSec + 1 / Math.max(1, size.fps), 1)
    paintCredits(ctx, g.credits, size, localSec, dur)
    return
  }
  if (g.kind === 'solid') {
    ctx.fillStyle = g.color
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
    return
  }
  if (g.kind === 'gradient') {
    const rad = ((g.angle ?? 90) * Math.PI) / 180
    const cx = W / 2
    const cy = H / 2
    const len = Math.hypot(W, H) / 2
    const x0 = cx - Math.cos(rad) * len
    const y0 = cy - Math.sin(rad) * len
    const x1 = cx + Math.cos(rad) * len
    const y1 = cy + Math.sin(rad) * len
    const grad = ctx.createLinearGradient(x0, y0, x1, y1)
    grad.addColorStop(0, g.from)
    grad.addColorStop(1, g.to)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
    return
  }
  if (g.kind === 'bars') {
    paintBarsPattern(ctx, W, H, g.standard)
    if (g.label !== false) {
      const label = g.standard === 'ebu' ? 'EBU bars · 1 kHz −18 dBFS' : 'SMPTE bars · 1 kHz −18 dBFS'
      const font = Math.max(12, Math.round(Math.min(W, H) * 0.04))
      ctx.font = `${font}px Consolas,Menlo,monospace`
      ctx.lineWidth = Math.max(1, Math.round(font / 10))
      ctx.strokeStyle = '#000'
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'left'
      ctx.strokeText(label, font, H - font)
      ctx.fillText(label, font, H - font)
    }
    ctx.restore()
    return
  }
  // countdown (credits handled above)
  if (g.kind !== 'countdown') {
    ctx.restore()
    return
  }
  const n = Math.max(1, g.from - Math.floor(Math.max(0, localSec)))
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#fff'
  ctx.font = `bold ${Math.round(Math.min(W, H) * 0.42)}px Consolas,Menlo,monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(n), W / 2, H / 2)
  ctx.restore()
}

/** Approximate SMPTE / EBU bar stripes for preview (export uses lavfi filters). */
function paintBarsPattern(ctx: CanvasRenderingContext2D, W: number, H: number, standard: BarsStandard): void {
  const colors =
    standard === 'ebu'
      ? ['#ffffff', '#ffff00', '#00ffff', '#00ff00', '#ff00ff', '#ff0000', '#0000ff', '#000000']
      : ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0']
  const n = colors.length
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[i]
    ctx.fillRect(Math.floor((i * W) / n), 0, Math.ceil(W / n) + 1, H)
  }
  // Pluge / bottom strip hint
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, Math.floor(H * 0.75), W, H)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(Math.floor(W * 0.1), Math.floor(H * 0.75), Math.floor(W * 0.15), Math.floor(H * 0.25))
}

export type ClipRef = { scene: string; panel: string; clip: string }

/**
 * Insert a generator clip (`sourceId: null` + `generator`) on a lane, same placement rules as
 * a black gap. Returns the new clip ref or null.
 */
export function insertGeneratorClip(
  a: Arrangement,
  sceneId: string,
  panelId: string,
  before: string | null,
  generator: ClipGenerator,
  seconds: number,
  fps: number
): ClipRef | null {
  const g = cleanGenerator(generator)
  if (!g) return null
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((p) => p.id === panelId)
  if (!scene || !panel || panel.mirrorOf !== null || panel.locked === true) return null
  const dur = Math.max(editFrameLen(fps), snapEditSeconds(seconds, fps))
  const i = before === null ? panel.clips.length : panel.clips.findIndex((c) => c.id === before)
  const at = i < 0 ? panel.clips.length : i
  const base = `${panel.id}.gen.${panel.clips.length}`
  let unique = base
  let n = 2
  while (panel.clips.some((c) => c.id === unique)) unique = `${base}~${n++}`
  const clip: ClipInstance = {
    id: unique,
    sourceId: null,
    start: 0,
    duration: dur,
    hold: 0,
    filter: 'none',
    generator: g,
    title: generatorLabel(g)
  }
  panel.clips.splice(at, 0, clip)
  return { scene: sceneId, panel: panelId, clip: unique }
}

/** Patch generator params on a clip (keeps sourceId null). */
export function setClipGenerator(c: ClipInstance, generator: ClipGenerator | null): void {
  if (generator === null) {
    delete c.generator
    return
  }
  const g = cleanGenerator(generator)
  if (!g) return
  // The title follows the generator while it is still the automatic label (no stale "Countdown 5"
  // after changing to 3); a title the user typed is kept.
  const auto = !c.title || c.title === generatorLabel(c.generator ?? null)
  c.sourceId = null
  c.generator = g
  if (auto) c.title = generatorLabel(g)
}

/** Own (non-mirror) panel under playhead, or first own panel. */
export function generatorDropTarget(
  a: Arrangement,
  now: number,
  preferredPanel?: string | null
): { scene: string; panel: string; before: string | null } | null {
  const scene =
    a.scenes.find((s) => now >= s.start && now < s.start + s.duration) ?? a.scenes[a.scenes.length - 1]
  if (!scene) return null
  const own = (p: ScenePanel): boolean => p.mirrorOf === null && p.locked !== true
  const panel =
    (preferredPanel ? scene.panels.find((p) => p.id === preferredPanel && own(p)) : undefined) ??
    scene.panels.find(own)
  if (!panel) return null
  const local = Math.max(0, now - scene.start + (panel.offset || 0))
  const before = panel.clips.find((c) => c.start >= local - 1e-9)?.id ?? null
  return { scene: scene.id, panel: panel.id, before }
}
