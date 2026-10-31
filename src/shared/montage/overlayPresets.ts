import type { OverlayPreset, OverlayPresetKind } from './model'

/**
 * The app's own animated overlays, drawn with plain canvas 2D calls. The preview draws them live;
 * the export has the hidden drawing window run the same code into a looping clip with transparency.
 * Every preset is a function of the loop phase (0..1) and repeats exactly, so a clip of one loop
 * repeats without a jump. Randomness is seeded, so the same settings always look the same.
 */

/** Bump when any preset's drawing changes, so cached export clips are drawn again. */
export const PRESET_VERSION = 1
/** Seconds of one loop at speed 1. */
export const PRESET_LOOP = 4

export interface PresetInfo {
  label: string
  /** What the app draws for this name (all are this app's own interpretation). */
  help: string
  /** Whether the colour setting applies, and its default. */
  color?: string
  /** Blend that suits it when added. */
  blend: 'normal' | 'screen' | 'add'
}

export const OVERLAY_PRESETS: Record<OverlayPresetKind, PresetInfo> = {
  hearts: { label: 'Hearts', help: 'Hearts drifting upwards, swaying and fading in and out.', color: '#ff4f8b', blend: 'normal' },
  spirals: { label: 'Spirals', help: 'Spiral arms turning slowly about the centre.', color: '#9b7bff', blend: 'screen' },
  colors: { label: 'Colors', help: 'Soft washes of colour drifting across the picture and changing hue.', blend: 'screen' },
  hypnotique: { label: 'Hypnotique', help: 'This app\'s interpretation: concentric rings flowing outwards from the centre.', color: '#ffffff', blend: 'screen' },
  fiveD: {
    label: '5D',
    help: 'This app\'s interpretation: a tunnel of nested squares in changing colours, turning as it rushes towards you.',
    blend: 'screen'
  },
  rainbow: { label: 'Rainbow', help: 'A soft rainbow arc whose bands shimmer.', blend: 'screen' },
  twist: { label: 'Twist', help: 'This app\'s interpretation: coloured ribbons waving across the picture, twisting as they go.', blend: 'screen' },
  circles: { label: 'Circles', help: 'Soft circles of light (bokeh) floating and pulsing.', color: '#ffe6a8', blend: 'screen' },
  colorRain: { label: 'Color Rain', help: 'Streaks of colour falling like rain.', blend: 'add' },
  oldVhs: {
    label: 'Old VHS',
    help: 'Tape look: scanlines, a rolling tracking band with colour fringes, specks and darker edges.',
    blend: 'normal'
  },
  lensFlares: { label: 'Subtle Lens Flares', help: 'A faint light source drifting near a corner, with flare rings and a streak.', blend: 'add' }
}

export const PRESET_KINDS = Object.keys(OVERLAY_PRESETS) as OverlayPresetKind[]

/** The canvas 2D calls the presets use (a real context, onscreen or offscreen, fits). */
export interface Ctx2D {
  globalAlpha: number
  globalCompositeOperation: string
  fillStyle: unknown
  strokeStyle: unknown
  lineWidth: number
  lineCap: string
  save(): void
  restore(): void
  translate(x: number, y: number): void
  rotate(a: number): void
  clearRect(x: number, y: number, w: number, h: number): void
  fillRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  bezierCurveTo(a: number, b: number, c: number, d: number, e: number, f: number): void
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number): void
  fill(): void
  stroke(): void
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): { addColorStop(o: number, c: string): void }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): { addColorStop(o: number, c: string): void }
}

const TAU = Math.PI * 2

/** Frames of one loop at `fps` (the export's clip length). */
export function presetLoopFrames(p: OverlayPreset, fps: number): number {
  return Math.max(2, Math.round((PRESET_LOOP * fps) / presetSpeed(p)))
}

export const presetSpeed = (p: OverlayPreset): number => Math.min(8, Math.max(0.125, p.speed ?? 1))
export const presetIntensity = (p: OverlayPreset): number => Math.min(1, Math.max(0, p.intensity ?? 0.5))

/**
 * Loop phase at frame `k` of the montage. Loops run on the montage's clock, not from each layer's
 * start, so one drawn loop serves every layer with the same look (and a preset on two clips in a
 * row carries on across the cut).
 */
export function presetPhase(p: OverlayPreset, k: number, fps: number): number {
  const n = presetLoopFrames(p, fps)
  return (((k % n) + n) % n) / n
}

