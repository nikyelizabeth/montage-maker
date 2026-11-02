/**
 * What is being dragged inside the window: project media items or Library items, by id. The ids go
 * into the drag data (read on drop) and are also kept here, because a drop target can only see the
 * data's types while the drag is over it, and the preview needs the items to say what a drop will do.
 */

export const MEDIA_DRAG = 'application/x-mm-media'
export const ASSET_DRAG = 'application/x-mm-assets'

export interface DragPayload {
  kind: 'media' | 'assets'
  ids: string[]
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
