import { NODECOMP_LIMITS } from './types'

/**
 * Per-node result cache keyed by content hash (node params + input hashes + source content keys + size + active state).
 * Memory only, LRU by bytes. Nothing is written to disk or a shared cache, so protected-source frames never persist;
 * callers MUST call `clear()` on lock / profile close (it also zero-fills the buffers).
 */
export class NodeCache {
  private map = new Map<string, Uint8ClampedArray>()
  private bytes = 0
  hits = 0
  misses = 0

  private readonly budget: number
  constructor(budget: number = NODECOMP_LIMITS.cacheBytes) {
    this.budget = budget
  }

  get(key: string): Uint8ClampedArray | undefined {
    const v = this.map.get(key)
    if (!v) {
      this.misses++
      return undefined
    }
    this.hits++
    this.map.delete(key)
    this.map.set(key, v)
    return v
  }

  set(key: string, data: Uint8ClampedArray): void {
    if (data.byteLength > this.budget) return
    const old = this.map.get(key)
    if (old) {
      this.bytes -= old.byteLength
      this.map.delete(key)
    }
    this.map.set(key, data)
    this.bytes += data.byteLength
    for (const [k, v] of this.map) {
      if (this.bytes <= this.budget) break
      if (k === key) continue
      this.map.delete(k)
      this.bytes -= v.byteLength
      v.fill(0)
    }
  }

  get size(): number {
    return this.map.size
  }

  get byteSize(): number {
    return this.bytes
  }

  clear(): void {
    for (const v of this.map.values()) v.fill(0)
    this.map.clear()
    this.bytes = 0
  }
}
