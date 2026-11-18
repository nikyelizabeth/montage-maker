/**
 * Cached mix / frozen stem status and invalidation rules (pure, Electron-free; no I/O).
 *
 * A Music Video project can play its music three ways: a live link (the audio service renders the music lanes as they play),
 * a cached mix (one rendered file of the whole music section) or frozen stems (one rendered file per track standing in for it).
 * A cache is only correct while the inputs it was rendered from are unchanged, so every render stores a `FreezeRecord`: a
 * fingerprint of exactly the audible inputs of its scope, split into named parts. `freezeStatus` re-fingerprints the current
 * section and reports `fresh`, or `stale` with the parts that changed (for the status text), or `orphaned` (the stem's track is
 * gone), or `invalid` (a record this build cannot trust). Only a `fresh` record may stand in for live playback or export.
 *
 * Safety rule: fields are EXCLUDED by an explicit list of known non-audible fields (names, notes, colours, locks, markers, loop,
 * punch, analysis references, game metadata, ...). Everything else, including keys this build does not know, is part of the
 * fingerprint. An unknown change therefore makes a cache stale (a needless re-render) and never lets an out-of-date cache play.
 *
 * Scopes:
 * - `mix`: the whole music section as heard on the master (every track, routing, master bus, automation, MIDI, sources).
 * - `stem` of track T: T rendered pre-fader and post-insert, so T's fader, pan, mute, solo, sends and output routing do NOT
 *   invalidate it (the mixer still applies them live). Tracks that feed T (children of a group bus, sends into an aux, the
 *   instrument behind an instrument-output aux) are part of T's stem with all their audible fields.
 *
 * Not covered here (the caller supplies it): the content of video-project or Library media a clip uses. Pass `mediaIdentity`
 * (e.g. a content hash or a relink-stable id); without it only the media reference itself is fingerprinted.
 * The fingerprint is not cryptographic (two cyrb53 halves, about 106 bits) and holds no project text, so it is safe in
 * cache indexes and logs.
 */
import { hashString } from '../montage/ids'
import { sectionIrSources } from './convIr'
import type { MediaRef, MusicClip, MusicSection, MusicTrack } from './model'

export const FREEZE_RECORD_VERSION = 1

/** Named parts of a fingerprint, in display order. */
export const FREEZE_PARTS = ['timebase', 'sources', 'clips', 'midi', 'effects', 'mixer', 'master', 'automation', 'other'] as const
export type FreezePart = (typeof FREEZE_PARTS)[number]

/** Status text per changed part (neutral wording; shown as "Out of date: <reason>, <reason>"). */
export const FREEZE_PART_REASONS: Readonly<Record<FreezePart, string>> = {
  timebase: 'tempo, time signature or sample rate changed',
  sources: 'an audio file changed or was relinked',
  clips: 'clips or takes changed',
  midi: 'notes or the instrument changed',
  effects: 'effects changed',
  mixer: 'levels or routing changed',
  master: 'the master bus changed',
  automation: 'automation changed',
  other: 'other project settings changed'
}

export type FreezeScope = { kind: 'mix' } | { kind: 'stem'; trackId: string }

export interface FreezeRecord {
  v: typeof FREEZE_RECORD_VERSION
  kind: 'mix' | 'stem'
  /** Stem only: the track the stem stands in for. */
  trackId?: string
  /** Hz of the render (the section rate at render time). */
  sampleRate: number
  /** Hash over all parts; equal fingerprints = nothing audible changed. */
  fingerprint: string
  parts: Record<FreezePart, string>
  /** ISO 8601 time of the render (display only; never part of the comparison). */
  renderedAt: string
}

export type FreezeStatus =
  | { state: 'fresh' }
  | { state: 'stale'; changed: FreezePart[]; reasons: string[] }
  | { state: 'orphaned'; reason: string }
  | { state: 'invalid'; reason: string }

export interface FreezeOptions {
  /** Content identity of a video-project or Library media reference (undefined = unknown; the reference alone is used). */
  mediaIdentity?: (ref: MediaRef) => string | undefined
}

// ---- known non-audible fields ---------------------------------------------------------------------------------------

/** Section keys that never change what the music sounds like. `sync` is applied when the mix meets the video, not inside it. */
const SECTION_NON_AUDIBLE = new Set(['version', 'markers', 'loop', 'punch', 'keySig', 'analysis', 'midiVisual', 'drumPatterns', 'drumSeed', 'sync'])
/** Section keys that have their own part. Every other key goes to `other`. */
const SECTION_PARTED = new Set(['sampleRate', 'tempoMap', 'timeSigMap', 'tracks', 'master', 'automation', 'midi', 'sources', 'takes', 'takeLanes', 'comps'])
const TRACK_NON_AUDIBLE = new Set(['name', 'note', 'color', 'icon', 'locked', 'recordSafe', 'recordOnSignal'])
/**
 * Track fields applied after a stem (pre-fader stems): they invalidate a mix, never a stem. `frozen` is the stand-in link the
 * freeze command itself writes (with the mute) right after the stem render, so it must not make that stem stale.
 */
