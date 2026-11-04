import { useSyncExternalStore } from 'react'

/**
 * "Show in Library" / "Show in Project Media" (player action, MP-2): the list that owns the item selects it and scrolls it
 * into view. A request is one number-stamped value; a list that mounts later still sees the latest one once.
 */
export type RevealKind = 'library' | 'project'
export interface RevealRequest {
  kind: RevealKind
  id: string
  n: number
}

let req: RevealRequest | null = null
let n = 0
const subs = new Set<() => void>()

export function requestReveal(kind: RevealKind, id: string): void {
  req = { kind, id, n: ++n }
  subs.forEach((f) => f())
}

export const getReveal = (): RevealRequest | null => req

/** Forgotten when a list consumed it, so a later mount does not jump to an old item. */
export function clearReveal(done: RevealRequest): void {
  if (req === done) req = null
}

export function useRevealRequest(kind: RevealKind): RevealRequest | null {
  const r = useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => req
  )
  return r && r.kind === kind ? r : null
}
