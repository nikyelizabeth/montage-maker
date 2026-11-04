/**
 * Remembers the scroll position of docked scroll containers by region id, so a region that left (hidden, or in a window
 * of its own) and comes back shows the same place (plan 7.2, req 42). Positions are numbers only, kept in memory.
 */
export interface ScrollEl {
  scrollTop: number
  addEventListener(type: 'scroll', cb: () => void): void
  removeEventListener(type: 'scroll', cb: () => void): void
}

type Later = (fn: () => void) => void

export function createScrollMemory(later: Later = (fn) => void requestAnimationFrame(fn)): {
  /** A stable callback ref for the container of `id`. */
  ref: (id: string) => (el: ScrollEl | null) => void
  get: (id: string) => number
} {
  const pos = new Map<string, number>()
  const refs = new Map<string, (el: ScrollEl | null) => void>()
  const get = (id: string): number => pos.get(id) ?? 0
  const ref = (id: string): ((el: ScrollEl | null) => void) => {
    const have = refs.get(id)
    if (have) return have
    let off: (() => void) | null = null
    const made = (el: ScrollEl | null): void => {
      off?.()
      off = null
      if (!el) return
      const saved = get(id)
      if (saved > 0) {
        el.scrollTop = saved
        later(() => {
          if (get(id) === saved) el.scrollTop = saved // the content may have been laid out after the first set
        })
      }
      const onScroll = (): void => void pos.set(id, Math.max(0, el.scrollTop))
      el.addEventListener('scroll', onScroll)
      off = () => el.removeEventListener('scroll', onScroll)
    }
    refs.set(id, made)
    return made
  }
  return { ref, get }
}
