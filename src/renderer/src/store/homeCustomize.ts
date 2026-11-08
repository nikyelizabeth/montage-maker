import { useSyncExternalStore } from 'react'

/** Whether Home is being customized. The top bar's Customize button and the Home page share it (UI state only, not saved). */
let on = false
const subs = new Set<() => void>()

export function setHomeCustomizing(v: boolean): void {
  if (v === on) return
  on = v
  subs.forEach((f) => f())
}

const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useHomeCustomizing = (): boolean => useSyncExternalStore(subscribe, () => on)
