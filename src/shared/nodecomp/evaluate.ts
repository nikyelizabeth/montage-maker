import type { BlendMode } from '../montage/blendOps'
import { mergeRgba } from './blend'
import { NodeCache } from './cache'
import { hashString } from './hash'
import {
  NODECOMP_LIMITS,
  NodeCompError,
  type CompGraph,
  type PlaceNode,
  type ResolvedSource,
  type RgbaImage
} from './types'
import { validateGraph } from './validate'

export interface EvalOptions {
  width: number
  height: number
  /** Resolves a media item's pixels at `localT` seconds into the source; null = unavailable (transparent, noted). */
  resolveSource: (sourceId: string, localT: number) => ResolvedSource | null
  cache?: NodeCache
  /** Return true to stop; evaluation throws `NodeCompError('cancelled')` and nothing is cached afterwards. */
  cancelled?: () => boolean
}

export interface EvalResult extends RgbaImage {
  /** Nodes computed this call / served from cache. */
  computed: number
  cached: number
  /** Readable, never silent: missing sources etc. */
  notes: string[]
}

function parseColor(c: string, alpha: number): [number, number, number, number] {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), Math.round(alpha * 255)]
}

function transparent(w: number, h: number): Uint8ClampedArray {
  return new Uint8ClampedArray(w * h * 4)
}

/**
 * Draws `src` into a frame-sized buffer: box (0..1 of the frame) rotated about its centre, nearest-neighbour sampling
 * (deterministic), opacity applied to alpha. Inverse mapping per destination pixel centre.
 */
function placeImage(src: RgbaImage, n: PlaceNode, W: number, H: number): Uint8ClampedArray {
  const out = transparent(W, H)
  const bw = n.w * W
  const bh = n.h * H
  const cx = (n.x + n.w / 2) * W
  const cy = (n.y + n.h / 2) * H
  const rad = ((n.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const op = n.opacity ?? 1
  // Bounding box of the rotated rectangle limits the scan.
  const ex = Math.abs(cos) * bw / 2 + Math.abs(sin) * bh / 2
  const ey = Math.abs(sin) * bw / 2 + Math.abs(cos) * bh / 2
  const y0 = Math.max(0, Math.floor(cy - ey))
  const y1 = Math.min(H - 1, Math.ceil(cy + ey))
  const x0 = Math.max(0, Math.floor(cx - ex))
  const x1 = Math.min(W - 1, Math.ceil(cx + ex))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const lx = dx * cos + dy * sin
      const ly = -dx * sin + dy * cos
      const u = lx / bw + 0.5
      const v = ly / bh + 0.5
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue
      const sx = Math.min(src.width - 1, Math.floor(u * src.width))
      const sy = Math.min(src.height - 1, Math.floor(v * src.height))
      const si = (sy * src.width + sx) * 4
      const di = (y * W + x) * 4
      out[di] = src.data[si]
      out[di + 1] = src.data[si + 1]
      out[di + 2] = src.data[si + 2]
      out[di + 3] = Math.round(src.data[si + 3] * op)
    }
  }
  return out
}

type CompNode = CompGraph['nodes'][number]

/** Pixels of one non-source node from its already-computed upstream images. */
function computeNodeImage(
  n: CompNode,
  byId: Map<string, CompNode>,
  images: Map<string, Uint8ClampedArray>,
  srcImages: Map<string, ResolvedSource>,
  W: number,
  H: number,
  active: boolean
): Uint8ClampedArray {
  if (n.kind === 'solid') {
    const out = new Uint8ClampedArray(W * H * 4)
    const [r, g, b, a] = parseColor(n.color, n.alpha ?? 1)
    for (let i = 0; i < out.length; i += 4) {
      out[i] = r
      out[i + 1] = g
      out[i + 2] = b
      out[i + 3] = a
    }
    return out
  }
  if (n.kind === 'place') {
    const upstream = byId.get(n.inputs[0])!
    const img = upstream.kind === 'source' ? srcImages.get(upstream.id) : undefined
    if (n.disabled || !active) return transparent(W, H)
    if (img) return placeImage(img, n, W, H)
    if (upstream.kind === 'source') return transparent(W, H)
    return placeImage({ width: W, height: H, data: images.get(upstream.id)! }, n, W, H)
  }
  if (n.kind === 'merge') {
    const bg = images.get(n.inputs[0])!
    const fg = images.get(n.inputs[1])!
    return n.disabled ? bg : mergeRgba(bg, fg, (n.blend ?? 'normal') as BlendMode)
  }
  return images.get(n.inputs[0])!
}

