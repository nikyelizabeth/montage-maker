/**
 * Documents chord/section helpers (DOC-chord / MU-1 thin bridge).
 * Pure: no I/O, no Electron, no audio-service calls. Tokens in the encrypted document body map
 * sections/chords onto existing MusicSection.markers and scales diatonic pads / scale lock —
 * never a second harmonic engine and never a wait on the real-time audio thread.
 */
import {
  addLink,
  wouldCreateCycle,
  type AssetLink,
  type DocumentRecord,
  type DocumentSet,
  type LinkMode
} from './model'
import type { ProjectDocumentsBlock } from './projectDocuments'
import { formatTimecode, parseTimecode, type TimecodeStatus } from './timing'
import {
  diatonicChordPads,
  parseDegrees,
  parseKeySigText,
  type ChordPad,
  type MusicalKey,
  type ScaleName
} from '../music/scales'
import { type MusicCommand, type MusicMarker, type MusicSection } from '../music/model'
import { secondsToSamples } from '../music/timebase'

/** AssetLink id prefix for document → music-arrangement edges derived from sec:/chord: tokens. */
export const CHORD_LINK_PREFIX = 'chordlink:'

/** Music marker ids owned by a Documents section sync (safe to replace on re-sync). Music ids allow [A-Za-z0-9._-]. */
export const DOC_SECTION_MARKER_PREFIX = 'docsec_'

/** Music marker ids owned by a Documents chord sync. */
export const DOC_CHORD_MARKER_PREFIX = 'docchord_'

export interface SectionLink {
  index: number
  length: number
  ms: number
  mode: LinkMode
  pinnedVersion?: number
  /** Section name (Verse, Chorus, …). */
  name: string
}

export interface ChordLink {
  index: number
  length: number
  ms: number
  mode: LinkMode
  pinnedVersion?: number
  /** Degree (IV / 4) or pad-style name (Gm); resolved via existing scales helpers. */
  label: string
}

/** `[[sec:01:30.000|Verse]]`, optional `@live|@pinned=N|@frozen`. */
const SEC_LINK =
  /\[\[sec:([0-9:.]+)(?:@(live|pinned|frozen)(?:=(\d{1,6}))?)?(?:\|([^\]\n]{0,120}))?\]\]/g

/** `[[chord:01:30.000|IV]]` or `[[chord:01:30.000|Gm]]`. */
const CHORD_LINK =
  /\[\[chord:([0-9:.]+)(?:@(live|pinned|frozen)(?:=(\d{1,6}))?)?(?:\|([^\]\n]{0,120}))?\]\]/g

export function extractSectionLinks(text: string): SectionLink[] {
  const out: SectionLink[] = []
  for (const m of text.matchAll(SEC_LINK)) {
    const ms = parseTimecode(m[1])
    if (ms === null) continue
    const mode = (m[2] as LinkMode | undefined) ?? 'live'
    const pinnedVersion = m[3] !== undefined ? Number(m[3]) : undefined
    const name = (m[4] ?? '').trim() || 'Section'
    out.push({
      index: m.index ?? 0,
      length: m[0].length,
      ms,
      mode,
      ...(pinnedVersion !== undefined ? { pinnedVersion } : {}),
      name
    })
  }
  return out
}

export function buildSectionLink(ms: number, name = 'Section', mode: LinkMode = 'live', pinnedVersion?: number): string {
  const tc = formatTimecode(ms)
  const modePart =
    mode === 'live' ? '' : mode === 'pinned' && pinnedVersion !== undefined ? `@pinned=${pinnedVersion}` : `@${mode}`
  const clean = name.replace(/[\]\n|]/g, ' ').trim() || 'Section'
  return `[[sec:${tc}${modePart}|${clean}]]`
}

export function extractChordLinks(text: string): ChordLink[] {
  const out: ChordLink[] = []
  for (const m of text.matchAll(CHORD_LINK)) {
    const ms = parseTimecode(m[1])
    if (ms === null) continue
    const mode = (m[2] as LinkMode | undefined) ?? 'live'
    const pinnedVersion = m[3] !== undefined ? Number(m[3]) : undefined
    const label = (m[4] ?? '').trim()
    if (!label) continue
    out.push({
      index: m.index ?? 0,
      length: m[0].length,
      ms,
      mode,
      ...(pinnedVersion !== undefined ? { pinnedVersion } : {}),
      label
    })
  }
  return out
}

export function buildChordLink(ms: number, label: string, mode: LinkMode = 'live', pinnedVersion?: number): string {
  const tc = formatTimecode(ms)
  const modePart =
    mode === 'live' ? '' : mode === 'pinned' && pinnedVersion !== undefined ? `@pinned=${pinnedVersion}` : `@${mode}`
  const clean = label.replace(/[\]\n|]/g, ' ').trim()
  return `[[chord:${tc}${modePart}${clean ? `|${clean}` : ''}]]`
}

