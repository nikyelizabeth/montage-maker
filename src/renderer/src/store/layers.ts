import { castDraft, current } from 'immer'
import { useSyncExternalStore } from 'react'
import { defaultAdjustmentLayer } from '../../../shared/montage/adjustmentLayers'
import { usedExtraMedia } from '../../../shared/montage/background'
import { clipPanel, defaultLayerBox, fittedBox, newLayerId, targetRect, updateLayers } from '../../../shared/montage/layers'
import { modelLayer, modelNotice } from '../../../shared/montage/modelLayers'
import { pushToastNotification, setNotificationsOpen } from './notifications'
import { keepInside, nudgeBy } from '../../../shared/montage/textSnap'
import { gutterPx, parseResolution } from '../../../shared/montage/layouts'
import type { Layer, OverlayPreset, ShapeType } from '../../../shared/montage/model'
import { OVERLAY_PRESETS } from '../../../shared/montage/overlayPresets'
import { displayTitle } from '../../../shared/titles'
import type { LayerPreset, MediaItem, Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import * as store from './project'

/** The selected overlay layer (one at a time). */
let selected: string | null = null
const listeners = new Set<() => void>()

export function selectLayer(id: string | null): void {
  if (id === selected) return
  selected = id
  for (const l of listeners) l()
}

export const getLayerSelection = (): string | null => selected

export function useLayerSelection(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => selected
  )
}

/** One undoable change to the layer list; `coalesce` merges a drag or typing into one step. */
export function editLayers(label: string, fn: (layers: Layer[], p: Project) => Layer[] | null, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      const p = current(d) as Project
      const next = fn(p.arrangement.layers ?? [], p)
      if (!next) return
      if (next.length) d.arrangement.layers = castDraft(next)
      else delete d.arrangement.layers
      // Hand-edited overlays: skip settle's regenerate so layers (incl. adjustments) stay on the
      // same arrangement the preview engine just received.
      d.arrangement.edited = true
      // Overlay files no layer (or background) uses any more are dropped with them.
      const used = usedExtraMedia({ render: p.render, arrangement: { ...p.arrangement, layers: next } })
      if (d.layerMedia && d.layerMedia.some((m) => !used.has(m.id))) {
        const keep = d.layerMedia.filter((m) => used.has(m.id))
        if (keep.length) d.layerMedia = keep
        else delete d.layerMedia
      }
    },
    coalesce ? { coalesce, sticky: true } : {}
  )
}

export function setLayer(id: string, patch: Partial<Layer>, label: string, coalesce?: string): void {
  editLayers(label, (layers) => updateLayers(layers, id, patch), coalesce)
}

/** Seconds on the montage clock now (the preview's playhead). */
const playhead = (): number => activePreview()?.now() ?? 0

/** Where a new layer starts and how long it lasts: from the playhead, for its own length or 5 s. */
function timing(p: Project, natural: number | null): { start: number; duration: number } {
  const total = p.arrangement.duration
  let start = Math.round(playhead() * p.render.fps) / p.render.fps
  if (total - start < 0.5) start = 0
  const wanted = natural ?? 5
  return { start, duration: Math.max(0.1, Math.min(wanted, total - start)) }
}

/** Adds overlay files as layers (whole frame, from the playhead). Returns files that couldn't be read. */
export async function addLayerFiles(paths: string[]): Promise<string[]> {
  if (!paths.length) return []
  const { items, failed, models, problems } = await window.api.preview.overlayFiles(paths)
  // A refused model (FBX, compressed, unreadable) is always told to the user, never dropped silently.
  for (const msg of problems ?? []) pushToastNotification(msg)
  if (problems?.length) setNotificationsOpen(true) // the notification centre shows the reason right away
  if (!items.length && !models.length) return failed
  const ids: string[] = []
  const count = items.length + models.length
  store.edit(count === 1 ? 'Add overlay' : `Add ${count} overlays`, (d) => {
    const p = current(d) as Project
    const media: MediaItem[] = [...(p.layerMedia ?? [])]
    const layers: Layer[] = [...(p.arrangement.layers ?? [])]
    const [W, H] = parseResolution(p.render.resolution)
    for (const it of items) {
      const known = media.find((m) => m.path === it.path)
      const item = known ?? it
      if (!known) media.push(it)
      const id = newLayerId(layers)
      const aspect = item.width > 0 && item.height > 0 ? item.width / item.height : 1
      const { start, duration } = timing(p, item.kind === 'image' ? null : item.naturalDuration)
      layers.push({ id, name: displayTitle(item), sourceId: item.id, target: 'frame', start, duration, ...fittedBox(aspect, W / H, 0.4), end: 'loop' })
      ids.push(id)
    }
    // 3D models: a layer carrying its own scene (flag compositing3d is stamped by the project's requires).
    for (const m of models) {
      const id = newLayerId(layers)
      layers.push(modelLayer(m, id, timing(p, null)))
      ids.push(id)
    }
    d.layerMedia = castDraft(media)
    d.arrangement.layers = castDraft(layers)
  })
  if (ids.length) selectLayer(ids.at(-1)!)
  const notice = modelNotice(models)
  if (notice) pushToastNotification(notice)
  return failed
}

/** Media › Add 3D model: pick .glb/.gltf/.obj (plus textures/.bin/.mtl beside it) and add the model as a 3D layer. Returns unreadable files. */
export async function addModelFromPicker(): Promise<string[]> {
  const paths = await window.api.pickFiles('media')
  return paths.length ? addLayerFiles(paths) : []
}

