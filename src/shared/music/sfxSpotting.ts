/**
 * POST-SFX: SFX spotting model (see docs/spec/audio-post-sfx-spotting.md).
 *
 * Pure TS, no I/O. A spotting link joins one picture marker to one Library asset (an SFX the user picked) and states where on the
 * montage clock it is placed. Nothing here edits media: placements are data, applied/undone as whole-list replacements.
 *
 * Rules enforced here:
 *  - only permissive or user-owned content may be placed; unknown or commercial provenance is refused, never guessed;
 *  - online search is opt-in, default off, and denied while the profile is locked or a decoy;
 *  - an online query never carries marker or cue text from a protected project;
 *  - a sealed (protected) asset is only placed when its area is unlocked.
 */
import type { Marker } from '../montage/markers'

/** The credits rows this module writes (a structural subset of the credits module's row union). */
export type SfxCreditRow = { kind: 'spacer'; lines?: number } | { kind: 'title'; text: string } | { kind: 'name'; text: string }

export class SfxSpottingError extends Error {}

/** Licences accepted for placement. Anything else is refused. */
export const SFX_PERMISSIVE_LICENSES = ['user-owned', 'public-domain', 'cc0', 'cc-by', 'mit', 'bsd', 'apache-2.0'] as const
export type SfxLicense = (typeof SFX_PERMISSIVE_LICENSES)[number]

/** Licences that need the attribution text kept with the asset (and carried to credits). */
const NEEDS_ATTRIBUTION: ReadonlySet<string> = new Set<SfxLicense>(['cc-by', 'mit', 'bsd', 'apache-2.0'])

/** Provenance stored on a Library asset (`Asset.sfx`). Additive; absent = unknown provenance. */
export interface SfxProvenance {
  license: string
  attribution?: string
  sourceUrl?: string
}

export const SFX_CAPS = { attribution: 500, url: 500, links: 500 } as const
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
// Built from a string so the source stays ASCII (a raw U+2028 in a regex literal is a syntax error).
const CONTROL = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]')

export type SfxLicenseVerdict = { ok: true; license: SfxLicense; attribution?: string } | { ok: false; reason: string }

/** Decides whether an asset's provenance allows placement. Never invents certainty: missing or unknown is a refusal. */
export function checkSfxLicense(p: SfxProvenance | undefined): SfxLicenseVerdict {
  if (!p || typeof p.license !== 'string') return { ok: false, reason: 'No licence is recorded for this sound; set it before placing.' }
  const lic = p.license.trim().toLowerCase()
  if (!(SFX_PERMISSIVE_LICENSES as readonly string[]).includes(lic)) return { ok: false, reason: `Licence "${lic.slice(0, 40)}" is not permissive or user-owned.` }
  const attribution = typeof p.attribution === 'string' ? p.attribution.trim() : ''
  if (attribution.length > SFX_CAPS.attribution || CONTROL.test(attribution)) return { ok: false, reason: 'Attribution text is too long or has control characters.' }
  if (NEEDS_ATTRIBUTION.has(lic) && !attribution) return { ok: false, reason: `Licence "${lic}" needs attribution text.` }
  return { ok: true, license: lic as SfxLicense, ...(attribution ? { attribution } : {}) }
}

/** Library filter values: usable = permissive/user-owned provenance, unknown = none recorded or not accepted. */
export type SfxFilter = 'any' | 'usable' | 'unknown'

export const sfxMatchesFilter = (p: SfxProvenance | undefined, f: SfxFilter | undefined): boolean => {
  if (!f || f === 'any') return true
  const ok = checkSfxLicense(p).ok
  return f === 'usable' ? ok : !ok
}

/** Online search gate: opt-in only (default off) and never while locked or in a decoy session. */
export interface OnlineGate { optIn: boolean; locked: boolean; decoy: boolean }
export function onlineSearchAllowed(g: OnlineGate): { allowed: boolean; reason?: string } {
  if (g.locked) return { allowed: false, reason: 'Online search is off while the profile is locked.' }
  if (g.decoy) return { allowed: false, reason: 'Online search is off in this session.' }
  if (!g.optIn) return { allowed: false, reason: 'Online search is off until you turn it on.' }
  return { allowed: true }
}

/**
 * Text to send to an online search for one marker. Protected projects send nothing derived from marker names or notes
 * (the caller must type the query by hand); other projects send the marker name only, never its note.
 */
