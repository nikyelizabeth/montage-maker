import type { HdrSettings } from '../shared/color'
import type { Join } from '../shared/montage/transitions'
import { ffOf, ffZoom, isShaped, maskFrames, readsLuma, readsPixels, TX_PIPELINE, txShape, type Ex, type ShapedKind } from '../shared/montage/txmath'

/** Cache-key additions for a shaped transition (none for dissolves and fades, so their keys stay as they were). */
export const shapedKey = (j: Join): (string | number)[] => (j.params ? ['tx', TX_PIPELINE, j.params.direction, j.params.intensity, j.params.softness] : [])

/**
 * A shaped transition (`txmath.ts`) from its two n-frame handles, `[0:v]` outgoing and `[1:v]`
 * incoming, to `[v]`: each handle zoomed, then the two mixed through the mask in 4:4:4 (a per-plane
 * mix in YUV equals the same mix in RGB). Masks that vary across the picture arrive as raw grey
 * frames on `maskIn` (see `maskInput`); luma masks come from the outgoing picture's own brightness;
 * masks that are the same everywhere are a blend weight.
 */
export function shapedGraph(j: Join, w: number, h: number, maskIn = '[2:v]', hdr?: HdrSettings | null): { graph: string; mask?: Ex } {
  const n = j.before + j.after
  const shape = txShape(j.kind as ShapedKind, j.params!)
  // HDR export: the same mix on 10-bit planes (masks are 10-bit grey; luma is limited range 64..940).
  const [f444, f420, gray, top, luma] = hdr ? ['yuv444p10le', 'yuv420p10le', 'gray10le', 1023, 'clip((p(X,Y)-64)/876,0,1)'] : ['yuv444p', 'yuv420p', 'gray', 255, 'clip((p(X,Y)-16)/219,0,1)']
  const a = `[0:v]setsar=1,setpts=PTS-STARTPTS,format=${f444}${ffZoom(shape.zoomA, w, h, n)}`
  const b = `[1:v]setsar=1,setpts=PTS-STARTPTS,format=${f444}${ffZoom(shape.zoomB, w, h, n)}[b]`
  const merge = (m: string): string => `${m}split=3[m0][m1][m2];[m0][m1][m2]mergeplanes=0x001020:${f444}[m];[a][b][m]maskedmerge,format=${f420}[v]`
  if (readsLuma(shape.mask)) {
    const m = ffOf(shape.mask, { P: `(N+1)/${n + 1}`, L: luma, U: '(X+0.5)/W', V: '(Y+0.5)/H', W: 'W', H: 'H' })
    return { graph: `${a},split[a][al];${b};[al]extractplanes=y,geq=lum='${top}*${m}',${merge('')}` }
  }
  // The mask arrives as 8-bit grey frames; widened to the planes' depth for the merge.
  if (readsPixels(shape.mask)) return { graph: `${a}[a];${b};${merge(hdr ? `${maskIn}format=${gray},` : maskIn)}`, mask: shape.mask }
  return { graph: `${a}[a];${b};[a][b]blend=all_expr='A+(B-A)*${ffOf(shape.mask, { P: `N/${n + 1}` })}',format=${f420}[v]` }
}

// Mask frames depend only on the shape, size and length, so joins sharing a transition style reuse them.
const MASK_BUDGET = 256 * 1024 * 1024
const masks = new Map<string, { bytes: number; frames: Promise<Uint8Array[]> }>()

function maskFramesShared(mask: Ex, w: number, h: number, n: number): Promise<Uint8Array[]> {
  const key = `${w}x${h}/${n}/${mask.js}`
  const hit = masks.get(key)
  if (hit) {
    masks.delete(key)
    masks.set(key, hit)
    return hit.frames
  }
  const frames = (async () => {
    const out: Uint8Array[] = []
    for (const f of maskFrames(mask, w, h, n)) {
      out.push(f)
      await new Promise((r) => setImmediate(r))
    }
    return out
  })()
  const entry = { bytes: w * h * n, frames }
  frames.catch(() => masks.get(key) === entry && masks.delete(key))
  masks.set(key, entry)
  let total = 0
  for (const e of masks.values()) total += e.bytes
  for (const [k, e] of masks) {
    if (total <= MASK_BUDGET || k === key) break
    masks.delete(k)
    total -= e.bytes
  }
  return frames
}

/** FFmpeg input arguments and stdin frames for a shaped transition's mask (none when it needs none). */
export function maskInput(j: Join, w: number, h: number, fps: number): { args: string[]; input?: AsyncIterable<Uint8Array> } {
  if (!isShaped(j.kind)) return { args: [] }
  const { mask } = shapedGraph(j, w, h)
  if (!mask) return { args: [] }
  const n = j.before + j.after
  async function* input(): AsyncGenerator<Uint8Array> {
    // A mask bigger than the whole cache (ultrawide sizes at high frame rates: 5120×1440 × 240 frames is
    // 1.8 GB) is made frame by frame as FFmpeg reads it, never held in memory at once.
    if (w * h * n > MASK_BUDGET) {
      for (const f of maskFrames(mask!, w, h, n)) {
        yield f
        await new Promise((r) => setImmediate(r))
      }
      return
    }
    yield* await maskFramesShared(mask!, w, h, n)
  }
  return { args: ['-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${w}x${h}`, '-r', String(fps), '-i', 'pipe:0'], input: input() }
}
