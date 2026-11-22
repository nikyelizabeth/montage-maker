/**
 * Proxy -> original binding (IN-proxies). Pure logic, no fs, no electron.
 * A proxy remembers WHICH original it stands for by content hash (+ optional reel / start timecode),
 * never by path, so offline-to-online conform survives renames of either file.
 * Plain (unprotected) media only: protected items never get a plaintext binding record.
 */

export interface ProxyBinding {
  version: 1
  /** SHA-256 (hex) of the original's bytes, as recorded at offload/prepare time. */
  sourceSha256: string
  sourceSize: number
  /** Reel name from the card folder / camera metadata, when known. */
  reel?: string
  /** Start timecode of the original, "HH:MM:SS:FF" (or ;FF drop-frame), when known. */
  tcStart?: string
  /** Last known proxy file name and size; the name may go stale if the user renames it. */
  proxyName: string
  proxySize: number
  /** SHA-256 of the proxy's bytes: lets a renamed proxy be found again. */
  proxySha256?: string
}

export interface ProxyBindingIndex {
  version: 1
  /** Keyed by original SHA-256. */
  bindings: Record<string, ProxyBinding>
}

export const emptyBindingIndex = (): ProxyBindingIndex => ({ version: 1, bindings: {} })

const HEX64 = /^[0-9a-f]{64}$/
const TC = /^\d{2}:\d{2}:\d{2}[:;]\d{2}$/

/** Builds a binding; throws on a malformed hash so a bad record is never stored. */
export function makeBinding(i: Omit<ProxyBinding, 'version'>): ProxyBinding {
  const h = i.sourceSha256.toLowerCase()
  if (!HEX64.test(h)) throw new Error('Invalid source hash.')
  if (i.proxySha256 !== undefined && !HEX64.test(i.proxySha256.toLowerCase())) throw new Error('Invalid proxy hash.')
  if (i.tcStart !== undefined && !TC.test(i.tcStart)) throw new Error('Invalid start timecode.')
  return { ...i, version: 1, sourceSha256: h, proxySha256: i.proxySha256?.toLowerCase() }
}

/** Returns a new index with the binding added or replaced (latest wins per original). */
export function withBinding(idx: ProxyBindingIndex, b: ProxyBinding): ProxyBindingIndex {
  return { version: 1, bindings: { ...idx.bindings, [b.sourceSha256]: b } }
}

/** Parses a stored index; anything unreadable gives an empty index (a cache, never authoritative data). */
export function parseBindingIndex(text: string): ProxyBindingIndex {
  try {
    const j = JSON.parse(text) as Partial<ProxyBindingIndex>
    if (j && j.version === 1 && j.bindings && typeof j.bindings === 'object') {
      const out: Record<string, ProxyBinding> = {}
      for (const [k, v] of Object.entries(j.bindings)) {
        if (HEX64.test(k) && v && v.version === 1 && v.sourceSha256 === k && typeof v.proxyName === 'string') out[k] = v
      }
      return { version: 1, bindings: out }
    }
  } catch {
    /* fall through */
  }
  return emptyBindingIndex()
}

export interface BindingMeta {
  sourceSha256: string
  reel?: string
  tcStart?: string
}

/**
 * What a Library asset can tell the proxy binding: its content hash (the same SHA-256 the offload report
 * and the Library duplicate check use), plus reel / start TC when the asset carries them. Null when there
 * is no usable hash, or the hash was taken from an older state of the file (`hashSource` != `source`), so
 * a stale hash is never bound. A malformed TC is dropped, never stored. Assets without offload data give
 * a hash-only binding or null; neither is an error.
 */
export function bindingMetaFor(
  a: { sha256?: string; hashSource?: string; reel?: string; tcStart?: string },
  source: string
): BindingMeta | null {
  if (!a.sha256 || !HEX64.test(a.sha256.toLowerCase())) return null
  if (a.hashSource !== undefined && a.hashSource !== source) return null
  return {
    sourceSha256: a.sha256.toLowerCase(),
    reel: a.reel || undefined,
    tcStart: a.tcStart && TC.test(a.tcStart) ? a.tcStart : undefined
  }
}

export type BindingCheck ='ok' | 'missing-original' | 'hash-mismatch'

/**
 * Reel name and start timecode from probe tag maps (format tags first, then stream tags). Keys are matched
 * case-insensitively; only camera metadata is used, never guessed. A malformed timecode is dropped, not repaired.
 */
export function parseReelTc(tagMaps: ReadonlyArray<Record<string, unknown> | null | undefined>): { reel?: string; tcStart?: string } {
  const pick = (name: string): string | undefined => {
    for (const m of tagMaps) {
      if (!m) continue
      for (const k of Object.keys(m)) {
        if (k.toLowerCase() !== name) continue
        const v = m[k]
        if (typeof v === 'string' && v.trim()) return v.trim()
      }
    }
    return undefined
  }
  const reel = pick('reel_name')
  const tc = pick('timecode')
  return { reel: reel?.slice(0, 64), tcStart: tc && TC.test(tc) ? tc : undefined }
}

/** Compares a binding with the original found on disk (null = not there). */
export function checkOriginal(b: ProxyBinding, original: { size: number; sha256: string } | null): BindingCheck {
  if (!original) return 'missing-original'
  if (original.sha256.toLowerCase() !== b.sourceSha256 || original.size !== b.sourceSize) return 'hash-mismatch'
  return 'ok'
}

export interface ProxyCandidate {
  name: string
  size: number
  sha256?: string
}

/**
 * Finds the proxy file of a binding among candidates. The recorded name wins when it still matches;
 * otherwise a renamed copy is recognised by its content hash (or, without hashes, a unique size match is
 * NOT trusted: only hashes identify a renamed file).
 */
export function findProxy(b: ProxyBinding, candidates: ProxyCandidate[]): ProxyCandidate | null {
  const byName = candidates.find((c) => c.name === b.proxyName && c.size === b.proxySize && (!b.proxySha256 || !c.sha256 || c.sha256 === b.proxySha256))
  if (byName) return byName
  if (!b.proxySha256) return null
  return candidates.find((c) => c.sha256 === b.proxySha256) ?? null
}