export interface ArrangementLinkTarget {
  durationMs?: number
  versions?: number[]
  blocked?: boolean
}

/** Same ordering as SA4 / timecodeLinkStatus. */
export function sectionLinkStatus(link: SectionLink, target: ArrangementLinkTarget): TimecodeStatus {
  if (link.mode === 'pinned' && link.pinnedVersion === undefined) return 'invalid'
  if (link.mode !== 'pinned' && link.pinnedVersion !== undefined) return 'invalid'
  if (target.blocked) return 'blocked'
  if (link.mode === 'pinned' && target.versions && !target.versions.includes(link.pinnedVersion as number)) {
    return 'missing-version'
  }
  if (target.durationMs !== undefined && link.ms > target.durationMs) return 'out-of-range'
  return 'ok'
}

export function chordLinkStatus(link: ChordLink, target: ArrangementLinkTarget): TimecodeStatus {
  return sectionLinkStatus(link as unknown as SectionLink, target)
}

/** Convert document ms to arrangement samples using the song sample rate (edit path only). */
export function sectionSample(ms: number, sampleRate: number): number {
  return secondsToSamples(ms / 1000, sampleRate)
}

function slug(s: string): string {
  return s.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'x'
}

export function sectionMarkerId(fromDocId: string, ms: number, name: string): string {
  return `${DOC_SECTION_MARKER_PREFIX}${slug(fromDocId)}_${ms}_${slug(name)}`
}

export function chordMarkerId(fromDocId: string, ms: number, label: string): string {
  return `${DOC_CHORD_MARKER_PREFIX}${slug(fromDocId)}_${ms}_${slug(label)}`
}

/**
 * Resolve a chord token via existing pads/scale helpers only.
 * Degrees (I–VII / 1–7) use diatonicChordPads; otherwise match a pad name case-insensitively.
 */
export function resolveChordLabel(
  label: string,
  key: MusicalKey
): { pad: ChordPad; degree?: number } | { refused: string } {
  const root = key.root
  const scale = key.scale as ScaleName
  let pads: ChordPad[]
  try {
    pads = diatonicChordPads(root, scale)
  } catch {
    return { refused: 'unsupported-scale' }
  }
  const raw = label.trim()
  if (!raw) return { refused: 'empty' }
  try {
    const degrees = parseDegrees(raw)
    if (degrees.length === 1) {
      const degree = degrees[0]
      return { pad: pads[degree - 1], degree }
    }
  } catch {
    /* not a degree token — try pad name */
  }
  const want = raw.toLowerCase()
  const byName = pads.find((p) => p.name.toLowerCase() === want)
  if (byName) return { pad: byName, degree: byName.degree }
  return { refused: `unknown-chord:${raw}` }
}

/** Prefer project keySig text; fall back to C major for pad resolution (never invent brand libraries). */
export function arrangementKey(section: Pick<MusicSection, 'keySig'> | null | undefined): MusicalKey {
  return parseKeySigText(section?.keySig) ?? { root: 0, scale: 'major' }
}

/** Resolve music-arrangement document: explicit id/name, else first same-profile arrangement kind. */
export function resolveArrangementDocument(
  set: DocumentSet,
  from: DocumentRecord,
  target?: string
): DocumentRecord | undefined {
  const sameProfile = (d: DocumentRecord): boolean =>
    d.profileId === from.profileId || !!(d.shared && d.kind === 'preset-template')
  if (target && target.trim()) {
    const t = target.trim()
    const byId = set.documents.find((d) => d.id === t && d.kind === 'music-arrangement')
    if (byId && sameProfile(byId)) return byId
    const want = t.toLowerCase()
    return set.documents.find(
      (d) => d.kind === 'music-arrangement' && sameProfile(d) && d.name.trim().toLowerCase() === want
    )
  }
  return set.documents.find((d) => d.kind === 'music-arrangement' && sameProfile(d) && d.id !== from.id)
}

export function chordArrangementLinkId(fromId: string, arrangementId: string): string {
  return `${CHORD_LINK_PREFIX}${fromId}>${arrangementId}`
}

/**
 * Ensure one SA4 AssetLink from the text document to the music-arrangement document when
 * the body has any sec:/chord: tokens. Non-chord links are preserved. Cycles refused.
 */
