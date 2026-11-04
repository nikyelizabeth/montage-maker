import { useSyncExternalStore } from 'react'

/**
 * The project media items selected in the Library (docked Library of the editor window). The Inspector's "Media item"
 * section edits exactly these. Ids only; the items themselves come from the project.
 */
let ids: readonly string[] = []
const subs = new Set<() => void>()

export function setLibrarySelection(next: readonly string[]): void {
  if (next.length === ids.length && next.every((x, i) => x === ids[i])) return
  ids = next
  subs.forEach((f) => f())
}

export const getLibrarySelection = (): readonly string[] => ids

export function useLibrarySelectionIds(): readonly string[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => ids
  )
}