export function onlineQueryFor(marker: Pick<Marker, 'name'>, projectProtected: boolean): string {
  if (projectProtected) return ''
  return marker.name.replace(new RegExp('[\\u0000-\\u001f\\u007f]', 'g'), ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}

/** One marker -> asset placement. `t` is seconds on the montage clock; the source file is never modified. */
export interface SfxLink {
  id: string
  markerId: string
  assetId: string
  /** Seconds on the montage clock (defaults to the marker start). */
  t: number
  /** Licence and attribution copied at placement time so credits survive a later Library edit. */
  license: SfxLicense
  attribution?: string
}

export interface SfxAssetInfo { id: string; provenance?: SfxProvenance; sealed?: boolean }
export interface SfxContext {
  markers: readonly Pick<Marker, 'id' | 't'>[]
  asset: SfxAssetInfo | undefined
  /** True when the protected area that holds a sealed asset is unlocked. */
  areaUnlocked: boolean
}

/** Validates stored links (invalid licences, unknown shapes and duplicates dropped). */
export function cleanSfxLinks(raw: unknown): SfxLink[] {
  if (!Array.isArray(raw)) return []
  const out: SfxLink[] = []
  const ids = new Set<string>()
  for (const r of raw.slice(0, SFX_CAPS.links)) {
    if (!r || typeof r !== 'object') continue
    const l = r as Record<string, unknown>
    if (typeof l.id !== 'string' || !ID_RE.test(l.id) || ids.has(l.id)) continue
    if (typeof l.markerId !== 'string' || !l.markerId || typeof l.assetId !== 'string' || !l.assetId) continue
    if (typeof l.t !== 'number' || !Number.isFinite(l.t) || l.t < 0) continue
    const v = checkSfxLicense({ license: String(l.license), attribution: typeof l.attribution === 'string' ? l.attribution : undefined })
    if (!v.ok) continue
    ids.add(l.id)
    out.push({ id: l.id, markerId: l.markerId, assetId: l.assetId, t: Math.round(l.t * 1000) / 1000, license: v.license, ...(v.attribution ? { attribution: v.attribution } : {}) })
  }
  return out
}

/** `links` is the new list; `undo` is the list from before this edit (restoring it undoes the edit). */
export interface SfxEdit { links: SfxLink[]; undo: SfxLink[] }

/** Places an asset at a marker (or `t`). Throws `SfxSpottingError` with a reason on refusal. */
export function placeSfx(links: readonly SfxLink[], ctx: SfxContext, markerId: string, t?: number): SfxEdit {
  const marker = ctx.markers.find((m) => m.id === markerId)
  if (!marker) throw new SfxSpottingError('That marker no longer exists.')
  const a = ctx.asset
  if (!a) throw new SfxSpottingError('That sound is not in the Library.')
  if (a.sealed && !ctx.areaUnlocked) throw new SfxSpottingError('That sound is in a locked protected area; unlock it first.')
  const v = checkSfxLicense(a.provenance)
  if (!v.ok) throw new SfxSpottingError(v.reason)
  if (links.length >= SFX_CAPS.links) throw new SfxSpottingError('Too many spotted sounds in this project.')
  const at = t ?? marker.t
  if (!Number.isFinite(at) || at < 0) throw new SfxSpottingError('Placement time must be zero or later.')
  const used = new Set(links.map((l) => l.id))
  let n = links.length + 1
  while (used.has(`sfx${n}`)) n++
  const link: SfxLink = { id: `sfx${n}`, markerId, assetId: a.id, t: Math.round(at * 1000) / 1000, license: v.license, ...(v.attribution ? { attribution: v.attribution } : {}) }
  return { links: [...links, link], undo: [...links] }
}

export function removeSfx(links: readonly SfxLink[], id: string): SfxEdit {
  if (!links.some((l) => l.id === id)) throw new SfxSpottingError('That placement no longer exists.')
  return { links: links.filter((l) => l.id !== id), undo: [...links] }
}

/** Drops links whose marker was deleted (the marker list is the authority). */
export const pruneSfxLinks = (links: readonly SfxLink[], markers: readonly Pick<Marker, 'id'>[]): SfxLink[] => {
  const ids = new Set(markers.map((m) => m.id))
  return links.filter((l) => ids.has(l.markerId))
}

/** Credit lines for placed sounds that carry attribution (de-duplicated). */
export function sfxCredits(links: readonly SfxLink[]): string[] {
  return [...new Set(links.filter((l) => l.attribution).map((l) => l.attribution as string))]
}

/** Credits rows for the attributions above (empty when none), ready to append to a credits generator. */
export function sfxCreditRows(links: readonly SfxLink[]): SfxCreditRow[] {
  const lines = sfxCredits(links)
  if (!lines.length) return []
  return [{ kind: 'spacer', lines: 1 }, { kind: 'title', text: 'Sound effects' }, ...lines.map((text): SfxCreditRow => ({ kind: 'name', text }))]
}

/**
 * The credits spec with the attribution rows added once (rows already present are not repeated). Returns the same spec when nothing to add.
 * Generic over the spec so this module does not import the credits module (that would close a dependency cycle through montage/model);
 * the rows it adds are plain members of the credits row union.
 */
export function withSfxCredits<S extends { rows: { kind: string; text?: string }[] }>(spec: S, links: readonly SfxLink[]): S {
  const have = new Set(spec.rows.filter((r) => r.kind === 'name').map((r) => r.text))
  const extra = sfxCreditRows(links).filter((r) => r.kind !== 'name' || !have.has(r.text))
  if (!extra.some((r) => r.kind === 'name')) return spec
  return { ...spec, rows: [...spec.rows, ...extra] }
}
