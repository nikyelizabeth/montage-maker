/**
 * Music-driven picture modulation -> keyframe tracks read by BOTH the Preview and the export (R14-modulation-video-b).
 *
 * `prepareVisualModulation(...).at(frame)` is sampled once per output frame and thinned into keyframes (linear pieces;
 * blur holds its value between keys). The Preview evaluates these keys with `sampleKeys` / `visualAt`; the export turns
 * the SAME keys into FFmpeg expressions with `kfExpr` / `visualChain` (the K1 keyframe parity mechanism), so the two
 * read one function. Thinning drops a frame only while the line stays within a small tolerance of the modulator
 * (below one 8-bit level for opacity and colour, a fraction of a pixel or degree for geometry).
 *
 * Scope: the whole-picture target (`output`) is applied after every layer, overlay and text, in Preview and export.
 * A panel lane (`p1`, `p2`, ...; R14-modulation-video-c) moves that lane's cell picture before it is laid into the scene,
 * with each scene's window of the keys (`sliceVisualKeys`). Bindings on any other layer are kept and validated but not
 * drawn (`unappliedLayers`).
 * Pure, no IO.
 */
import { kfExpr } from '../montage/kfExpr'
import { sampleKeys, type Keyframe, type KeyframeMap } from '../montage/keyframes'
import { visualChain } from '../montage/kfVisual'
import type { MusicSection } from './model'
import { defaultSync, fpsToRational, validateSync, type SyncModel } from './timebase'
import { prepareVisualModulation, type PreparedVisualModulation } from './visualModulation'
import { withExpressions } from '../expressions/wiring'
import { VISUAL_OUTPUT_LAYER, VISUAL_PROP_IDS, VISUAL_PROPS, type VisualProp } from './visualModulationModel'

/** Largest gap (property units) between the thinned line and the modulator at any frame. */
export const VISUAL_MOD_TOLERANCE: Record<VisualProp, number> = {
  opacity: 0.002,
  scale: 0.002,
  positionX: 0.001,
  positionY: 0.001,
  rotation: 0.1,
  brightness: 0.002,
  contrast: 0.002,
  saturation: 0.002,
  blur: 0.1
}

/** Most frames sampled for one export (an hour at 60 fps); later frames hold the last value. */
export const VISUAL_MOD_MAX_FRAMES = 216_000

export const VISUAL_LAYER_NOTICE = 'Modulating a single video layer is not available yet. Choose the whole picture.'

/** Property -> keys in output seconds (only modulated properties). */
export type VisualModKeys = Partial<Record<VisualProp, Keyframe[]>>

const LIN = { k: 'linear' } as const
const HOLD = { k: 'hold' } as const

/** Thin one per-frame series into linear keys (a cone test: every frame stays within `tol` of the drawn line). */
export function thinLinear(vals: readonly number[], fps: number, tol: number): Keyframe[] {
  const n = vals.length
  if (n === 0) return []
  const key = (f: number): Keyframe => ({ t: f / fps, v: vals[f], e: LIN })
  const out: Keyframe[] = [key(0)]
  let s = 0
  let lo = -Infinity
  let hi = Infinity
  for (let i = s + 1; i < n; i++) {
    const d = i - s
    const nlo = Math.max(lo, (vals[i] - tol - vals[s]) / d)
    const nhi = Math.min(hi, (vals[i] + tol - vals[s]) / d)
    // The line to the actual value of frame i must also pass every earlier frame of the piece.
    const slope = (vals[i] - vals[s]) / d
    if (nlo > nhi || slope < lo || slope > hi) {
      out.push(key(i - 1))
      s = i - 1
      lo = (vals[i] - tol - vals[s]) / 1
      hi = (vals[i] + tol - vals[s]) / 1
      continue
    }
    lo = nlo
    hi = nhi
  }
  if (s !== n - 1) out.push(key(n - 1))
  return out
}

/** Thin a series into hold keys: a new key whenever the value moved more than `tol` from the last key. */
export function thinHold(vals: readonly number[], fps: number, tol: number): Keyframe[] {
  const out: Keyframe[] = []
  for (let f = 0; f < vals.length; f++) {
    const last = out[out.length - 1]
    if (!last || Math.abs(vals[f] - last.v) > tol) out.push({ t: f / fps, v: vals[f], e: HOLD })
  }
  return out
}

/**
 * Sample the prepared modulation on output frames [0, frames) at `fps` (frames per second) and thin it per layer and
 * property. Layers without playing bindings are absent.
 */