const TRACK_POST_STEM = new Set(['gainDb', 'pan', 'mute', 'solo', 'soloSafe', 'sends', 'output', 'surroundPan', 'parent', 'frozen'])
const CLIP_NON_AUDIBLE = new Set(['game'])
const SOURCE_NON_AUDIBLE = new Set(['name', 'game'])

// ---- canonical form -------------------------------------------------------------------------------------------------

const MAX_DEPTH = 64

/** Key-sorted JSON; `undefined` members are dropped (as JSON does), non-finite numbers become a tag. */
function canon(v: unknown, depth = 0): string {
  if (depth > MAX_DEPTH) throw new Error('freeze: data nested too deeply')
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'number') return Number.isFinite(v) ? JSON.stringify(v) : `"#${String(v)}"`
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : canon(x, depth + 1))).join(',')}]`
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canon(o[k], depth + 1)}`).join(',')}}`
  }
  return 'null'
}

const omit = (o: Record<string, unknown>, drop: ReadonlySet<string>): Record<string, unknown> => {
  const r: Record<string, unknown> = {}
  for (const k of Object.keys(o)) if (!drop.has(k)) r[k] = o[k]
  return r
}

const hash = (text: string): string => `${hashString(text, 0x46525a31)}.${hashString(text, 0x2b7e1516)}`

// ---- scope ----------------------------------------------------------------------------------------------------------

/** Tracks whose signal reaches `trackId` (recursively): group children, sends into it, output routing, instrument outputs. */
function feeders(section: MusicSection, trackId: string): Set<string> {
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  const found = new Set<string>()
  const queue = [trackId]
  while (queue.length > 0) {
    const target = queue.pop()!
    const tgt = byId.get(target)
    const io = tgt?.instrumentOutput
    if (io && typeof io.track === 'string' && byId.has(io.track) && !found.has(io.track) && io.track !== trackId) {
      found.add(io.track)
      queue.push(io.track)
    }
    for (const t of section.tracks) {
      if (t.id === trackId || found.has(t.id)) continue
      const feeds = t.parent === target || t.output?.to === target || (t.sends ?? []).some((s) => s.to === target)
      if (feeds) {
        found.add(t.id)
        queue.push(t.id)
      }
    }
  }
  return found
}

interface ScopeTracks {
  /** Tracks included with every audible field. */
  full: MusicTrack[]
  /** The stem track itself (post-stem fields left out), or null for a mix. */
  stem: MusicTrack | null
}

function scopeTracks(section: MusicSection, scope: FreezeScope): ScopeTracks | null {
  if (scope.kind === 'mix') return { full: section.tracks, stem: null }
  const stem = section.tracks.find((t) => t.id === scope.trackId)
  if (!stem) return null
  const feed = feeders(section, scope.trackId)
  return { full: section.tracks.filter((t) => feed.has(t.id)), stem }
}

// ---- parts ----------------------------------------------------------------------------------------------------------

function fingerprintParts(section: MusicSection, scope: FreezeScope, opts: FreezeOptions): Record<FreezePart, string> | null {
  const st = scopeTracks(section, scope)
  if (!st) return null
  const inScope = [...st.full, ...(st.stem ? [st.stem] : [])]
  const ids = new Set(inScope.map((t) => t.id))
  const isMix = scope.kind === 'mix'

  const clipOf = (c: MusicClip): Record<string, unknown> => omit(c as Record<string, unknown>, CLIP_NON_AUDIBLE)
  const trackClips = inScope.map((t) => ({ id: t.id, clips: (t.clips ?? []).map(clipOf) }))
  const lanes = (section.takeLanes ?? []).filter((l) => isMix || ids.has(l.trackId))
  const comps = (section.comps ?? []).filter((c) => isMix || ids.has(c.trackId))
  const laneTakes = new Set(lanes.flatMap((l) => l.takeIds))
  const takes = (section.takes ?? []).filter((t) => isMix || laneTakes.has(t.id))

  // Sources: only those the scope plays. A known content hash replaces the path, so a relink to the same bytes stays fresh.
  const usedSources = new Set<string>()
  const external: string[] = []
  for (const t of inScope) {
    for (const c of t.clips ?? []) {
      if (c.media?.kind === 'music') usedSources.add(c.media.id)
      else if (c.media) external.push(canon({ ref: c.media, id: opts.mediaIdentity?.(c.media) ?? null }))
    }
  }
  for (const t of takes) usedSources.add(t.sourceId)
  // Sources named by an insert (a convolution's own IR file) are played too: a relink or replace under the same id must
  // make the render stale (REVIEW-1.6.15 L10). The master chain counts for a mix only.
  for (const id of sectionIrSources({ tracks: inScope, master: isMix ? section.master : { ...section.master, inserts: [] } })) usedSources.add(id)
  const sources = (section.sources ?? [])
    .filter((s) => usedSources.has(s.id))
    .map((s) => {
      const o = omit(s as unknown as Record<string, unknown>, SOURCE_NON_AUDIBLE)
      if (typeof s.contentHash === 'string' && s.contentHash.length > 0) delete o.ref
      return o
    })
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
  const missingSources = [...usedSources].filter((id) => !(section.sources ?? []).some((s) => s.id === id)).sort()

  const midi = section.midi as (Record<string, unknown> & { clips?: Array<{ trackId?: unknown }> }) | undefined
  const midiClips = (midi?.clips ?? []).filter((c) => isMix || (typeof c.trackId === 'string' && ids.has(c.trackId)))
  const midiRest = midi ? omit(midi, new Set(['clips'])) : null

  const mixerOf = (t: MusicTrack, stem: boolean): Record<string, unknown> => {
    const drop = new Set([...TRACK_NON_AUDIBLE, 'clips', 'inserts', 'instrument', ...(stem ? TRACK_POST_STEM : [])])
    return omit(t as Record<string, unknown>, drop)
  }
  const mixer = [...st.full.map((t) => mixerOf(t, false)), ...(st.stem ? [mixerOf(st.stem, true)] : [])]

  const automation = (section.automation ?? []).filter((a) => isMix || ids.has(a.target))
  const masterInserts = isMix ? (section.master.inserts ?? null) : null
  // Every audible section-level key (e.g. `spaces`, which a stem's convolution may use) counts for stems too: a stem may go
  // stale on a mix-only key, never stay fresh after a change it can hear (REVIEW-1.6.15 L11).
  const other = omit(section as Record<string, unknown>, new Set([...SECTION_NON_AUDIBLE, ...SECTION_PARTED]))

  const raw: Record<FreezePart, unknown> = {
    timebase: { sr: section.sampleRate, tempo: section.tempoMap, sig: section.timeSigMap },
    sources: { sources, missing: missingSources, external: external.sort() },
    clips: { tracks: trackClips, takes, lanes, comps },
    midi: { clips: midiClips, rest: midiRest, instruments: inScope.map((t) => ({ id: t.id, i: t.instrument ?? null })) },
    effects: { tracks: inScope.map((t) => ({ id: t.id, x: t.inserts ?? null })), master: masterInserts },
    mixer,
    master: isMix ? omit(section.master as Record<string, unknown>, new Set(['inserts'])) : null,
    automation,
    other
  }
  const parts = {} as Record<FreezePart, string>
  for (const p of FREEZE_PARTS) parts[p] = hash(canon(raw[p]))
  return parts
}

const combine = (parts: Record<FreezePart, string>): string => hash(FREEZE_PARTS.map((p) => `${p}=${parts[p]}`).join(';'))

// ---- public API -----------------------------------------------------------------------------------------------------

/** The record to store next to a finished render of `scope`. Fails when the stem's track does not exist. */
export function makeFreezeRecord(
  section: MusicSection,
  scope: FreezeScope,
  renderedAt: Date,
  opts: FreezeOptions = {}
): { ok: true; record: FreezeRecord } | { ok: false; reason: string } {
  const parts = fingerprintParts(section, scope, opts)
  if (!parts) return { ok: false, reason: 'The track to freeze no longer exists.' }
  return {
    ok: true,
    record: {
      v: FREEZE_RECORD_VERSION,
      kind: scope.kind,
      ...(scope.kind === 'stem' ? { trackId: scope.trackId } : {}),
      sampleRate: section.sampleRate,
      fingerprint: combine(parts),
      parts,
      renderedAt: renderedAt.toISOString()
    }
  }
}

const isPartHash = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64 && /^[0-9a-z.]+$/.test(v)

/** Validate a stored record (from a project or a cache index). Never throws; unknown versions are refused, not guessed. */
export function parseFreezeRecord(v: unknown): { ok: true; record: FreezeRecord } | { ok: false; reason: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, reason: 'not an object' }
  const o = v as Record<string, unknown>
  if (o.v !== FREEZE_RECORD_VERSION) return { ok: false, reason: 'unknown record version' }
  if (o.kind !== 'mix' && o.kind !== 'stem') return { ok: false, reason: 'unknown kind' }
  if (o.kind === 'stem' && (typeof o.trackId !== 'string' || o.trackId.length === 0 || o.trackId.length > 200)) return { ok: false, reason: 'stem without a track' }
  if (o.kind === 'mix' && o.trackId !== undefined) return { ok: false, reason: 'mix with a track' }
  if (typeof o.sampleRate !== 'number' || !Number.isInteger(o.sampleRate) || o.sampleRate < 8000 || o.sampleRate > 384000) return { ok: false, reason: 'sample rate out of range' }
  if (!isPartHash(o.fingerprint)) return { ok: false, reason: 'bad fingerprint' }
  const p = o.parts
  if (typeof p !== 'object' || p === null || Array.isArray(p)) return { ok: false, reason: 'missing parts' }
  const parts = {} as Record<FreezePart, string>
  for (const k of FREEZE_PARTS) {
    const h = (p as Record<string, unknown>)[k]
    if (!isPartHash(h)) return { ok: false, reason: `bad part ${k}` }
    parts[k] = h
  }
  if (combine(parts) !== o.fingerprint) return { ok: false, reason: 'parts do not match the fingerprint' }
  if (typeof o.renderedAt !== 'string' || Number.isNaN(Date.parse(o.renderedAt))) return { ok: false, reason: 'bad render time' }
  return {
    ok: true,
    record: { v: FREEZE_RECORD_VERSION, kind: o.kind, ...(o.kind === 'stem' ? { trackId: o.trackId as string } : {}), sampleRate: o.sampleRate, fingerprint: o.fingerprint, parts, renderedAt: o.renderedAt }
  }
}

/** Compare a stored record with the current section. Accepts raw (unvalidated) data. */
export function freezeStatus(stored: unknown, section: MusicSection, opts: FreezeOptions = {}): FreezeStatus {
  const parsed = parseFreezeRecord(stored)
  if (!parsed.ok) return { state: 'invalid', reason: parsed.reason }
  const rec = parsed.record
  const scope: FreezeScope = rec.kind === 'stem' ? { kind: 'stem', trackId: rec.trackId! } : { kind: 'mix' }
  let now: Record<FreezePart, string> | null
  try {
    now = fingerprintParts(section, scope, opts)
  } catch (e) {
    return { state: 'invalid', reason: (e as Error).message }
  }
  if (!now) return { state: 'orphaned', reason: 'The frozen track no longer exists.' }
  if (combine(now) === rec.fingerprint && rec.sampleRate === section.sampleRate) return { state: 'fresh' }
  const changed = FREEZE_PARTS.filter((p) => now![p] !== rec.parts[p])
  if (changed.length === 0) changed.push('timebase') // only the stored rate differs
  return { state: 'stale', changed, reasons: changed.map((p) => FREEZE_PART_REASONS[p]) }
}

/** Only a fresh cache may stand in for live playback or export; anything else plays live (or re-renders). */
export const canUseCache = (s: FreezeStatus): boolean => s.state === 'fresh'

export type MusicLinkMode = 'live' | 'cachedMix' | 'frozenStem'

export interface MusicLinkStatus {
  mode: MusicLinkMode
  /** Short status text for the Combined card / export report. */
  label: string
  mix: FreezeStatus | null
  stems: Array<{ trackId: string; status: FreezeStatus }>
}

/**
 * How the music of a combined project plays right now: a fresh cached mix wins; otherwise fresh stems stand in for their
 * tracks inside the live mix; otherwise the live link. Stale, orphaned and invalid records are reported, never used.
 */
export function musicLinkStatus(section: MusicSection, records: readonly unknown[], opts: FreezeOptions = {}): MusicLinkStatus {
  let mix: FreezeStatus | null = null
  const stems: Array<{ trackId: string; status: FreezeStatus }> = []
  for (const r of records) {
    const status = freezeStatus(r, section, opts)
    const kind = typeof r === 'object' && r !== null ? (r as Record<string, unknown>).kind : undefined
    const trackId = typeof r === 'object' && r !== null ? (r as Record<string, unknown>).trackId : undefined
    if (kind === 'stem' && typeof trackId === 'string') stems.push({ trackId, status })
    else if (kind === 'mix' && (mix === null || canUseCache(status))) mix = status
  }
  const out = (s: FreezeStatus): string => (s.state === 'stale' ? `out of date: ${s.reasons.join(', ')}` : s.state === 'orphaned' ? 'track removed' : 'unreadable')
  if (mix && canUseCache(mix)) return { mode: 'cachedMix', label: 'Cached mix', mix, stems }
  const freshStems = stems.filter((s) => canUseCache(s.status)).length
  const staleStems = stems.length - freshStems
  if (freshStems > 0) {
    const extra = staleStems > 0 ? ` (${staleStems} out of date, playing live)` : ''
    return { mode: 'frozenStem', label: `Frozen stems: ${freshStems}${extra}`, mix, stems }
  }
  const why = mix ? ` (cached mix ${out(mix)})` : staleStems > 0 ? ` (${staleStems} frozen stem${staleStems === 1 ? '' : 's'} out of date)` : ''
  return { mode: 'live', label: `Live link${why}`, mix, stems }
}
