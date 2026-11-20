/**
 * Renderer cache of parsed Library LUTs for Preview (COLOUR-K6).
 * Loads cube lattices via `library.lutCube`; identity / missing → no apply.
 */

import type { ParsedCube } from '../../../shared/colour/cubeParse'
import { expand1dTo3d } from '../../../shared/colour/cubeParse'

const cache = new Map<string, ParsedCube | null>()
const inflight = new Map<string, Promise<ParsedCube | null>>()

export function peekUserLutCube(id: string): ParsedCube | null | undefined {
  if (!id) return null
  return cache.has(id) ? cache.get(id) : undefined
}

export async function ensureUserLutCube(id: string): Promise<ParsedCube | null> {
  if (!id) return null
  if (cache.has(id)) return cache.get(id) ?? null
  const pending = inflight.get(id)
  if (pending) return pending
  const job = (async (): Promise<ParsedCube | null> => {
    try {
      const raw = await window.api.library.lutCube(id)
      if (!raw) {
        cache.set(id, null)
        return null
      }
      const cube: ParsedCube = {
        title: raw.title,
        kind: raw.kind,
        size: raw.size,
        domainMin: raw.domainMin,
        domainMax: raw.domainMax,
        data: Float32Array.from(raw.data)
      }
      const ready = cube.kind === '1d' ? expand1dTo3d(cube) : cube
      cache.set(id, ready)
      return ready
    } catch {
      cache.set(id, null)
      return null
    } finally {
      inflight.delete(id)
    }
  })()
  inflight.set(id, job)
  return job
}

/** Drop cache (after lock / import). */
export function clearUserLutPreviewCache(): void {
  cache.clear()
  inflight.clear()
}