export function syncChordArrangementLinks(
  block: ProjectDocumentsBlock,
  fromId: string,
  arrangementTarget?: string
): { block: ProjectDocumentsBlock; refused: string[]; arrangementId?: string } {
  const doc = block.set.documents.find((d) => d.id === fromId)
  const body = block.bodies[fromId]
  if (!doc || !body || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
    return { block, refused: ['missing-document'] }
  }
  const sections = extractSectionLinks(body.text)
  const chords = extractChordLinks(body.text)
  const keep = doc.links.filter((l) => !l.id.startsWith(CHORD_LINK_PREFIX))
  let set: DocumentSet = {
    ...block.set,
    documents: block.set.documents.map((d) => (d.id === fromId ? { ...d, links: keep } : d))
  }
  if (!sections.length && !chords.length) {
    return { block: { ...block, set }, refused: [] }
  }
  const arrangement = resolveArrangementDocument(set, doc, arrangementTarget)
  if (!arrangement) {
    return { block: { ...block, set }, refused: ['missing-arrangement'] }
  }
  if (wouldCreateCycle(set, fromId, arrangement.id, 'live')) {
    return { block: { ...block, set }, refused: [`cycle:${fromId}->${arrangement.id}`] }
  }
  const link: AssetLink = {
    id: chordArrangementLinkId(fromId, arrangement.id),
    from: fromId,
    to: arrangement.id,
    mode: 'live'
  }
  const r = addLink(set, link)
  if ('refused' in r) {
    return { block: { ...block, set }, refused: [`${r.refused}:${fromId}->${arrangement.id}`] }
  }
  return { block: { ...block, set: r.set }, refused: [], arrangementId: arrangement.id }
}

/**
 * Build one MusicCommand batch that mirrors document section/chord tokens onto arrangement markers.
 * Only replaces markers with DOC_SECTION_MARKER_PREFIX / DOC_CHORD_MARKER_PREFIX for this document.
 * Edit-path only — callers apply via musicEdits / project undo, never from the RT audio thread.
 */
export function planMarkerSyncCommand(
  section: MusicSection,
  text: string,
  fromDocId: string
): MusicCommand | { refused: string } {
  const sampleRate = section.sampleRate
  const sections = extractSectionLinks(text)
  const chords = extractChordLinks(text)
  const key = arrangementKey(section)
  const desired = new Map<string, { sample: number; name: string }>()

  for (const s of sections) {
    if (sectionLinkStatus(s, {}) !== 'ok') continue
    const id = sectionMarkerId(fromDocId, s.ms, s.name)
    desired.set(id, { sample: sectionSample(s.ms, sampleRate), name: s.name })
  }
  for (const c of chords) {
    if (chordLinkStatus(c, {}) !== 'ok') continue
    const resolved = resolveChordLabel(c.label, key)
    if ('refused' in resolved) continue
    const id = chordMarkerId(fromDocId, c.ms, c.label)
    desired.set(id, { sample: sectionSample(c.ms, sampleRate), name: `chord:${resolved.pad.name}` })
  }

  const docSlug = slug(fromDocId)
  const isOwned = (m: MusicMarker): boolean =>
    m.id.startsWith(`${DOC_SECTION_MARKER_PREFIX}${docSlug}_`) ||
    m.id.startsWith(`${DOC_CHORD_MARKER_PREFIX}${docSlug}_`)

  const commands: MusicCommand[] = []
  for (const m of section.markers) {
    if (isOwned(m) && !desired.has(m.id)) {
      commands.push({ op: 'removeMarker', id: m.id })
    }
  }
  const byId = new Map(section.markers.map((m) => [m.id, m]))
  for (const [id, want] of desired) {
    const existing = byId.get(id)
    if (!existing) {
      commands.push({ op: 'addMarker', id, sample: want.sample, name: want.name, kind: 'marker' })
    } else if (existing.name !== want.name) {
      commands.push({ op: 'renameMarker', id, name: want.name })
    } else if (existing.sample !== want.sample) {
      // No moveMarker command — remove + add (thin; record gap in report).
      commands.push({ op: 'removeMarker', id })
      commands.push({ op: 'addMarker', id, sample: want.sample, name: want.name, kind: 'marker' })
    }
  }
  if (!commands.length) return { refused: 'no-changes' }
  return { op: 'batch', label: 'Sync document sections to markers', commands }
}

/** Insert a section token at caret (pure string patch). */
export function insertSectionLinkInText(text: string, atOffset: number, ms: number, name: string): string {
  const token = buildSectionLink(ms, name)
  const at = Math.max(0, Math.min(text.length, Math.floor(atOffset)))
  return `${text.slice(0, at)}${token}${text.slice(at)}`
}

/** Insert a chord token at caret (pure string patch). */
export function insertChordLinkInText(text: string, atOffset: number, ms: number, label: string): string {
  const token = buildChordLink(ms, label)
  const at = Math.max(0, Math.min(text.length, Math.floor(atOffset)))
  return `${text.slice(0, at)}${token}${text.slice(at)}`
}
