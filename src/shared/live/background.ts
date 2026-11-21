/**
 * Live background blur / removal adapter (LV-4 / LIVE-blur-frame).
 *
 * Pure shared TS. A local segmentation model is an INJECTED backend (`LiveSegmenter`): no model is
 * bundled, nothing is downloaded and nothing leaves the machine here. The per-frame path
 * (`LiveBackgroundRunner.process`) is synchronous and never waits on inference: it applies the most
 * recent mask, starts at most one inference at a time (drop when busy) and, when the backend is
 * unavailable, fails or stalls past `timeoutMs`, switches itself off with a notice while program
 * frames keep flowing. Preview and program call the same `process`, so parameters match.
 */

export type LiveBackgroundMode = 'off' | 'blur' | 'remove'
export type LiveBackgroundQuality = 'low' | 'balanced' | 'high'

export interface LiveBackgroundSettings {
  /** Explicit opt-in; default false. */
  enabled: boolean
  mode: LiveBackgroundMode
  quality: LiveBackgroundQuality
  /** Blur strength 0..1 (blur mode). */
  strength: number
  /** Edge softening 0..1 (mask feather). */
  edgeFeather: number
}

export const DEFAULT_LIVE_BACKGROUND: LiveBackgroundSettings = {
  enabled: false,
  mode: 'blur',
  quality: 'balanced',
  strength: 0.6,
  edgeFeather: 0.3
}

/** Blur radius ceiling (px at 1080p-ish) per quality; lower quality = cheaper box passes. */
const QUALITY = {
  low: { maxRadius: 6, passes: 1, featherRadius: 1 },
  balanced: { maxRadius: 12, passes: 2, featherRadius: 2 },
  high: { maxRadius: 20, passes: 3, featherRadius: 3 }
} as const

const clamp01 = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)

export function cleanLiveBackground(raw: unknown): LiveBackgroundSettings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const mode: LiveBackgroundMode = o.mode === 'remove' || o.mode === 'off' || o.mode === 'blur' ? o.mode : DEFAULT_LIVE_BACKGROUND.mode
  const quality: LiveBackgroundQuality =
    o.quality === 'low' || o.quality === 'high' || o.quality === 'balanced' ? o.quality : DEFAULT_LIVE_BACKGROUND.quality
  return {
    enabled: o.enabled === true,
    mode,
    quality,
    strength: o.strength === undefined ? DEFAULT_LIVE_BACKGROUND.strength : clamp01(o.strength),
    edgeFeather: o.edgeFeather === undefined ? DEFAULT_LIVE_BACKGROUND.edgeFeather : clamp01(o.edgeFeather)
  }
}

/** Person mask: one byte per pixel, 255 = subject, 0 = background. Length must be w*h. */
export type LiveMask = Uint8Array

export interface LiveSegmenter {
  /** Resolves a mask, or null when the model is not usable. May reject. Must be local-only. */
  segment(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Promise<LiveMask | null>
}

/** Separable box blur of RGB (alpha untouched) into a new buffer. */
export function boxBlurRgba(src: Uint8ClampedArray | Uint8Array, w: number, h: number, radius: number, passes: number): Uint8ClampedArray {
  let cur = new Uint8ClampedArray(src)
  const r = Math.max(0, Math.floor(radius))
  if (r === 0 || w < 1 || h < 1) return cur
  const tmp = new Uint8ClampedArray(cur.length)
  const win = 2 * r + 1
  for (let p = 0; p < Math.max(1, passes); p++) {
    for (let y = 0; y < h; y++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let k = -r; k <= r; k++) sum += cur[(y * w + Math.min(w - 1, Math.max(0, k))) * 4 + c]!
        for (let x = 0; x < w; x++) {
          tmp[(y * w + x) * 4 + c] = Math.round(sum / win)
          const add = Math.min(w - 1, x + r + 1)
          const sub = Math.max(0, x - r)
          sum += cur[(y * w + add) * 4 + c]! - cur[(y * w + sub) * 4 + c]!
        }
      }
      for (let x = 0; x < w; x++) tmp[(y * w + x) * 4 + 3] = cur[(y * w + x) * 4 + 3]!
    }
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let k = -r; k <= r; k++) sum += tmp[(Math.min(h - 1, Math.max(0, k)) * w + x) * 4 + c]!
        for (let y = 0; y < h; y++) {
          cur[(y * w + x) * 4 + c] = Math.round(sum / win)
          const add = Math.min(h - 1, y + r + 1)
          const sub = Math.max(0, y - r)
          sum += tmp[(add * w + x) * 4 + c]! - tmp[(sub * w + x) * 4 + c]!
        }
      }
      for (let y = 0; y < h; y++) cur[(y * w + x) * 4 + 3] = tmp[(y * w + x) * 4 + 3]!
    }
  }
  return cur
}

