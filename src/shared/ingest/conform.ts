/**
 * Offline-to-online conform — pure matching logic (no fs, no electron, no network). Contract: planning/reports/IX-contract.md.
 * Matches an offline clip (proxy / renamed / relinked-away asset) to candidate originals by content hash, reel + source
 * timecode, or clip name, and says WHY. Never "first same-name file wins": ambiguous, missing and mismatched sources are
 * reported and left untouched. NOT the slow-mo `montage/conform.ts`.
 */

export interface ConformOffline {
  id: string
  name: string
  sha256?: string
  reel?: string
  /** Start timecode label HH:MM:SS:FF (or ;FF). */
  tcStart?: string
  fps?: number
  durationSec?: number
  /** Range of the original the project actually uses (seconds); must fit inside the original. */
  usedRange?: { inSec: number; outSec: number }
  /** Profile (data area) the project belongs to; originals from another profile are never offered. */
  profile?: string
}

export interface ConformCandidate {
  id: string
  /** File name without folder. */
  name: string
  path: string
  exists: boolean
  size?: number
  sha256?: string
  reel?: string
  tcStart?: string
  fps?: number
  durationSec?: number
  profile?: string
}

export type ConformStatus = 'matched' | 'missing' | 'ambiguous' | 'mismatch'
export type ConformMethod = 'hash' | 'reel-tc' | 'name'

export interface ConformResult {
  offlineId: string
  status: ConformStatus
  method: ConformMethod | null
  candidateId: string | null
  detail: string
  /** Competing candidates when ambiguous. */
  candidates?: string[]
}

const TC = /^\d{2}:\d{2}:\d{2}[:;]\d{2}$/
const lc = (v?: string): string => (v ?? '').trim().toLowerCase()
const stem = (n: string): string => lc(n).replace(/\.[^.]+$/, '')
const DUR_TOL = 0.5

function tcFrames(tc: string, fps: number): number | null {
  if (!TC.test(tc) || !(fps > 0)) return null
  const [h, m, s, f] = tc.split(/[:;]/).map(Number) as [number, number, number, number]
  return ((h * 60 + m) * 60 + s) * Math.round(fps) + f
}

const res = (o: ConformOffline, r: Omit<ConformResult, 'offlineId'>): ConformResult => ({ offlineId: o.id, ...r })

/** Why a single candidate cannot stand in for the offline clip (null = it can). */
function incompatible(o: ConformOffline, c: ConformCandidate): string | null {
  if (o.fps && c.fps && Math.abs(o.fps - c.fps) > 0.01) return `Frame rate differs (offline ${o.fps}, original ${c.fps}).`
  if (o.usedRange && c.durationSec !== undefined && o.usedRange.outSec > c.durationSec + DUR_TOL) {
    return `The used range ends at ${o.usedRange.outSec.toFixed(2)} s but the original is only ${c.durationSec.toFixed(2)} s long.`
  }
  return null
}

function decide(o: ConformOffline, method: ConformMethod, pool: ConformCandidate[], what: string): ConformResult {
  if (pool.length > 1) {
    return res(o, { status: 'ambiguous', method, candidateId: null, candidates: pool.map((c) => c.id), detail: `${pool.length} originals match by ${what} (${pool.map((c) => c.name).join(', ')}); refusing to pick one.` })
  }
  const c = pool[0]!
  if (!c.exists) return res(o, { status: 'missing', method, candidateId: c.id, detail: `The original ${c.name} is listed but not on disk.` })
  const bad = incompatible(o, c)
  if (bad) return res(o, { status: 'mismatch', method, candidateId: c.id, detail: bad })
  return res(o, { status: 'matched', method, candidateId: c.id, detail: `Matched by ${what}.` })
}

/**
 * Match one offline clip. Order: content hash (exact), reel + start timecode, then clip name — each step only used when the
 * stronger one gave no candidates. A name match is refused when a hash is known and the file's hash differs (hash conflict).
 */
