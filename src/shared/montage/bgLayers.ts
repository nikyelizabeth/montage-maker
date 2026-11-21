import type { Scoped } from './effects'
import { MAX_BG_LAYERS, type BackgroundRule, type BgFit } from './background'
import { normalizeArea, type BgArea } from './bgAreas'
import { isBlendMode } from './blendOps'
import type { BlendMode } from './model'

/**
 * Edits of a scope's stack of background layers (bottom first). The stack is the scope's
 * background rule (layer 0) plus its `layers`; Inherit / Override / Off belong to the whole stack.
 * Pure: every function returns new values and leaves its inputs alone.
 */

export { MAX_BG_LAYERS }

const plain = (r: BackgroundRule): BackgroundRule => {
  const { layers: _l, ...rest } = r
  return rest
}

/** The layers of a scope, bottom first (empty unless it overrides with a rule). */
export function layerList(s: Scoped<BackgroundRule> | undefined): BackgroundRule[] {
  if (!s || s.mode !== 'override' || !s.value) return []
  return [plain(s.value), ...(Array.isArray(s.value.layers) ? s.value.layers.map(plain) : [])]
}

/** A scope setting for a list of layers (an empty list is Off). */
export function fromList(list: BackgroundRule[]): Scoped<BackgroundRule> {
  if (!list.length) return { mode: 'off' }
  const [first, ...rest] = list.map(plain)
  return { mode: 'override', value: rest.length ? { ...first, layers: rest } : first }
}

export const colorLayer = (color: string): BackgroundRule => ({ pick: 'single', options: [{ kind: 'color', color: color.toLowerCase() }] })
export const mediaLayer = (sourceId: string): BackgroundRule => ({ pick: 'single', options: [{ kind: 'media', sourceId }] })

export interface LayerPatch {
  opacity?: number
  blend?: BlendMode
  enabled?: boolean
  /** A custom name; an empty one goes back to the automatic "Background N". */
  name?: string
  locked?: boolean
  /** Where the layer sits in the frame (G5); null brings back the whole frame. */
  area?: BgArea | null
  /** How its picture fills the area: fill (crop), fit, blur (fit over a blurred copy) or stretch. */
  fit?: BgFit
}

export const MAX_LAYER_NAME = 40
/** The shown name of layer `k` (0 is the bottom): its own name, else "Background N". */
export const layerName = (r: Pick<BackgroundRule, 'name'> | undefined, k: number): string => (r?.name?.trim() ? r.name.trim() : `Background ${k + 1}`)

/** A layer with opacity, blend and enabled set; the default values are removed so old keys stay. */
export function patchLayer(r: BackgroundRule, p: LayerPatch): BackgroundRule {
  const out: BackgroundRule = { ...r }
  if (p.opacity !== undefined) {
    const o = Math.max(0, Math.min(1, p.opacity))
    if (o >= 1) delete out.opacity
    else out.opacity = o
  }
  if (p.blend !== undefined) {
    if (p.blend === 'normal' || !isBlendMode(p.blend)) delete out.blend
    else out.blend = p.blend
  }
  if (p.enabled !== undefined) {
    if (p.enabled) delete out.enabled
    else out.enabled = false
  }
  if (p.locked !== undefined) {
    if (p.locked) out.locked = true
    else delete out.locked
  }
  if (p.area !== undefined) {
    const a = p.area ? normalizeArea(p.area) : undefined
    if (a) out.area = a
    else delete out.area
  }
  if (p.fit !== undefined) {
    if (p.fit === 'fill') delete out.fit
    else out.fit = p.fit
  }
  if (p.name !== undefined) {
    // Kept as typed (a space inside a name is typed one key at a time); a blank name is no name.
    const n = p.name.slice(0, MAX_LAYER_NAME)
    if (n.trim()) out.name = n
    else delete out.name
  }
  return out
}

/** The list with `layer` inserted at `at` (the top when omitted or too large). */
export function addLayerTo(list: BackgroundRule[], layer: BackgroundRule, at?: number): BackgroundRule[] {
  const i = at === undefined ? list.length : Math.max(0, Math.min(list.length, Math.floor(at)))
  return [...list.slice(0, i), plain(layer), ...list.slice(i)]
}

/**
 * Splits the frame (G5): layer `index` becomes the first area of `areas` and one new colour layer (the
 * scene colour) is added on top for each further area, so the list grows by `areas.length - 1`.
 * Returns the list and the indexes of the layers now holding the areas.
 */
export function splitLayers(list: BackgroundRule[], index: number, areas: BgArea[], color: string): { list: BackgroundRule[]; indexes: number[] } {
  if (!areas.length || index < 0 || index >= list.length) return { list, indexes: [] }
  const out = list.slice()
  out[index] = patchLayer(out[index], { area: areas[0] })
  const indexes = [index]
  for (const a of areas.slice(1)) {
    out.push(patchLayer(colorLayer(color), { area: a }))
    indexes.push(out.length - 1)
  }
  return { list: out, indexes }
}

export function removeLayerFrom(list: BackgroundRule[], index: number): BackgroundRule[] {
  return list.filter((_, i) => i !== index)
}

export function moveLayerIn(list: BackgroundRule[], from: number, to: number): BackgroundRule[] {
  const out = list.slice()
  const [x] = out.splice(from, 1)
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x)
  return out
}