export function visualModTracks(p: PreparedVisualModulation, frames: number, fps: number): Map<string, VisualModKeys> {
  const out = new Map<string, VisualModKeys>()
  if (!p.active || !(fps > 0)) return out
  const count = Math.max(1, Math.min(VISUAL_MOD_MAX_FRAMES, Math.floor(frames)))
  const series = new Map<string, Map<VisualProp, number[]>>()
  for (let f = 0; f < count; f++) {
    for (const [layer, vals] of p.at(f)) {
      let m = series.get(layer)
      if (!m) series.set(layer, (m = new Map()))
      for (const prop of VISUAL_PROP_IDS) {
        const v = vals[prop]
        if (v === undefined) continue
        let list = m.get(prop)
        if (!list) m.set(prop, (list = []))
        list.push(v)
      }
    }
  }
  const widened: string[] = []
  for (const [layer, m] of series) {
    const keys: VisualModKeys = {}
    for (const [prop, vals] of m) {
      const r = cappedKeys(vals, fps, prop)
      keys[prop] = r.keys
      if (r.widened) widened.push(`${layer}.${prop}`)
    }
    out.set(layer, keys)
  }
  if (widened.length) widenedTracks.set(out, widened)
  return out
}

/** Most keys per property (FIX-REVIEW-1.6.16 M5): keeps the export graph (expressions, blur `sendcmd` list) bounded. */
export const VISUAL_MOD_MAX_KEYS = 2000

export const VISUAL_MOD_SIMPLIFIED_NOTICE =
  'Picture modulation changes very often over this length, so it was simplified (fewer steps) to keep the export fast. Preview shows the same simplified movement.'

/** Thinned keys of one property, the tolerance doubled until they fit VISUAL_MOD_MAX_KEYS (then evenly spread). */
function cappedKeys(vals: readonly number[], fps: number, prop: VisualProp): { keys: Keyframe[]; widened: boolean } {
  const thin = (tol: number): Keyframe[] => (prop === 'blur' ? thinHold(vals, fps, tol) : thinLinear(vals, fps, tol))
  let tol = VISUAL_MOD_TOLERANCE[prop]
  let keys = thin(tol)
  let widened = false
  for (let i = 0; keys.length > VISUAL_MOD_MAX_KEYS && i < 24; i++) {
    tol *= 2
    keys = thin(tol)
    widened = true
  }
  if (keys.length > VISUAL_MOD_MAX_KEYS) {
    const n = keys.length
    keys = Array.from({ length: VISUAL_MOD_MAX_KEYS }, (_, k) => keys[Math.round((k * (n - 1)) / (VISUAL_MOD_MAX_KEYS - 1))])
  }
  return { keys, widened }
}

const widenedTracks = new WeakMap<Map<string, VisualModKeys>, string[]>()

/** `layer.prop` names whose keys were simplified to fit VISUAL_MOD_MAX_KEYS (show VISUAL_MOD_SIMPLIFIED_NOTICE). */
export const simplifiedTracks = (tracks: Map<string, VisualModKeys>): string[] => widenedTracks.get(tracks) ?? []

/** Every modulated value of a track at output time `t` (seconds); unmodulated properties are their neutral value. */
export type VisualModState = Record<VisualProp, number>
export function visualModAt(keys: VisualModKeys | undefined, t: number): VisualModState {
  const o = {} as VisualModState
  for (const p of VISUAL_PROP_IDS) o[p] = sampleKeys(keys?.[p], t, VISUAL_PROPS[p].neutral)
  return o
}

/** The keyframe map (`kfVisual` names) of the geometry and opacity keys: position, scale, rotation, opacity. */
export function visualModGeometry(keys: VisualModKeys): KeyframeMap | undefined {
  const m: KeyframeMap = {}
  if (keys.positionX?.length) m.x = keys.positionX
  if (keys.positionY?.length) m.y = keys.positionY
  if (keys.scale?.length) m.scale = keys.scale
  if (keys.rotation?.length) m.rotation = keys.rotation
  if (keys.opacity?.length) m.opacity = keys.opacity
  return Object.keys(m).length ? m : undefined
}

const num = (v: number): string => String(Number(v.toFixed(5)))

/**
 * The FFmpeg chain (from `inLabel` to `outLabel`) that applies the whole-picture keys to a W x H picture whose frames
 * start at output time 0: colour (`eq`, per frame), blur (`gblur` driven by `sendcmd` at each hold key), then the
 * geometry and opacity over black (`visualChain`, the clip keyframe transform). '' when `keys` moves nothing.
 * `pix`: the pixel format the picture continues in (yuv420p, or the HDR output format).
 */