const SHAPE_NAMES: Record<ShapeType, string> = { rect: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle', line: 'Line', arrow: 'Arrow' }

export function addShape(type: ShapeType): void {
  let id = ''
  editLayers(`Add ${SHAPE_NAMES[type].toLowerCase()}`, (layers, p) => {
    id = newLayerId(layers)
    const thin = type === 'line' || type === 'arrow'
    const shape = thin
      ? { type, fill: null, stroke: '#ffffff', strokeWidth: 8, radius: 0 } // design-check-allow: default colour of a new saved shape
      : { type, fill: '#ffffff', stroke: null, strokeWidth: 6, radius: type === 'rect' ? 0.1 : 0 } // design-check-allow: default colour of a new saved shape
    return [...layers, { id, name: SHAPE_NAMES[type], shape, target: 'frame', ...timing(p, null), ...defaultLayerBox({ shape }, 1, 1), opacity: 0.8 }]
  })
  if (id) selectLayer(id)
}

/** Adds an animated preset over the whole frame, from the playhead (5 s), with its suggested blend. */
export function addPreset(preset: OverlayPreset, look?: LayerPreset['look'], name?: string, to?: { scene: string; panel: number }): void {
  let id = ''
  editLayers(`Add ${OVERLAY_PRESETS[preset.kind].label} overlay`, (layers, p) => {
    id = newLayerId(layers)
    const blend = look?.blend ?? OVERLAY_PRESETS[preset.kind].blend
    // `to`: over one panel of one scene (the box is 0..1 of that panel), else over the whole frame.
    const where = to ? { target: 'panel' as const, scene: to.scene, panel: to.panel } : { target: 'frame' as const }
    const layer: Layer = { id, name: name ?? OVERLAY_PRESETS[preset.kind].label, preset, ...where, ...timing(p, null), x: 0, y: 0, w: 1, h: 1 }
    if (look) Object.assign(layer, { x: look.x, y: look.y, w: look.w, h: look.h, rotation: look.rotation, opacity: look.opacity, fadeIn: look.fadeIn, fadeOut: look.fadeOut })
    if (blend !== 'normal') layer.blend = blend
    for (const k of Object.keys(layer) as (keyof Layer)[]) if (layer[k] === undefined) delete layer[k]
    return [...layers, layer]
  })
  if (id) selectLayer(id)
}

/** Adds an adjustment layer over the whole frame from the playhead (5 s). Grades everything beneath. */
export function addAdjustmentLayer(): void {
  let id = ''
  editLayers('Add adjustment layer', (layers, p) => {
    id = newLayerId(layers)
    return [...layers, defaultAdjustmentLayer(id, { target: 'frame', ...timing(p, null) })]
  })
  if (id) selectLayer(id)
}

/** The rectangle a layer is placed in, as a share of the frame (for positioning in the preview). */
export function targetFraction(p: Project, l: Pick<Layer, 'target' | 'scene' | 'panel' | 'clip'>): { x: number; y: number; w: number; h: number } | null {
  if (l.target === 'frame') return { x: 0, y: 0, w: 1, h: 1 }
  const [W, H] = parseResolution(p.render.resolution)
  const r = targetRect(l, p.arrangement, W, H, gutterPx(p.render, W, H))
  return r ? { x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H } : null
}

/**
 * Moves overlay `id` by `dx`, `dy` output pixels (arrow keys on the preview), kept inside its panel
 * or the frame; a burst of presses is one undo step. Locked layers don't move.
 */
export function nudgeLayer(id: string, dx: number, dy: number): void {
  editLayers(
    'Nudge layer',
    (layers, p) => {
      const l = layers.find((x) => x.id === id)
      const tf = l && !l.locked ? targetFraction(p, l) : null
      if (!l || !tf) return null
      const [W, H] = parseResolution(p.render.resolution)
      const m = nudgeBy(dx, dy, tf, W, H)
      const b = keepInside({ x: l.x + m.x, y: l.y + m.y, w: l.w, h: l.h })
      return b.x === l.x && b.y === l.y ? null : updateLayers(layers, id, { x: b.x, y: b.y })
    },
    `nudge:${id}`
  )
}

/** Puts overlay `id` back where its kind is placed when added (`defaultLayerBox`); one undo step, nothing for locked layers or no change. */
export function resetLayerPosition(id: string): void {
  editLayers('Reset layer position', (layers, p) => {
    const l = layers.find((x) => x.id === id)
    const tf = l && !l.locked ? targetFraction(p, l) : null
    if (!l || !tf) return null
    const [W, H] = parseResolution(p.render.resolution)
    const m = l.sourceId ? p.layerMedia?.find((x) => x.id === l.sourceId) : undefined
    const aspect = m && m.width > 0 && m.height > 0 ? m.width / m.height : 1
    const b = defaultLayerBox(l, aspect, (tf.w * W) / Math.max(1e-9, tf.h * H))
    if (b.x === l.x && b.y === l.y && b.w === l.w && b.h === l.h) return null
    return updateLayers(layers, id, b)
  })
}

/** Why a layer doesn't show anywhere, or null. */
export function layerProblem(p: Project, l: Layer): string | null {
  if (l.sourceId) {
    const m = p.layerMedia?.find((x) => x.id === l.sourceId)
    if (!m) return 'Its file is no longer in the project.'
    if (m.missing) return 'Its file is missing.'
  }
  if (l.target === 'clip') {
    if (!l.clip || !clipPanel(p.arrangement, l.clip)) return 'Its clip is no longer in the montage.'
  } else if (l.target === 'panel') {
    const scene = p.arrangement.scenes.find((s) => s.id === l.scene)
    if (!scene) return 'Its scene no longer exists.'
    if (!scene.panels.some((sp) => sp.index === l.panel)) return 'Its panel is not in that scene any more.'
    if (l.start >= scene.duration) return 'It starts after its scene ends.'
  } else if (l.start >= p.arrangement.duration) return 'It starts after the montage ends.'
  return null
}
