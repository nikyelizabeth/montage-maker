/**
 * What is being dragged inside the window: project media items or Library items, by id. The ids go
 * into the drag data (read on drop) and are also kept here, because a drop target can only see the
 * data's types while the drag is over it, and the preview needs the items to say what a drop will do.
 */

import { TRANSITION_LABELS } from '../../../shared/montage/txmath'
import { FILTER_LABELS, type FilterName, type TransitionKind } from '../../../shared/types'

export const MEDIA_DRAG = 'application/x-mm-media'
export const ASSET_DRAG = 'application/x-mm-assets'
/** Named subclip range from the media library (mediaId + In/Out); drop inserts a trimmed clip. */
export const SUBCLIP_DRAG = 'application/x-mm-subclip'

export interface DragPayload {
  kind: 'media' | 'assets'
  ids: string[]
}

/** Payload written with SUBCLIP_DRAG (seconds on the parent media). */
export interface SubclipDragPayload {
  mediaId: string
  /** Optional id for diagnostics; drop uses in/out. */
  subclipId?: string
  in: number
  out: number
}

let current: DragPayload | null = null

const typeOf = (kind: DragPayload['kind']): string => (kind === 'media' ? MEDIA_DRAG : ASSET_DRAG)

/** Starts a drag of project media items or Library items. */
export function startDrag(dt: DataTransfer, kind: DragPayload['kind'], ids: string[]): void {
  dt.setData(typeOf(kind), JSON.stringify(ids))
  current = { kind, ids: [...ids] }
}

export function endDrag(): void {
  current = null
}

/** A filter or transition dragged from the effects palette onto a timeline clip. */
export const EFFECT_DRAG = 'application/x-mm-effect'
export type EffectDrop = { type: 'filter'; filter: FilterName } | { type: 'transition'; kind: TransitionKind }

export function startEffectDrag(dt: DataTransfer, effect: EffectDrop): void {
  dt.setData(EFFECT_DRAG, JSON.stringify(effect))
  dt.effectAllowed = 'copy'
}

export const isEffectDrag = (dt: DataTransfer | null): boolean => !!dt && dt.types.includes(EFFECT_DRAG)

/** The effect from a drop's data, or null. */
export function droppedEffect(dt: DataTransfer | null): EffectDrop | null {
  if (!dt) return null
  try {
    const v = JSON.parse(dt.getData(EFFECT_DRAG) || 'null') as { type?: unknown; filter?: unknown; kind?: unknown } | null
    if (v?.type === 'filter' && typeof v.filter === 'string' && v.filter in FILTER_LABELS) return { type: 'filter', filter: v.filter as FilterName }
    if (v?.type === 'transition' && typeof v.kind === 'string' && v.kind in TRANSITION_LABELS) return { type: 'transition', kind: v.kind as TransitionKind }
  } catch {
    // Not ours.
  }
  return null
}

/** The kind of a drag carrying media or Library items (from its data types), or null. */
export function dragKind(dt: DataTransfer | null): DragPayload['kind'] | null {
  if (!dt) return null
  if (dt.types.includes(MEDIA_DRAG)) return 'media'
  if (dt.types.includes(ASSET_DRAG)) return 'assets'
  return null
}

/** While a drag is over a target: its items, when it started in this window. */
export function draggedNow(dt: DataTransfer | null): DragPayload | null {
  const kind = dragKind(dt)
  return kind && current?.kind === kind ? current : null
}

/** On drop: the items from the drag data (or what this window started). */
export function droppedItems(dt: DataTransfer | null): DragPayload | null {
  const kind = dragKind(dt)
  if (!kind || !dt) return null
  try {
    const ids = JSON.parse(dt.getData(typeOf(kind)) || 'null') as unknown
    if (Array.isArray(ids) && ids.every((x) => typeof x === 'string')) return { kind, ids: ids as string[] }
  } catch {
    // Fall back to what this window started.
  }
  return current?.kind === kind ? current : null
}

export const isSubclipDrag = (dt: DataTransfer | null): boolean => !!dt && dt.types.includes(SUBCLIP_DRAG)

/**
 * Parse a SUBCLIP_DRAG JSON string. Pure: refuses non-objects, missing mediaId, or non-finite in/out.
 * Does not check parent media existence (that is resolveSubclipDrop).
 */
export function parseSubclipDragData(raw: string): SubclipDragPayload | null {
  try {
    const v = JSON.parse(raw) as { mediaId?: unknown; subclipId?: unknown; in?: unknown; out?: unknown } | null
    if (!v || typeof v !== 'object') return null
    if (typeof v.mediaId !== 'string' || !v.mediaId) return null
    if (typeof v.in !== 'number' || !Number.isFinite(v.in)) return null
    if (typeof v.out !== 'number' || !Number.isFinite(v.out)) return null
    const out: SubclipDragPayload = { mediaId: v.mediaId, in: v.in, out: v.out }
    if (typeof v.subclipId === 'string' && v.subclipId) out.subclipId = v.subclipId
    return out
  } catch {
    return null
  }
}

/** On drop: subclip range from drag data, or null when absent/invalid. */
export function droppedSubclip(dt: DataTransfer | null): SubclipDragPayload | null {
  if (!dt || !dt.types.includes(SUBCLIP_DRAG)) return null
  return parseSubclipDragData(dt.getData(SUBCLIP_DRAG) || '')
}
