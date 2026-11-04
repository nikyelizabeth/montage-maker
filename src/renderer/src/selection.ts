import { useCallback, useMemo, useRef, useState } from 'react'

/**
 * Either explicit ids, or "everything matching the current filter" minus exclusions.
 * The second form covers items that aren't rendered (virtualized) without listing them.
 */
type SelectionState = { all: false; ids: Set<string> } | { all: true; excluded: Set<string> }

export interface Selection {
  count: number
  isAll: boolean
  has: (id: string) => boolean
  click: (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }, id: string) => void
  selectAllMatching: () => void
  clear: () => void
  /** Selects exactly these items. */
  set: (ids: string[]) => void
  /** Selected ids, in list order. */
  ids: () => string[]
}

/** Selection over `list` (the filtered, ordered items currently shown). */
export function useSelection(list: { id: string }[]): Selection {
  const [state, setState] = useState<SelectionState>({ all: false, ids: new Set() })
  const anchor = useRef<string | null>(null)
  const index = useMemo(() => new Map(list.map((m, i) => [m.id, i])), [list])

  const has = useCallback(
    (id: string) => (state.all ? index.has(id) && !state.excluded.has(id) : state.ids.has(id)),
    [state, index]
  )

  const count = useMemo(() => {
    if (state.all) {
      let excluded = 0
      for (const id of state.excluded) if (index.has(id)) excluded++
      return list.length - excluded
    }
    let n = 0
    for (const id of state.ids) if (index.has(id)) n++
    return n
  }, [state, index, list.length])

  const ids = useCallback(
    () => (state.all ? list.filter((m) => !state.excluded.has(m.id)).map((m) => m.id) : list.filter((m) => state.ids.has(m.id)).map((m) => m.id)),
    [state, list]
  )

  const click = useCallback(
    (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }, id: string) => {
      const additive = e.ctrlKey || e.metaKey
      if (e.shiftKey && anchor.current && index.has(anchor.current) && index.has(id)) {
        const a = index.get(anchor.current)!
        const b = index.get(id)!
        const [lo, hi] = a < b ? [a, b] : [b, a]
        const range = list.slice(lo, hi + 1).map((m) => m.id)
        setState((s) => {
          if (s.all && additive) {
            const excluded = new Set(s.excluded)
            range.forEach((r) => excluded.delete(r))
            return { all: true, excluded }
          }
          const base = additive && !s.all ? s.ids : new Set<string>()
          return { all: false, ids: new Set([...base, ...range]) }
        })
        return
      }
      setState((s) => {
        if (additive) {
          if (s.all) {
            const excluded = new Set(s.excluded)
            if (excluded.has(id)) excluded.delete(id)
            else excluded.add(id)
            return { all: true, excluded }
          }
          const next = new Set(s.ids)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return { all: false, ids: next }
        }
        const only = !s.all && s.ids.size === 1 && s.ids.has(id)
        return { all: false, ids: only ? new Set() : new Set([id]) }
      })
      anchor.current = id
    },
    [index, list]
  )

  return {
    count,
    isAll: state.all,
    has,
    click,
    selectAllMatching: () => setState({ all: true, excluded: new Set() }),
    clear: () => setState({ all: false, ids: new Set() }),
    set: (next) => setState({ all: false, ids: new Set(next) }),
    ids
  }
}