/** Soften a mask edge with a box blur on the single channel. */
export function featherMask(mask: LiveMask, w: number, h: number, radius: number): LiveMask {
  if (radius <= 0) return mask
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) rgba[i * 4] = mask[i]!
  const b = boxBlurRgba(rgba, w, h, radius, 1)
  const out = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) out[i] = b[i * 4]!
  return out
}

/** Blend a mask toward a newer one (temporal smoothing, avoids shimmer). `t` = weight of `next`. */
export function blendMasks(prev: LiveMask | null, next: LiveMask, t: number): LiveMask {
  if (!prev || prev.length !== next.length) return next
  const k = clamp01(t)
  const out = new Uint8Array(next.length)
  for (let i = 0; i < next.length; i++) out[i] = Math.round(prev[i]! * (1 - k) + next[i]! * k)
  return out
}

/** Apply blur/remove in place using `mask`. Pure and deterministic. */
export function applyBackgroundRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
  mask: LiveMask,
  s: LiveBackgroundSettings
): void {
  if (!s.enabled || s.mode === 'off' || mask.length !== w * h) return
  const q = QUALITY[s.quality]
  const m = s.edgeFeather > 0 ? featherMask(mask, w, h, Math.max(1, Math.round(q.featherRadius * s.edgeFeather * 2))) : mask
  if (s.mode === 'remove') {
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = Math.round((rgba[i * 4 + 3]! * m[i]!) / 255)
    return
  }
  const blurred = boxBlurRgba(rgba, w, h, Math.max(1, Math.round(q.maxRadius * s.strength)), q.passes)
  for (let i = 0; i < w * h; i++) {
    const a = m[i]! / 255
    if (a >= 1) continue
    for (let c = 0; c < 3; c++) rgba[i * 4 + c] = Math.round(rgba[i * 4 + c]! * a + blurred[i * 4 + c]! * (1 - a))
  }
}

export interface LiveBackgroundRunnerOptions {
  segmenter: LiveSegmenter | null
  /** Inference older than this switches the effect off (never blocks the frame). */
  timeoutMs?: number
  /** Injected clock (ms) for deterministic tests. */
  now?: () => number
  /** Weight of a fresh mask against the previous one. */
  temporal?: number
}

export interface LiveBackgroundStatus {
  active: boolean
  /** User-facing notice when the effect turned itself off; null otherwise. */
  notice: string | null
}

export class LiveBackgroundRunner {
  private mask: LiveMask | null = null
  private inflightSince: number | null = null
  private gen = 0
  private notice: string | null = null
  private off = false
  private readonly timeoutMs: number
  private readonly now: () => number
  private readonly temporal: number
  private settings: LiveBackgroundSettings
  private readonly opts: LiveBackgroundRunnerOptions

  constructor(settings: LiveBackgroundSettings, opts: LiveBackgroundRunnerOptions) {
    this.settings = settings
    this.opts = opts
    this.timeoutMs = opts.timeoutMs ?? 250
    this.now = opts.now ?? (() => Date.now())
    this.temporal = opts.temporal ?? 0.6
    if (settings.enabled && !opts.segmenter) this.trip('Background effect is not available: no local model is installed.')
  }

  setSettings(next: LiveBackgroundSettings): void {
    this.settings = next
    if (!next.enabled) this.reset()
  }

  status(): LiveBackgroundStatus {
    return { active: this.settings.enabled && this.settings.mode !== 'off' && !this.off, notice: this.notice }
  }

  private reset(): void {
    this.gen++
    this.mask = null
    this.inflightSince = null
    this.off = false
    this.notice = null
  }

  private trip(msg: string): void {
    this.gen++
    this.off = true
    this.mask = null
    this.inflightSince = null
    this.notice = msg
  }

  /** Per frame, synchronous. Frame is left untouched whenever the effect is off or has no mask yet. */
  process(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): LiveBackgroundStatus {
    const s = this.settings
    if (!s.enabled || s.mode === 'off' || this.off) return this.status()
    if (this.inflightSince !== null && this.now() - this.inflightSince > this.timeoutMs) {
      this.trip('Background effect turned off: the local model was too slow. Your stream is unaffected.')
      return this.status()
    }
    if (this.inflightSince === null && this.opts.segmenter) {
      const gen = this.gen
      this.inflightSince = this.now()
      const snapshot = new Uint8ClampedArray(rgba)
      let p: Promise<LiveMask | null>
      try {
        p = this.opts.segmenter.segment(snapshot, w, h)
      } catch {
        p = Promise.reject(new Error('segmenter threw'))
      }
      void p.then(
        (m) => {
          if (gen !== this.gen) return
          this.inflightSince = null
          if (!m || m.length !== w * h) this.trip('Background effect turned off: the local model returned no usable mask.')
          else this.mask = blendMasks(this.mask, m, this.temporal)
        },
        () => {
          if (gen !== this.gen) return
          this.trip('Background effect turned off: the local model failed.')
        }
      )
    }
    if (this.mask && this.mask.length === w * h) applyBackgroundRgba(rgba, w, h, this.mask, s)
    return this.status()
  }
}