/** Evaluates the graph at time `t`(seconds from montage start). The single compositing evaluator for the node view. */
export function evalGraph(graph: CompGraph, t: number, opts: EvalOptions): EvalResult {
  const { width: W, height: H } = opts
  if (!Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1)
    throw new NodeCompError('frame size must be positive integers', 'invalid')
  if (W > NODECOMP_LIMITS.maxWidth || H > NODECOMP_LIMITS.maxHeight || W * H > NODECOMP_LIMITS.maxPixels)
    throw new NodeCompError('frame too large', 'limit')
  if (!Number.isFinite(t)) throw new NodeCompError('time must be finite', 'invalid')
  const order = validateGraph(graph)
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const hashes = new Map<string, string>()
  const images = new Map<string, Uint8ClampedArray>()
  const notes: string[] = []
  /** Decoded sources of THIS evaluation only (never module-scope: protected pixels must not outlive the call). */
  const srcImages = new Map<string, ResolvedSource>()
  let computed = 0
  let cached = 0

  for (const id of order) {
    if (opts.cancelled?.()) throw new NodeCompError('cancelled', 'cancelled')
    const n = byId.get(id)!
    const inHashes = n.inputs.map((i) => hashes.get(i)!)
    let h: string
    let src: ResolvedSource | null = null
    let active = true
    let localT = 0
    if (n.kind === 'source') {
      localT = (n.in ?? 0) + Math.max(0, t)
      src = n.disabled ? null : opts.resolveSource(n.sourceId, localT)
      h = hashString(`source|${n.disabled ? 'off' : src ? src.key + `|${src.width}x${src.height}` : 'missing'}|${W}x${H}`)
    } else if (n.kind === 'place') {
      active = t >= n.start && t < n.start + n.duration
      const p = `${n.x},${n.y},${n.w},${n.h},${n.rotation ?? 0},${n.opacity ?? 1}`
      h = hashString(`place|${n.disabled || !active ? 'off' : p}|${inHashes[0]}|${W}x${H}`)
    } else if (n.kind === 'merge') {
      h = hashString(`merge|${n.disabled ? 'off' : (n.blend ?? 'normal')}|${inHashes.join('|')}`)
    } else if (n.kind === 'solid') {
      h = hashString(`solid|${n.color}|${n.alpha ?? 1}|${W}x${H}`)
    } else {
      h = hashString(`output|${inHashes[0]}`)
    }
    hashes.set(id, h)

    if (n.kind === 'source') {
      // Sources are never cached (the resolver owns decoding); their content key feeds downstream hashes.
      if (src) srcImages.set(id, src)
      else if (!n.disabled) notes.push(`${id}: source ${n.sourceId} unavailable`)
      images.set(id, transparent(1, 1))
      continue
    }
    const hit = opts.cache?.get(h)
    if (hit) {
      images.set(id, hit)
      cached++
      continue
    }
    const out = computeNodeImage(n, byId, images, srcImages, W, H, active)
    images.set(id, out)
    computed++
    opts.cache?.set(h, out)
  }
  const final = images.get(graph.output)!
  return { width: W, height: H, data: new Uint8ClampedArray(final), computed, cached, notes }
}