/** Settings that change the picture (for cache keys). */
export function presetKey(p: OverlayPreset): string {
  return [PRESET_VERSION, p.kind, p.color ?? '', presetIntensity(p).toFixed(3), presetSpeed(p).toFixed(3), p.seed ?? 0].join('|')
}

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const KIND_SEED: Record<OverlayPresetKind, number> = {
  hearts: 11,
  spirals: 23,
  colors: 37,
  hypnotique: 41,
  fiveD: 53,
  rainbow: 67,
  twist: 71,
  circles: 83,
  colorRain: 97,
  oldVhs: 101,
  lensFlares: 113
}

function rgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  const v = m ? parseInt(m[1], 16) : 0xffffff
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
const rgba = (c: [number, number, number], a: number): string => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(4)})`
const hsla = (h: number, s: number, l: number, a: number): string => `hsla(${(((h % 360) + 360) % 360).toFixed(2)},${s}%,${l}%,${Math.max(0, Math.min(1, a)).toFixed(4)})`
/** Fractional part, always 0..1. */
const fr = (x: number): number => x - Math.floor(x)

/**
 * Draws preset `p` at loop phase `phase` (0..1) onto a cleared `w`×`h` canvas. Sizes follow the
 * box, so a smaller preview canvas shows the same picture.
 */
export function drawPreset(g: Ctx2D, p: OverlayPreset, w: number, h: number, phase: number): void {
  const info = OVERLAY_PRESETS[p.kind]
  if (!info) return
  const I = presetIntensity(p)
  const r = rng(KIND_SEED[p.kind] * 1000003 + (p.seed ?? 0) * 7919)
  const col = rgb(p.color ?? info.color ?? '#ffffff')
  const S = Math.min(w, h)
  const t = fr(phase)
  g.save()
  switch (p.kind) {
    case 'hearts': {
      const n = Math.round(6 + 26 * I)
      for (let i = 0; i < n; i++) {
        const x0 = r()
        const o = r()
        const k = 1 + Math.floor(r() * 2)
        const s = S * (0.035 + 0.06 * r())
        const light = r()
        const u = fr(t * k + o)
        const y = h * (1.1 - 1.2 * u)
        const x = x0 * w + Math.sin(TAU * (u * 2 + o)) * S * 0.04
        g.globalAlpha = Math.sin(Math.PI * u) * (0.45 + 0.5 * I)
        g.fillStyle = rgba([Math.min(255, col[0] + 40 * light), Math.min(255, col[1] + 40 * light), Math.min(255, col[2] + 40 * light)], 1)
        g.save()
        g.translate(x, y)
        g.rotate(Math.sin(TAU * (u + o)) * 0.3)
        heart(g, s)
        g.restore()
      }
      break
    }
    case 'spirals': {
      const arms = 3 + Math.round(3 * I)
      const R = Math.hypot(w, h) / 2
      g.strokeStyle = rgba(col, 0.25 + 0.45 * I)
      g.lineWidth = S * 0.008 * (1 + 2 * I)
      g.lineCap = 'round'
      for (let j = 0; j < arms; j++) {
        g.beginPath()
        for (let q = 0; q <= 160; q++) {
          const rr = (q / 160) * R
          const a = (j * TAU) / arms + (rr / R) * TAU * 1.25 + t * TAU
          const x = w / 2 + Math.cos(a) * rr
          const y = h / 2 + Math.sin(a) * rr
          if (q) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      break
    }
    case 'colors': {
      const n = 4
      for (let i = 0; i < n; i++) {
        const fx = 1 + Math.floor(r() * 2)
        const fy = 1 + Math.floor(r() * 2)
        const o = r()
        const hue = r() * 360 + t * 360
        const x = w * (0.5 + 0.4 * Math.sin(TAU * (fx * t + o)))
        const y = h * (0.5 + 0.4 * Math.cos(TAU * (fy * t + o * 1.7)))
        const rad = Math.max(w, h) * 0.6
        const gr = g.createRadialGradient(x, y, 0, x, y, rad)
        gr.addColorStop(0, hsla(hue, 90, 60, 0.18 + 0.4 * I))
        gr.addColorStop(1, hsla(hue, 90, 60, 0))
        g.fillStyle = gr
        g.fillRect(0, 0, w, h)
      }
      break
    }
    case 'hypnotique': {
      const n = 12
      const R = Math.hypot(w, h) / 2
      g.strokeStyle = rgba(col, 1)
      g.lineWidth = (R / n) * 0.42
      // Rings move two places per loop and fade out by the edge, so the loop repeats exactly.
      for (let k = -2; k < n; k++) {
        const z = (k + t * 2) / n
        if (z <= 0 || z >= 1) continue
        g.globalAlpha = (0.15 + 0.4 * I) * (1 - z)
        g.beginPath()
        g.arc(w / 2, h / 2, z * R, 0, TAU)
        g.stroke()
      }
      break
    }
    case 'fiveD': {
      const n = 10
      const D = Math.max(w, h) * 1.3
      g.lineWidth = S * 0.006 * (1 + 2 * I)
      for (let k = 0; k < n; k++) {
        const z = (k + t) / n
        const size = z * z * D
        g.save()
        g.translate(w / 2, h / 2)
        g.rotate(z * Math.PI * 0.5 + (t * Math.PI) / 2)
        g.strokeStyle = hsla(z * 300 + t * 360, 95, 60, (0.2 + 0.6 * I) * Math.min(1, z * 3))
        g.beginPath()
        g.moveTo(-size / 2, -size / 2)
        g.lineTo(size / 2, -size / 2)
        g.lineTo(size / 2, size / 2)
        g.lineTo(-size / 2, size / 2)
        g.closePath()
        g.stroke()
        g.restore()
      }
      break
    }
    case 'rainbow': {
      const R = Math.max(w * 0.62, h * 0.9)
      const cx = w / 2
      const cy = h * 1.12
      const band = S * 0.035
      const hues = [0, 30, 55, 120, 200, 240, 280]
      g.lineWidth = band * 1.05
      for (let j = 0; j < hues.length; j++) {
        g.strokeStyle = hsla(hues[j], 90, 60, (0.12 + 0.35 * I) * (0.7 + 0.3 * Math.sin(TAU * (t * 2 + j / hues.length))))
        g.beginPath()
        g.arc(cx, cy, R - j * band, Math.PI, TAU)
        g.stroke()
      }
      break
    }
    case 'twist': {
      const n = 3
      for (let j = 0; j < n; j++) {
        const yc = h * ((j + 0.5) / n)
        const o = r()
        const hue = r() * 360 + t * 360
        const top: [number, number][] = []
        const bottom: [number, number][] = []
        for (let q = 0; q <= 120; q++) {
          const x = (q / 120) * w
          const a = (x / w) * TAU * 2 + t * TAU + o * TAU
          const y = yc + Math.sin(a) * h * 0.12
          const hw = S * (0.012 + 0.05 * I) * Math.abs(Math.cos((x / w) * TAU * 3 - t * TAU * 2 + o * TAU))
          top.push([x, y - hw])
          bottom.push([x, y + hw])
        }
        g.fillStyle = hsla(hue, 90, 62, 0.35 + 0.4 * I)
        g.beginPath()
        top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
        for (let i = bottom.length - 1; i >= 0; i--) g.lineTo(bottom[i][0], bottom[i][1])
        g.closePath()
        g.fill()
      }
      break
    }
    case 'circles': {
      const n = Math.round(8 + 28 * I)
      for (let i = 0; i < n; i++) {
        const x0 = r() * w
        const y0 = r() * h
        const o = r()
        const o2 = r()
        const k = 1 + Math.floor(r() * 2)
        const rad = S * (0.02 + 0.07 * r())
        const x = x0 + Math.cos(TAU * (t * k + o)) * S * 0.05
        const y = y0 + Math.sin(TAU * (t * k + o)) * S * 0.035
        const a = (0.12 + 0.35 * I) * (0.55 + 0.45 * Math.sin(TAU * (t * k + o2)))
        const gr = g.createRadialGradient(x, y, 0, x, y, rad)
        gr.addColorStop(0, rgba(col, a))
        gr.addColorStop(0.7, rgba(col, a * 0.8))
        gr.addColorStop(1, rgba(col, 0))
        g.fillStyle = gr
        g.beginPath()
        g.arc(x, y, rad, 0, TAU)
        g.fill()
      }
      break
    }
    case 'colorRain': {
      const n = Math.round(20 + 90 * I)
      for (let i = 0; i < n; i++) {
        const x = r() * w
        const o = r()
        const k = 1 + Math.floor(r() * 3)
        const len = h * (0.05 + 0.15 * r())
        const hue = r() * 360
        const lw = S * 0.003 * (1 + 2 * r())
        const y = fr(t * k + o) * (h + len) - len
        const gr = g.createLinearGradient(x, y, x, y + len)
        gr.addColorStop(0, hsla(hue, 95, 62, 0))
        gr.addColorStop(1, hsla(hue, 95, 62, 0.45 + 0.5 * I))
        g.fillStyle = gr
        g.fillRect(x - lw / 2, y, lw, len)
      }
      break
    }
    case 'oldVhs': {
      // Darker edges.
      const v = g.createRadialGradient(w / 2, h / 2, S * 0.3, w / 2, h / 2, Math.hypot(w, h) / 2)
      v.addColorStop(0, 'rgba(0,0,0,0)')
      v.addColorStop(1, `rgba(0,0,0,${(0.2 + 0.4 * I).toFixed(4)})`)
      g.fillStyle = v
      g.fillRect(0, 0, w, h)
      // Scanlines, 360 per picture height.
      const step = h / 360
      g.fillStyle = `rgba(0,0,0,${(0.08 + 0.14 * I).toFixed(4)})`
      for (let y = 0; y < h; y += step * 2) g.fillRect(0, y, w, step)
      // A tracking band rolling down once per loop, with colour fringes.
      const bh = h * 0.07
      const by = fr(t) * (h + bh * 3) - bh * 1.5
      const tick = Math.floor(t * 48)
      const jr = rng(KIND_SEED.oldVhs * 31 + tick * 977 + (p.seed ?? 0))
      for (let q = 0; q < 40; q++) {
        const y = by + jr() * bh
        const x = jr() * w
        const len = w * (0.05 + 0.4 * jr())
        g.fillStyle = `rgba(255,255,255,${((0.1 + 0.35 * I) * jr()).toFixed(4)})`
        g.fillRect(x, y, len, Math.max(1, step * 0.8))
      }
      g.fillStyle = `rgba(255,0,180,${(0.05 + 0.12 * I).toFixed(4)})`
      g.fillRect(0, by - step * 2, w, step * 1.5)
      g.fillStyle = `rgba(0,220,255,${(0.05 + 0.12 * I).toFixed(4)})`
      g.fillRect(0, by + bh + step, w, step * 1.5)
      // Specks.
      const specks = Math.round(10 + 40 * I)
      for (let q = 0; q < specks; q++) {
        const light = jr() > 0.5
        g.fillStyle = light ? `rgba(255,255,255,${(0.3 + 0.4 * jr()).toFixed(4)})` : `rgba(0,0,0,${(0.3 + 0.4 * jr()).toFixed(4)})`
        const s = S * (0.001 + 0.003 * jr())
        g.fillRect(jr() * w, jr() * h, s, s)
      }
      break
    }
    case 'lensFlares': {
      const a = TAU * t
      const sx = w * (0.22 + 0.08 * Math.cos(a))
      const sy = h * (0.2 + 0.06 * Math.sin(a))
      const glow = 0.2 + 0.35 * I
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, S * 0.3)
      gr.addColorStop(0, `rgba(255,244,220,${glow.toFixed(4)})`)
      gr.addColorStop(0.25, `rgba(255,214,160,${(glow * 0.45).toFixed(4)})`)
      gr.addColorStop(1, 'rgba(255,200,140,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
      // A horizontal streak through the source.
      const st = g.createLinearGradient(sx - w * 0.4, sy, sx + w * 0.4, sy)
      st.addColorStop(0, 'rgba(255,230,200,0)')
      st.addColorStop(0.5, `rgba(255,236,210,${(glow * 0.6).toFixed(4)})`)
      st.addColorStop(1, 'rgba(255,230,200,0)')
      g.fillStyle = st
      g.fillRect(sx - w * 0.4, sy - S * 0.004, w * 0.8, S * 0.008)
      // Rings along the line from the source through the centre.
      const dx = w / 2 - sx
      const dy = h / 2 - sy
      const ghosts: [number, number, number][] = [
        [0.55, 0.05, 40],
        [1, 0.025, 200],
        [1.35, 0.08, 280],
        [1.7, 0.035, 120]
      ]
      for (const [k, size, hue] of ghosts) {
        const x = sx + dx * k
        const y = sy + dy * k
        const rad = S * size
        const ring = g.createRadialGradient(x, y, rad * 0.6, x, y, rad)
        ring.addColorStop(0, hsla(hue, 80, 70, 0))
        ring.addColorStop(0.8, hsla(hue, 80, 70, 0.06 + 0.12 * I))
        ring.addColorStop(1, hsla(hue, 80, 70, 0))
        g.fillStyle = ring
        g.beginPath()
        g.arc(x, y, rad, 0, TAU)
        g.fill()
      }
      break
    }
  }
  g.restore()
}

function heart(g: Ctx2D, s: number): void {
  g.beginPath()
  g.moveTo(0, s * 0.35)
  g.bezierCurveTo(-s * 0.6, -s * 0.05, -s * 0.35, -s * 0.6, 0, -s * 0.25)
  g.bezierCurveTo(s * 0.35, -s * 0.6, s * 0.6, -s * 0.05, 0, s * 0.35)
  g.closePath()
  g.fill()
}
