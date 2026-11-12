import { normalizeArea, SPLIT_LABELS, SPLIT_PRESETS, type SplitPreset } from './bgAreas'
import type { BackgroundRule } from './background'
import { layerList, layerName, MAX_BG_LAYERS } from './bgLayers'
import type { Scoped } from './effects'

/**
 * Empty-preview background context menu (Video + Music Video): pure outline + helpers.
 * Panel context menu is Must-not-touch — this module never builds it.
 */

export const EMPTY_BG_ADD_ACTIONS = [
  'colour',
  'gradient',
  'imageLibrary',
  'imageComputer',
  'videoLibrary',
  'videoComputer',
  'blurCurrent'
] as const
export type EmptyBgAddAction = (typeof EMPTY_BG_ADD_ACTIONS)[number]

export const EMPTY_BG_ADD_LABELS: Record<EmptyBgAddAction, string> = {
  colour: 'Colour…',
  gradient: 'Gradient…',
  imageLibrary: 'Image from library…',
  imageComputer: 'Image from computer…',
  videoLibrary: 'Video from library…',
  videoComputer: 'Video from computer…',
  blurCurrent: 'Blur of current media'
}

/** Split presets offered on the empty-background menu (plus “match panel layout”). */
export const EMPTY_BG_SPLIT_PRESETS: readonly (SplitPreset | 'panels')[] = [...SPLIT_PRESETS, 'panels']

export function emptyBgSplitLabel(preset: SplitPreset | 'panels'): string {
  return preset === 'panels' ? 'Match panel layout' : SPLIT_LABELS[preset]
}

export interface EmptyBgMenuState {
  /** Layers of the scope under the playhead (bottom first). */
  layers: BackgroundRule[]
  /** Layer index under the pointer (split region), or 0. */
  index: number
  /** True when a picture/video is showing in a panel at the playhead. */
  hasCurrentMedia: boolean
  /** Library has at least one image / video. */
  hasLibraryImage: boolean
  hasLibraryVideo: boolean
  /** Why Add panel is disabled, or null when allowed. */
  addPanelWhy: string | null
}

export interface EmptyBgMenuItemSpec {
  id: string
  label: string
  disabled?: boolean
  title?: string
  items?: EmptyBgMenuItemSpec[]
  separator?: boolean
}

/**
 * Which layer owns the fraction point (topmost area that contains it). Full-frame layers
 * cover everything; a miss falls back to the bottom layer (or 0 when empty).
 */
export function bgLayerAtPoint(layers: BackgroundRule[], fx: number, fy: number): number {
  if (!layers.length) return 0
  for (let i = layers.length - 1; i >= 0; i--) {
    const a = normalizeArea(layers[i].area) ?? { x: 0, y: 0, w: 1, h: 1 }
    if (fx >= a.x && fx <= a.x + a.w + 1e-9 && fy >= a.y && fy <= a.y + a.h + 1e-9) return i
  }
  return 0
}

export function bgStackFromScope(scope: Scoped<BackgroundRule> | undefined): BackgroundRule[] {
  return layerList(scope)
}

/** Outline of the empty-background menu: Add ▸ and Split ▸ first, then rename / add panel / remove. */
export function buildEmptyBgMenuSpec(st: EmptyBgMenuState): EmptyBgMenuItemSpec[] {
  const full = st.layers.length >= MAX_BG_LAYERS
  const hasBg = st.layers.length > 0
  const layer = st.layers[st.index]
  const renameLabel = hasBg ? layerName(layer, st.index) : 'Background'
  const addItems: EmptyBgMenuItemSpec[] = EMPTY_BG_ADD_ACTIONS.map((id) => {
    if (id === 'gradient') {
      return {
        id: `add:${id}`,
        label: EMPTY_BG_ADD_LABELS[id],
        disabled: true,
        title: 'Gradients are not in the background model yet (colour or media only)'
      }
    }
    if (id === 'blurCurrent') {
      return {
        id: `add:${id}`,
        label: EMPTY_BG_ADD_LABELS[id],
        disabled: !st.hasCurrentMedia || full,
        title: !st.hasCurrentMedia ? 'No panel media at the playhead' : full ? `At most ${MAX_BG_LAYERS} layers` : 'Use the panel’s media as a blurred background'
      }
    }
    if (id === 'imageLibrary') {
      return {
        id: `add:${id}`,
        label: EMPTY_BG_ADD_LABELS[id],
        disabled: !st.hasLibraryImage || full,
        title: !st.hasLibraryImage ? 'No images in the Library' : full ? `At most ${MAX_BG_LAYERS} layers` : undefined
      }
    }
    if (id === 'videoLibrary') {
      return {
        id: `add:${id}`,
        label: EMPTY_BG_ADD_LABELS[id],
        disabled: !st.hasLibraryVideo || full,
        title: !st.hasLibraryVideo ? 'No videos in the Library' : full ? `At most ${MAX_BG_LAYERS} layers` : undefined
      }
    }
    return {
      id: `add:${id}`,
      label: EMPTY_BG_ADD_LABELS[id],
      disabled: full && (id === 'imageComputer' || id === 'videoComputer'),
      title: full ? `At most ${MAX_BG_LAYERS} layers` : undefined
    }
  })
  const splitItems: EmptyBgMenuItemSpec[] = EMPTY_BG_SPLIT_PRESETS.map((preset) => {
    const n = preset === 'panels' ? 2 : preset === 'largeLeft2' ? 3 : preset === 'rows3' || preset === 'cols3' ? 3 : preset === 'grid2x2' ? 4 : 2
    const need = Math.max(st.layers.length, 1) + n - 1
    const blocked = need > MAX_BG_LAYERS
    return {
      id: `split:${preset}`,
      label: emptyBgSplitLabel(preset),
      disabled: blocked,
      title: blocked ? `A scope holds at most ${MAX_BG_LAYERS} background layers` : undefined
    }
  })
  const out: EmptyBgMenuItemSpec[] = [
    { id: 'add', label: 'Add background', items: addItems },
    { id: 'split', label: 'Split background', items: splitItems },
    {
      id: 'rename',
      label: 'Rename background…',
      disabled: !hasBg,
      title: hasBg ? `Rename “${renameLabel}”` : 'Right-click a background layer to rename it'
    },
    { id: 'sep1', label: '', separator: true },
    {
      id: 'addPanel',
      label: 'Add panel',
      disabled: !!st.addPanelWhy,
      title: st.addPanelWhy ?? 'Add a panel to this scene (undoable)'
    }
  ]
  if (hasBg) {
    out.push({
      id: 'remove',
      label: st.layers.length > 1 ? `Remove “${renameLabel}”` : 'Remove background',
      title: 'Undo brings it back'
    })
    out.push({
      id: 'reset',
      label: 'Reset backgrounds',
      title: 'Removes every background layer; the base colour shows again'
    })
  }
  return out
}

/** Top-level labels only (for tests). */
export function emptyBgMenuTopLabels(st: EmptyBgMenuState): string[] {
  return buildEmptyBgMenuSpec(st).filter((i) => !i.separator).map((i) => i.label)
}

/**
 * Frozen Must-not-touch contract: top-level labels of the panel context menu
 * (`buildPanelMenu` in PanelMenu.tsx), in order. First entry is the dynamic panel title.
 */
export const PANEL_CONTEXT_MENU_TOP_LABELS = [
  '<panel title>',
  'Add',
  'Media',
  'Look · opacity',
  'Edges',
  'Background',
  'Effects on this panel',
  'Arrange',
  'Rename…',
  'Delete panel'
] as const
