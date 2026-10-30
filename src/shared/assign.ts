import type { AssignMode, MediaItem } from './types'

export const ASSIGN_MODES: { id: AssignMode; label: string; hint: string }[] = [
  { id: 'equal', label: 'Split equally', hint: 'Dealt in turn: 1, 2, 3, 1, 2, 3…' },
  { id: 'blocks', label: 'Split in blocks', hint: 'First chunk to the first panel, next chunk to the next…' },
  { id: 'random', label: 'Split randomly', hint: 'Random panel for each item, counts kept even.' },
  { id: 'copy', label: 'Copy to all', hint: 'Every item plays in every chosen panel.' },
  { id: 'unassign', label: 'Leave shared', hint: 'Unassigned items are dealt across all Auto panels.' }
]

/** Replaces the panel assignment of the items in `ids` (kept in library order). */
export function assignItems(
  media: MediaItem[],
  ids: Set<string>,
  panels: number[],
  mode: AssignMode,
  rand: () => number = Math.random
): MediaItem[] {
  const targets = [...panels].sort((a, b) => a - b)
  const selected = media.filter((m) => ids.has(m.id))
  const n = selected.length
  const p = targets.length
  const result = new Map<string, number[]>()

  if (mode === 'unassign' || p === 0) {
    selected.forEach((m) => result.set(m.id, []))
  } else if (mode === 'copy') {
    selected.forEach((m) => result.set(m.id, targets))
  } else if (mode === 'equal') {
    selected.forEach((m, i) => result.set(m.id, [targets[i % p]]))
  } else if (mode === 'blocks') {
    selected.forEach((m, i) => result.set(m.id, [targets[Math.floor((i * p) / n)]]))
  } else {
    const deck = Array.from({ length: n }, (_, i) => targets[i % p])
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    selected.forEach((m, i) => result.set(m.id, [deck[i]]))
  }

  return media.map((m) => (result.has(m.id) ? { ...m, panels: result.get(m.id)! } : m))
}
