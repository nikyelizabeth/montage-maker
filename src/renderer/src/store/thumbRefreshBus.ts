/** Model-level hook so non-view code can ask the thumbnail cards to refresh without importing a component.
 *  Thumb.tsx registers its `refreshThumb` here at load. */
let handler: ((file: string) => void) | null = null

export function setThumbRefreshHandler(fn: ((file: string) => void) | null): void {
  handler = fn
}

/** A custom thumbnail was set or reset for this file (no-op until the Thumb view is loaded). */
export function requestThumbRefresh(file: string): void {
  handler?.(file)
}
