/**
 * Stored shape and validation of mixer VCA groups (G-4; behaviour in `vca.ts`). Kept free of `model.ts` imports because
 * `model.ts` runs `vcaListProblem` for the `setVcas` command.
 */
import { isMusicId, isObj } from './check'

/** model.ts MIN_GAIN_DB / MAX_GAIN_DB (a test pins them equal). */
export const VCA_MIN_DB = -96
export const VCA_MAX_DB = 24

/** Which member settings a VCA controls (absent field = on). */
export interface VcaAttrs { gain?: boolean; mute?: boolean; solo?: boolean; [unknown: string]: unknown }
export interface VcaGroup {
  id: string
  name: string
  /** dB added to every member's fader, VCA_MIN_DB..VCA_MAX_DB (0 = no change). */
  gainDb: number
  mute: boolean
  solo: boolean
  /** Track ids this VCA controls directly (a track may sit in several VCAs). */
  members: string[]
  /** The VCA that controls this one (nested groups); null or absent = top level. */
  parent?: string | null
  attrs?: VcaAttrs
  /** `#rrggbb` (absent: default). */
  color?: string
  [unknown: string]: unknown
}

export const VCA_CAPS = { groups: 64, members: 256, depth: 4, nameLength: 64 } as const
export const VCA_ATTR_KEYS = ['gain', 'mute', 'solo'] as const

const isDb = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= VCA_MIN_DB && v <= VCA_MAX_DB

/** Structural problem of one VCA entry (null = fine). */
function entryProblem(x: Record<string, unknown>, where: string): string | null {
  if (typeof x.name !== 'string' || x.name.length === 0 || x.name.length > VCA_CAPS.nameLength) return `${where}: name is missing or longer than ${VCA_CAPS.nameLength} characters`
  if (!isDb(x.gainDb)) return `${where}: level is out of range`
  if (typeof x.mute !== 'boolean' || typeof x.solo !== 'boolean') return `${where}: mute and solo must be on or off`
  if (!Array.isArray(x.members) || x.members.length > VCA_CAPS.members) return `${where}: members must be a list of at most ${VCA_CAPS.members}`
  if (!x.members.every(isMusicId) || new Set(x.members).size !== x.members.length) return `${where}: a member id is invalid or listed twice`
  if (x.parent !== undefined && x.parent !== null && !isMusicId(x.parent)) return `${where}: parent is invalid`
  if (x.attrs !== undefined) {
    if (!isObj(x.attrs)) return `${where}: attributes are invalid`
    for (const k of VCA_ATTR_KEYS) if (x.attrs[k] !== undefined && typeof x.attrs[k] !== 'boolean') return `${where}: attribute ${k} must be on or off`
  }
  if (x.color !== undefined && (typeof x.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(x.color))) return `${where}: colour is invalid`
  return null
}

/**
 * Why `raw` is not a valid VCA list (null = valid). `trackIds` (on write): a VCA id may not be a track id or "master"
 * (VCA automation is addressed by the VCA id). Parents must exist, no loops, nesting at most `VCA_CAPS.depth` deep.
 */
export function vcaListProblem(raw: unknown, trackIds?: ReadonlySet<string>): string | null {
  if (!Array.isArray(raw)) return 'VCAs must be a list'
  if (raw.length > VCA_CAPS.groups) return `at most ${VCA_CAPS.groups} VCAs`
  const ids = new Set<string>()
  for (const v of raw as unknown[]) {
    if (!isObj(v) || !isMusicId(v.id) || ids.has(v.id) || v.id === 'master') return 'a VCA id is missing, invalid or used twice'
    if (trackIds?.has(v.id)) return `VCA ${v.id}: a track already uses that id`
    ids.add(v.id)
    const p = entryProblem(v, `VCA ${v.id}`)
    if (p) return p
  }
  const parentOf = new Map((raw as VcaGroup[]).map((v) => [v.id, v.parent ?? null]))
  for (const v of raw as VcaGroup[]) {
    let at: string | null = v.parent ?? null
    let depth = 0
    while (at !== null) {
      if (!parentOf.has(at)) return `VCA ${v.id}: its parent VCA is not there`
      if (at === v.id) return `VCA ${v.id}: a VCA cannot control itself`
      if (++depth >= VCA_CAPS.depth) return `VCA ${v.id}: VCAs nest at most ${VCA_CAPS.depth} deep`
      at = parentOf.get(at) ?? null
    }
  }
  return null
}