export function visualModOutputChain(
  keys: VisualModKeys | undefined,
  W: number,
  H: number,
  fps: number,
  inLabel: string,
  outLabel: string,
  pix = 'yuv420p',
  /** A panel lane (R14-modulation-video-c): the colour under the moved picture and a name unique in the graph. */
  lane?: { background: string; n: number }
): string {
  if (!keys) return ''
  const steps: string[] = []
  const colour = (['brightness', 'contrast', 'saturation'] as const).filter((p) => keys[p]?.length)
  if (colour.length) steps.push(`eq=${colour.map((p) => `${p}='${kfExpr(keys[p]!, 't')}'`).join(':')}:eval=frame`)
  const blur = keys.blur
  const gblur = lane ? `gblur@lmb${lane.n}` : 'gblur@mmvm'
  if (blur?.length && blur.some((k) => k.v > 0)) {
    // A command at the middle of the frame before the key, so float rounding of `t` can't move it by a frame.
    const cmds = blur.map((k) => `${num(Math.max(0, k.t - 0.5 / fps))} ${gblur} sigma ${num(Math.max(0, k.v))}`).join(';')
    steps.push(`sendcmd=c='${cmds}'`, `${gblur}=sigma=${num(Math.max(0, blur[0].v))}`)
  }
  const geo = visualModGeometry(keys)
  // Own pad labels, so the chain can sit in a graph that also holds clip keyframe chains (and other lanes' chains).
  const chain = geo ? visualChain(geo, W, H, fps, lane?.background ?? '#000000').replace(/\[k([pcdo])\]/g, lane ? `[lmk${lane.n}$1]` : '[mmvk$1]') : ''
  if (!steps.length && !chain) return ''
  const head = `${inLabel}${steps.length ? steps.join(',') : 'null'}`
  if (!chain) return `${head},format=${pix}${outLabel}`
  // `visualChain` ends in `format=yuv420p,`: keep the output format (10 bit for HDR) instead.
  return `${head},${chain.replace(/format=yuv420p,$/, `format=${pix},`)}null${outLabel}`
}

/**
 * The one entry point of Preview and export: the section's bindings as tracks over output frames [0, frames) of a video
 * timeline at `fps` (a number, as in the render settings), on the section's own sync (offset) model. Empty when nothing
 * plays, the section is missing or the frame rate is unusable.
 */
export function pictureModulation(section: MusicSection | null | undefined, fps: number, frames: number): Map<string, VisualModKeys> {
  if (!section) return new Map()
  const rate = fpsToRational(fps)
  if (!rate) return new Map()
  let sync: SyncModel
  try {
    sync = section.sync ? validateSync(section.sync) : defaultSync()
  } catch {
    sync = defaultSync()
  }
  return visualModTracks(withExpressions(prepareVisualModulation(section, rate, sync), section, rate, sync), frames, fps)
}

/** The whole-picture keys of a track map, or undefined. */
export const outputKeys = (tracks: Map<string, VisualModKeys>): VisualModKeys | undefined => tracks.get(VISUAL_OUTPUT_LAYER)

/** Panel lane ids (ScenePanel ids `p1`, `p2`, ...: the same lane in every scene), drawn since R14-modulation-video-c. */
export const LANE_LAYER = /^p[1-9]\d*$/
export const isLaneLayer = (layer: string): boolean => LANE_LAYER.test(layer)

/** Layers that have keys but are not drawn (neither the whole picture nor a panel lane). */
export const unappliedLayers = (tracks: Map<string, VisualModKeys>): string[] => [...tracks.keys()].filter((l) => l !== VISUAL_OUTPUT_LAYER && !isLaneLayer(l))

/** The panel lanes' keys of a track map (lane id -> keys). */
export function laneTracks(tracks: Map<string, VisualModKeys>): Map<string, VisualModKeys> {
  return new Map([...tracks].filter(([l]) => isLaneLayer(l)))
}

/**
 * The keys of output seconds [t0, t1] moved to start at 0 (one scene's own time): a key at each end with the value the full
 * keys have there, the keys in between unchanged. Linear pieces stay on the same lines and hold keys hold the same values,
 * so every value inside the window is the full keys' value at `t0 + local` (test/modulationVideoParity.test.ts).
 */
export function sliceVisualKeys(keys: VisualModKeys, t0: number, t1: number): VisualModKeys {
  const out: VisualModKeys = {}
  const end = Math.max(t0, t1)
  for (const p of VISUAL_PROP_IDS) {
    const k = keys[p]
    if (!k?.length) continue
    const e = p === 'blur' ? HOLD : LIN
    const neutral = VISUAL_PROPS[p].neutral
    const inner = k.filter((x) => x.t > t0 + 1e-9 && x.t < end - 1e-9).map((x) => ({ ...x, t: x.t - t0 }))
    out[p] = [{ t: 0, v: sampleKeys(k, t0, neutral), e }, ...inner, ...(end > t0 ? [{ t: end - t0, v: sampleKeys(k, end, neutral), e }] : [])]
  }
  return out
}
