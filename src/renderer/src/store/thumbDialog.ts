import { useSyncExternalStore } from 'react'

/** What a chosen picture is for (spec 25: the target is always explicit). */
export type ThumbTarget =
  | { kind: 'items'; files: string[] }
  | { kind: 'project' }
  | { kind: 'export'; file: string }
  /** Not decided yet (e.g. after capturing a panel): the dialog asks. */
  | { kind: 'choose' }

export interface ThumbRequest {
  target: ThumbTarget
  /** Start from the held capture. */
  useCapture?: boolean
}

let req: ThumbRequest | null = null
const subs = new Set<() => void>()
export const openThumbnailDialog = (r: ThumbRequest): void => {
  req = r
  subs.forEach((f) => f())
}
export const closeThumbnailDialog = (): void => {
  req = null
  subs.forEach((f) => f())
}
export const useThumbnailRequest = (): ThumbRequest | null =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => req
  )