export function matchOffline(o: ConformOffline, all: ConformCandidate[]): ConformResult {
  const pool = all.filter((c) => !o.profile || !c.profile || c.profile === o.profile)
  const refused = all.length - pool.length

  if (o.sha256) {
    const h = lc(o.sha256)
    const byHash = pool.filter((c) => c.sha256 && lc(c.sha256) === h)
    if (byHash.length) return decide(o, 'hash', byHash, 'content hash')
  }

  if (o.reel && o.tcStart && o.fps) {
    const want = tcFrames(o.tcStart, o.fps)
    const byTc = pool.filter((c) => {
      if (lc(c.reel) !== lc(o.reel) || !c.tcStart || want === null) return false
      const got = tcFrames(c.tcStart, c.fps ?? o.fps!)
      return got !== null && got === want
    })
    if (byTc.length) return decide(o, 'reel-tc', byTc, 'reel and start timecode')
    const sameReel = pool.filter((c) => lc(c.reel) === lc(o.reel) && c.tcStart)
    if (sameReel.length) {
      return res(o, { status: 'mismatch', method: 'reel-tc', candidateId: null, candidates: sameReel.map((c) => c.id), detail: `Reel ${o.reel} exists but no file starts at ${o.tcStart}.` })
    }
  }

  const byName = pool.filter((c) => stem(c.name) === stem(o.name))
  if (byName.length) {
    if (o.sha256) {
      const known = byName.filter((c) => c.sha256)
      if (known.length === byName.length) {
        return res(o, { status: 'mismatch', method: 'name', candidateId: byName.length === 1 ? byName[0]!.id : null, candidates: byName.map((c) => c.id), detail: 'A file with this name exists but its content hash differs from the one this clip was made from.' })
      }
    }
    if (o.durationSec !== undefined) {
      const near = byName.filter((c) => c.durationSec === undefined || Math.abs(c.durationSec - o.durationSec!) <= DUR_TOL)
      if (!near.length) {
        return res(o, { status: 'mismatch', method: 'name', candidateId: byName.length === 1 ? byName[0]!.id : null, candidates: byName.map((c) => c.id), detail: 'A file with this name exists but its length differs.' })
      }
      return decide(o, 'name', near, 'clip name and length')
    }
    return decide(o, 'name', byName, 'clip name')
  }

  return res(o, {
    status: 'missing', method: null, candidateId: null,
    detail: refused ? `No original found (${refused} candidate${refused === 1 ? '' : 's'} in another profile were not considered).` : 'No original found.'
  })
}

export interface ConformPlan {
  results: ConformResult[]
  /** offlineId -> candidate id, only for status 'matched'. Apply is all-or-nothing per project transaction. */
  apply: Array<{ offlineId: string; candidateId: string }>
  counts: Record<ConformStatus, number>
}

/**
 * Plan a conform for a set of offline clips. Two clips pointing at the same original with different content claims,
 * or one candidate claimed by clips with different hashes, are not special-cased: each is matched on its own and the
 * apply list contains only unambiguous matches.
 */
export function planConform(offline: ConformOffline[], candidates: ConformCandidate[]): ConformPlan {
  const results = offline.map((o) => matchOffline(o, candidates))
  const counts: Record<ConformStatus, number> = { matched: 0, missing: 0, ambiguous: 0, mismatch: 0 }
  for (const r of results) counts[r.status]++
  const apply = results.filter((r) => r.status === 'matched' && r.candidateId).map((r) => ({ offlineId: r.offlineId, candidateId: r.candidateId! }))
  return { results, apply, counts }
}

/** What the Conform dialog shows after a scan (no paths of other profiles; `to` is the chosen original). */
export interface LibraryConformPreview {
  token: number
  counts: Record<ConformStatus, number>
  report: string
  rows: Array<{ id: string; name: string; status: ConformStatus; method: ConformMethod | null; detail: string; to?: string }>
}

/** Plain-text mismatch report: one line per clip that was not matched, with its reason. */
/** Appended to the preview report when the scan could not read some folders. */
export function skippedNote(n: number): string {
  return n > 0 ? `\nNote: ${n} folder${n === 1 ? ' was' : 's were'} skipped because ${n === 1 ? 'it' : 'they'} could not be read, so matches inside ${n === 1 ? 'it' : 'them'} are missing.` : ''
}

export function conformReport(plan: ConformPlan, nameOf: (offlineId: string) => string): string {
  const lines = [`Conform: ${plan.counts.matched} matched, ${plan.counts.ambiguous} ambiguous, ${plan.counts.mismatch} mismatched, ${plan.counts.missing} missing.`]
  for (const r of plan.results) if (r.status !== 'matched') lines.push(`${r.status.toUpperCase()}: ${nameOf(r.offlineId)} — ${r.detail}`)
  return lines.join('\n')
}
