/** Pure keyboard rules for menus: which row is next, type-ahead, and what a key does in a (sub)menu. */

export interface NavRow {
  label: string
  disabled?: boolean
  separator?: boolean
  /** Has a submenu. */
  sub?: boolean
}

const selectable = (r: NavRow | undefined): boolean => !!r && !r.separator && !r.disabled

/** Next (dir 1) or previous (dir -1) selectable row, wrapping. `from` -1 means nothing is focused. -1 if none. */
export function stepIndex(rows: readonly NavRow[], from: number, dir: 1 | -1): number {
  const n = rows.length
  if (!n) return -1
  let i = from
  for (let k = 0; k < n; k++) {
    i = from < 0 && k === 0 ? (dir === 1 ? 0 : n - 1) : (((i + dir) % n) + n) % n
    if (selectable(rows[i])) return i
  }
  return -1
}

export const firstIndex = (rows: readonly NavRow[]): number => stepIndex(rows, -1, 1)
export const lastIndex = (rows: readonly NavRow[]): number => stepIndex(rows, -1, -1)

const norm = (s: string): string => s.replace(/&/g, '').trim().toLowerCase()

/**
 * Type-ahead: the next selectable row after `from` whose label starts with `typed` (case-insensitive).
 * Typing the same letter again cycles through the rows that start with it. -1 if nothing matches.
 */
export function typeaheadIndex(rows: readonly NavRow[], from: number, typed: string): number {
  const t = typed.toLowerCase()
  if (!t) return -1
  const cycle = t.length > 1 && [...t].every((c) => c === t[0])
  const needle = cycle ? t[0] : t
  const n = rows.length
  // A longer prefix may still match the focused row itself; a single repeated letter moves on.
  const start = cycle || t.length === 1 ? from + 1 : Math.max(from, 0)
  for (let k = 0; k < n; k++) {
    const i = (((start + k) % n) + n) % n
    if (selectable(rows[i]) && norm(rows[i].label).startsWith(needle)) return i
  }
  return -1
}

/**
 * Mnemonic letter per top-level label (lower case, '' when none). An explicit `&F` marker wins; otherwise the first letter or
 * digit of the label that no earlier menu uses. Two menus never share a letter, so Alt+letter is unambiguous.
 */
export function assignMnemonics(labels: readonly string[]): string[] {
  const taken = new Set<string>()
  const out: string[] = labels.map(() => '')
  const isKey = (c: string): boolean => /^[a-z0-9]$/.test(c)
  labels.forEach((l, i) => {
    const m = /&([^&])/.exec(l)
    if (m && isKey(m[1].toLowerCase()) && !taken.has(m[1].toLowerCase())) {
      out[i] = m[1].toLowerCase()
      taken.add(out[i])
    }
  })
  labels.forEach((l, i) => {
    if (out[i]) return
    for (const ch of norm(l)) {
      if (isKey(ch) && !taken.has(ch)) {
        out[i] = ch
        taken.add(ch)
        return
      }
    }
  })
  return out
}

/** Index of the menu whose mnemonic is `key`, or -1. */
export const mnemonicIndex = (mnemonics: readonly string[], key: string): number => (key.length === 1 ? mnemonics.indexOf(key.toLowerCase()) : -1)

/** Display label without the `&` marker. */
export const stripMnemonicMarker = (label: string): string => label.replace(/&(.)/g, '$1')

/** Next/previous top-level menu, wrapping; `from` -1 gives the first (dir 1) or last (dir -1). */
export function stepBar(count: number, from: number, dir: 1 | -1): number {
  if (count <= 0) return -1
  if (from < 0) return dir === 1 ? 0 : count - 1
  return (((from + dir) % count) + count) % count
}

export type NavAction =
  | { type: 'focus'; index: number }
  | { type: 'openSub'; index: number }
  | { type: 'closeSub' }
  | { type: 'activate'; index: number }
  | { type: 'close' }
  | { type: 'sibling'; dir: 1 | -1 }
  | { type: 'none' }

export interface NavState {
  rows: readonly NavRow[]
  /** Focused row, -1 if none. */
  index: number
  /** 0 for a top-level menu, 1+ for a flyout. */
  depth: number
  /** The top-level menu hangs from a menu bar, so Left/Right at depth 0 move to the neighbouring menu. */
  inBar?: boolean
}

/** What a key does. `typed` is the type-ahead buffer including this key. Keys the menu does not handle give `none`. */
export function navKey(key: string, s: NavState, typed = ''): NavAction {
  const cur = s.rows[s.index]
  switch (key) {
    case 'ArrowDown': {
      const i = stepIndex(s.rows, s.index, 1)
      return i < 0 ? { type: 'none' } : { type: 'focus', index: i }
    }
    case 'ArrowUp': {
      const i = stepIndex(s.rows, s.index, -1)
      return i < 0 ? { type: 'none' } : { type: 'focus', index: i }
    }
    case 'Home': {
      const i = firstIndex(s.rows)
      return i < 0 ? { type: 'none' } : { type: 'focus', index: i }
    }
    case 'End': {
      const i = lastIndex(s.rows)
      return i < 0 ? { type: 'none' } : { type: 'focus', index: i }
    }
    case 'ArrowRight':
      if (selectable(cur) && cur?.sub) return { type: 'openSub', index: s.index }
      return s.depth === 0 && s.inBar ? { type: 'sibling', dir: 1 } : { type: 'none' }
    case 'ArrowLeft':
      if (s.depth > 0) return { type: 'closeSub' }
      return s.inBar ? { type: 'sibling', dir: -1 } : { type: 'none' }
    case 'Enter':
    case ' ':
      if (!selectable(cur)) return { type: 'none' }
      return cur?.sub ? { type: 'openSub', index: s.index } : { type: 'activate', index: s.index }
    case 'Escape':
      return s.depth > 0 ? { type: 'closeSub' } : { type: 'close' }
    case 'Tab':
      return { type: 'close' }
    default:
      if (key.length === 1 && typed) {
        const i = typeaheadIndex(s.rows, s.index, typed)
        if (i >= 0) return { type: 'focus', index: i }
      }
      return { type: 'none' }
  }
}
