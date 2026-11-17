/**
 * Track import / export between projects (Labs, 1.6.13 work-ahead).
 *
 * Control plane only — pure TypeScript, no I/O, never on the audio thread.
 * Builds a versioned bundle from selected tracks (clips, music sources, inserts,
 * plugin slots, sends/routing, MIDI clips, automation) and plans one undoable
 * `batch` ("Import tracks") that remaps ids into the destination section.
 *
 * Media file bytes are NOT copied here: the planner emits a MediaCopyPlan for
 * main (`src/main/trackTransfer.ts`) to execute before apply. Protected media
 * must stay encrypted (ciphertext copy only; no plaintext temps).
 *
 * Labs flag: `labs.trackTransfer`. IPC channels and Arrangement mount are wired
 * from the track-import-export-wire task.
 */
import { chainProblem, type MusicInsert } from '../audioInserts'
import { readChain } from '../plugins/pluginState'
import { withoutKey } from './keyRouting'
import type { AutomationCurve, AutomationParamRef } from './automation'
import { isMusicId } from './check'
import type { MidiClip, MidiControl, MidiNote } from './midi'
import {
  EDITABLE_TRACK_TYPES,
  INSTRUMENT_HOST_TRACK_TYPES,
  MASTER_OUTPUT,
  MIX_PARENT_TYPES,
  MIX_TRACK_TYPES,
  MUSIC_CAPS,
  OUTPUT_TRACK_TYPES,
  SEND_TRACK_TYPES,
  applyMusicCommand,
  emptyMusicSection,
  readMusic,
  type MusicClip,
  type MusicCommand,
  type MusicInstrument,
  type MusicOutput,
  type MusicSection,
  type MusicSend,
  type MusicSource,
  type MusicTrack,
  type NewClip
} from './model'

/** Labs gate id (must match a future LABS_FLAGS row; default off). */
export const TRACK_TRANSFER_LABS_ID = 'labs.trackTransfer' as const

export const TRACK_TRANSFER_BUNDLE_VERSION = 1 as const

export const IMPORT_TRACKS_LABEL = 'Import tracks'
export const EXPORT_TRACKS_LABEL = 'Export tracks'

/** Cap so a hostile selection cannot allocate without bound. */
export const MAX_TRANSFER_TRACKS = MUSIC_CAPS.tracks

/** Cap on media-copy plan length (IPC / main). */
export const MAX_MEDIA_COPY_PLAN = 512

/**
 * Destination source ids used in copy dest names must be path-safe (no `..`,
 * separators, or dots) so `${destSourceId}-${basename}` cannot escape destDir.
 */
export const DEST_SOURCE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/

export function isValidDestSourceId(id: unknown): id is string {
  return typeof id === 'string' && DEST_SOURCE_ID_RE.test(id)
}

/**
 * Basename-only filename for a copied media file. Strips path segments and
 * characters that could confuse join/resolve; keeps a short extension.
 */
export function sanitizeTransferBaseName(name: string): string {
  const base = String(name ?? '')
    .replace(/^.*[/\\]/, '')
    .replace(/[^\w.-]+/g, '_')
    .replace(/^\.+/, '_')
    .slice(0, 180)
  return base || 'media'
}

export interface TrackTransferMediaRef {
  kind: 'project' | 'library' | 'music'
  id: string
}

/**
 * One music-source file that main must place before apply.
 * `copyMode: 'ciphertext'` = copy sealed bytes as-is (never decrypt).
 * `copyMode: 'plain'` = ordinary file copy (source was never encrypted).
 * `copyMode: 'reference'` = keep the existing ref (library / shared path).
 */
export type MediaCopyMode = 'ciphertext' | 'plain' | 'reference'

export interface MediaCopyPlanItem {
  /** Source MusicSource id in the bundle (pre-remap). */
  sourceId: string
  /** Absolute path or `mmlib:` ref from the source project. */
  ref: string
  copyMode: MediaCopyMode
  /** Remapped destination source id (after remap). */
  destSourceId: string
  name: string
  duration: number
  channels: number
  sampleRate: number
  contentHash?: string
}

export interface TrackTransferBundle {
  version: typeof TRACK_TRANSFER_BUNDLE_VERSION
  /** Sample rate of the source music section (warning when dest differs). */
  sampleRate: number
  tracks: MusicTrack[]
  sources: MusicSource[]
  midiClips: MidiClip[]
  automation: AutomationCurve[]
  /** Opaque plugin slot arrays keyed by source track id (pre-remap). */
  pluginSlotsByTrack: Record<string, unknown[]>
  mediaUses: TrackTransferMediaRef[]
  mediaCopy: MediaCopyPlanItem[]
}

export type TrackTransferErr = { ok: false; reason: string }
export type TrackTransferOk<T> = { ok: true } & T
export type TrackTransferResult<T> = TrackTransferOk<T> | TrackTransferErr

export interface ExtractOk {
  bundle: TrackTransferBundle
  warnings: string[]
  /** Source track ids that were auto-included as routing dependencies. */
  autoIncluded: string[]
}

export interface ImportPlanOk {
  command: MusicCommand
  label: string
  warnings: string[]
  tracksAdded: number
  /** Remapped media copy plan (dest source ids) for main to run before apply. */
  mediaCopy: MediaCopyPlanItem[]
  /** Map old track id → new track id. */
  idMap: Record<string, string>
}

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

/** Collect parent folders/buses and send/output aux/bus targets so routing stays valid. */
export function collectTrackDependencies(section: MusicSection, selected: ReadonlySet<string>): string[] {
  const want = new Set(selected)
  let changed = true
  while (changed) {
    changed = false
    for (const id of [...want]) {
      const t = section.tracks.find((x) => x.id === id)
      if (!t) continue
      if (t.parent && !want.has(t.parent)) {
        want.add(t.parent)
        changed = true
      }
      for (const s of t.sends ?? []) {
        if (s.to && !want.has(s.to)) {
          want.add(s.to)
          changed = true
        }
      }
      if (t.output?.to && t.output.to !== MASTER_OUTPUT && !want.has(t.output.to)) {
        want.add(t.output.to)
        changed = true
      }
      if (t.instrumentOutput?.track && !want.has(t.instrumentOutput.track)) {
        want.add(t.instrumentOutput.track)
        changed = true
      }
      if (t.frozen?.audioTrackId && !want.has(t.frozen.audioTrackId)) {
        want.add(t.frozen.audioTrackId)
        changed = true
      }
    }
  }
  return [...want]
}

function musicSourceIdsUsed(tracks: readonly MusicTrack[]): Set<string> {
  const ids = new Set<string>()
  for (const t of tracks) {
    for (const c of t.clips ?? []) {
      if (c.media.kind === 'music') ids.add(c.media.id)
    }
  }
  return ids
}

function mediaUsesOf(tracks: readonly MusicTrack[]): TrackTransferMediaRef[] {
  const seen = new Set<string>()
  const out: TrackTransferMediaRef[] = []
  for (const t of tracks) {
    for (const c of t.clips ?? []) {
      const key = `${c.media.kind}:${c.media.id}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ kind: c.media.kind, id: c.media.id })
    }
  }
  return out
}

function pluginSlotsOf(track: MusicTrack): unknown[] | undefined {
  const raw = (track as Record<string, unknown>).pluginSlots
  return Array.isArray(raw) ? raw : undefined
}

/**
 * Build a transfer bundle from selected track ids. Auto-includes routing
 * dependencies (parents, send/output targets, frozen stand-ins).
 */
export function extractTrackBundle(
  section: MusicSection,
  trackIds: readonly string[]
): TrackTransferResult<ExtractOk> {
  if (!Array.isArray(trackIds) || trackIds.length === 0) {
    return { ok: false, reason: 'select at least one track' }
  }
  if (trackIds.length > MAX_TRANSFER_TRACKS) {
    return { ok: false, reason: `at most ${MAX_TRANSFER_TRACKS} tracks can be transferred` }
  }
  const selected = new Set<string>()
  for (const id of trackIds) {
    if (!isMusicId(id)) return { ok: false, reason: 'a track id is invalid' }
    if (!section.tracks.some((t) => t.id === id)) return { ok: false, reason: `track ${id} is not in the project` }
    selected.add(id)
  }

  const allIds = collectTrackDependencies(section, selected)
  if (allIds.length > MAX_TRANSFER_TRACKS) {
    return { ok: false, reason: `including routing dependencies exceeds ${MAX_TRANSFER_TRACKS} tracks` }
  }
  const autoIncluded = allIds.filter((id) => !selected.has(id))
  const warnings: string[] = []
  if (autoIncluded.length) {
    warnings.push(`Included ${autoIncluded.length} routing dependenc${autoIncluded.length === 1 ? 'y' : 'ies'} so sends and folders stay valid`)
  }

  const idSet = new Set(allIds)
  const tracks = section.tracks.filter((t) => idSet.has(t.id)).map((t) => cloneJson(t))
  const sourceIds = musicSourceIdsUsed(tracks)
  const sources = (section.sources ?? []).filter((s) => sourceIds.has(s.id)).map((s) => cloneJson(s))
  const missingSources = [...sourceIds].filter((id) => !sources.some((s) => s.id === id))
  for (const id of missingSources) warnings.push(`Music source ${id} is missing from the project; clips that use it will need relinking`)

  const midiClips = (section.midi?.clips ?? [])
    .filter((c) => idSet.has(c.trackId))
    .map((c) => cloneJson(c))

  const automation = (section.automation ?? [])
    .filter((c) => c.target !== 'master' && idSet.has(c.target))
    .map((c) => cloneJson(c))

  const pluginSlotsByTrack: Record<string, unknown[]> = {}
  for (const t of tracks) {
    const slots = pluginSlotsOf(t)
    if (slots && slots.length) {
      pluginSlotsByTrack[t.id] = cloneJson(slots)
      delete (t as Record<string, unknown>).pluginSlots
    }
  }

  for (const t of tracks) {
    if (t.type === 'instrument') {
      warnings.push(`Track “${t.name}” is type instrument; import maps it to a MIDI track with its instrument preset`)
    }
    if ((section.comps ?? []).some((c) => c.trackId === t.id) || (section.takeLanes ?? []).some((l) => l.trackId === t.id)) {
      warnings.push(`Take lanes / comps on “${t.name}” are not included in this transfer`)
    }
    if (midiClips.some((c) => c.trackId === t.id && (c as Record<string, unknown>).drumPatternId !== undefined)) {
      warnings.push(`Drum pattern links on “${t.name}” are not included; MIDI notes still transfer`)
    }
  }

  const mediaUses = mediaUsesOf(tracks)
  for (const u of mediaUses) {
    if (u.kind === 'project' || u.kind === 'library') {
      warnings.push(`${u.kind} media ${u.id} stays a reference (not copied as a file in this transfer)`)
    }
  }

  const mediaCopy: MediaCopyPlanItem[] = sources.map((s) => {
    const ref = s.ref
    const isLib = ref.startsWith('mmlib:')
    const looksSealed = /\.mmenc$/i.test(ref) || /[/\\]protected-audio[/\\]/i.test(ref)
    const copyMode: MediaCopyMode = isLib ? 'reference' : looksSealed ? 'ciphertext' : 'plain'
    if (isLib) warnings.push(`Library source “${s.name}” stays a reference (no file copy)`)
    return {
      sourceId: s.id,
      ref,
      copyMode,
      destSourceId: s.id,
      name: s.name,
      duration: s.duration,
      channels: s.channels,
      sampleRate: s.sampleRate,
      ...(s.contentHash ? { contentHash: s.contentHash } : {})
    }
  })

  return {
    ok: true,
    bundle: {
      version: TRACK_TRANSFER_BUNDLE_VERSION,
      sampleRate: section.sampleRate,
      tracks,
      sources,
      midiClips,
      automation,
      pluginSlotsByTrack,
      mediaUses,
      mediaCopy
    },
    warnings,
    autoIncluded
  }
}

/** Alias used by the export UX path. */
export function planTrackExport(
  section: MusicSection,
  trackIds: readonly string[]
): TrackTransferResult<ExtractOk> {
  return extractTrackBundle(section, trackIds)
}

/** Parse an unknown JSON value into a bundle, or refuse. */
export function parseTrackTransferBundle(raw: unknown): TrackTransferResult<{ bundle: TrackTransferBundle }> {
  if (!isObj(raw)) return { ok: false, reason: 'bundle is not an object' }
  if (raw.version !== TRACK_TRANSFER_BUNDLE_VERSION) {
    return { ok: false, reason: `unsupported track-transfer bundle version ${String(raw.version)}` }
  }
  if (!Number.isSafeInteger(raw.sampleRate) || (raw.sampleRate as number) < 8000) {
    return { ok: false, reason: 'bundle sample rate is invalid' }
  }
  if (!Array.isArray(raw.tracks) || raw.tracks.length === 0) return { ok: false, reason: 'bundle has no tracks' }
  if (raw.tracks.length > MAX_TRANSFER_TRACKS) return { ok: false, reason: 'bundle has too many tracks' }
  if (!Array.isArray(raw.sources) || !Array.isArray(raw.midiClips) || !Array.isArray(raw.automation) || !Array.isArray(raw.mediaUses) || !Array.isArray(raw.mediaCopy)) {
    return { ok: false, reason: 'bundle fields are missing or invalid' }
  }
  if (!isObj(raw.pluginSlotsByTrack)) return { ok: false, reason: 'pluginSlotsByTrack is missing' }
  return { ok: true, bundle: raw as unknown as TrackTransferBundle }
}

function remapParam(param: AutomationParamRef | undefined, slotMap: Map<string, string>): AutomationParamRef | undefined {
  if (!param) return undefined
  const slot = slotMap.get(param.slot) ?? param.slot
  return { ...param, slot }
}

function remapMidiClip(clip: MidiClip, trackMap: Map<string, string>, newId: () => string): MidiClip {
  const notes: MidiNote[] = clip.notes.map((n) => ({ ...n, id: newId() }))
  const events: MidiControl[] = clip.events.map((e) => ({ ...e, id: newId() }))
  const next: MidiClip = {
    ...clip,
    id: newId(),
    trackId: trackMap.get(clip.trackId) ?? clip.trackId,
    notes,
    events
  }
  // Pattern link is not transferred (source pattern stays in the other project).
  delete (next as Record<string, unknown>).drumPatternId
  return next
}

function remapInserts(inserts: MusicInsert[] | undefined, slotMap: Map<string, string>, newId: () => string): MusicInsert[] | undefined {
  if (!inserts?.length) return inserts
  return inserts.map((ins) => {
    const nid = newId()
    slotMap.set(ins.id, nid)
    return { ...withoutKey(ins), id: nid }
  })
}

function remapPluginSlots(slots: unknown[] | undefined, slotMap: Map<string, string>, newId: () => string): unknown[] | undefined {
  if (!slots?.length) return slots
  return slots.map((raw) => {
    if (!isObj(raw) || typeof raw.id !== 'string') return raw
    const nid = newId()
    slotMap.set(raw.id, nid)
    return { ...raw, id: nid }
  })
}

/**
 * Assign fresh ids to every entity in the bundle and rewrite internal references.
 * `newId` must return valid music ids that are unused in the destination.
 */
export function remapTrackBundle(
  bundle: TrackTransferBundle,
  newId: () => string
): TrackTransferResult<{ bundle: TrackTransferBundle; idMap: Record<string, string> }> {
  const parsed = parseTrackTransferBundle(bundle)
  if (!parsed.ok) return parsed

  const trackMap = new Map<string, string>()
  const sourceMap = new Map<string, string>()
  const clipMap = new Map<string, string>()
  const slotMap = new Map<string, string>()
  const curveMap = new Map<string, string>()
  const idMap: Record<string, string> = {}

  for (const t of bundle.tracks) {
    const nid = newId()
    trackMap.set(t.id, nid)
    idMap[t.id] = nid
  }
  for (const s of bundle.sources) {
    const nid = newId()
    sourceMap.set(s.id, nid)
  }

  const tracks: MusicTrack[] = bundle.tracks.map((t) => {
    const inserts = remapInserts(t.inserts, slotMap, newId)
    const sends = (t.sends ?? []).map((s) => ({
      ...s,
      id: newId(),
      to: trackMap.get(s.to) ?? s.to
    }))
    const clips = (t.clips ?? []).map((c) => {
      const nid = newId()
      clipMap.set(c.id, nid)
      const mediaId = c.media.kind === 'music' ? (sourceMap.get(c.media.id) ?? c.media.id) : c.media.id
      return {
        ...c,
        id: nid,
        media: { kind: c.media.kind, id: mediaId }
      } as MusicClip
    })
    const parent = t.parent ? (trackMap.get(t.parent) ?? null) : t.parent
    const output: MusicOutput | undefined = t.output
      ? {
          ...t.output,
          to: t.output.to === MASTER_OUTPUT ? MASTER_OUTPUT : (trackMap.get(t.output.to) ?? t.output.to)
        }
      : undefined
    const instrumentOutput = t.instrumentOutput
      ? { track: trackMap.get(t.instrumentOutput.track) ?? t.instrumentOutput.track, bus: t.instrumentOutput.bus }
      : undefined
    const frozen = t.frozen
      ? {
          audioTrackId: trackMap.get(t.frozen.audioTrackId) ?? t.frozen.audioTrackId,
          clipId: clipMap.get(t.frozen.clipId) ?? t.frozen.clipId
        }
      : undefined

    const next: MusicTrack = {
      ...t,
      id: trackMap.get(t.id)!,
      ...(parent !== undefined ? { parent } : {}),
      ...(inserts ? { inserts } : {}),
      ...(sends.length ? { sends } : { sends: undefined }),
      ...(clips.length || EDITABLE_TRACK_TYPES.includes(t.type) ? { clips } : {}),
      ...(output ? { output } : {}),
      ...(instrumentOutput ? { instrumentOutput } : {}),
      ...(frozen ? { frozen } : {})
    }
    if (!sends.length) delete next.sends
    return next
  })

  const pluginSlotsByTrack: Record<string, unknown[]> = {}
  for (const [oldTrackId, slots] of Object.entries(bundle.pluginSlotsByTrack)) {
    const newTrackId = trackMap.get(oldTrackId)
    if (!newTrackId) continue
    const remapped = remapPluginSlots(slots, slotMap, newId)
    if (remapped?.length) pluginSlotsByTrack[newTrackId] = remapped
  }

  const sources: MusicSource[] = bundle.sources.map((s) => ({
    ...s,
    id: sourceMap.get(s.id)!
  }))

  const midiClips = bundle.midiClips.map((c) => remapMidiClip(c, trackMap, newId))

  const automation: AutomationCurve[] = bundle.automation.map((c) => {
    const nid = newId()
    curveMap.set(c.id, nid)
    const target = trackMap.get(c.target) ?? c.target
    const param = remapParam(c.param, slotMap)
    return {
      ...c,
      id: nid,
      target,
      points: c.points.map((p) => ({ ...p, e: { ...p.e } })),
      ...(param ? { param } : {})
    }
  })

  const mediaCopy: MediaCopyPlanItem[] = bundle.mediaCopy.map((m) => ({
    ...m,
    destSourceId: sourceMap.get(m.sourceId) ?? m.destSourceId
  }))

  const mediaUses: TrackTransferMediaRef[] = bundle.mediaUses.map((u) =>
    u.kind === 'music' ? { kind: 'music', id: sourceMap.get(u.id) ?? u.id } : { ...u }
  )

  return {
    ok: true,
    idMap,
    bundle: {
      version: TRACK_TRANSFER_BUNDLE_VERSION,
      sampleRate: bundle.sampleRate,
      tracks,
      sources,
      midiClips,
      automation,
      pluginSlotsByTrack,
      mediaUses,
      mediaCopy
    }
  }
}

function addTrackCommand(track: MusicTrack): MusicCommand {
  if (track.type === 'drum') return { op: 'addDrumTrack', id: track.id, name: track.name }
  if (INSTRUMENT_HOST_TRACK_TYPES.includes(track.type)) {
    // instrument → midi host (setInstrument follows); midi stays midi
    return { op: 'addMidiTrack', id: track.id, name: track.name }
  }
  return { op: 'addTrack', id: track.id, name: track.name, type: MIX_TRACK_TYPES.includes(track.type) ? track.type : 'audio' }
}

function stripCommandsForTrack(track: MusicTrack, warnings: string[]): MusicCommand[] {
  const cmds: MusicCommand[] = []
  const host = INSTRUMENT_HOST_TRACK_TYPES.includes(track.type) || track.type === 'instrument'
  // MIDI/instrument/drum hosts only accept strip fields listed in model.ts INSTRUMENT_STRIP_FIELDS.
  if (host) {
    cmds.push({
      op: 'setTrack',
      id: track.id,
      gainDb: track.gainDb,
      pan: track.pan,
      mute: track.mute,
      solo: track.solo,
      ...(track.locked !== undefined ? { locked: track.locked } : {}),
      ...(track.color !== undefined ? { color: track.color } : {}),
      ...(track.icon !== undefined ? { icon: track.icon } : {})
    })
  } else {
    cmds.push({
      op: 'setTrack',
      id: track.id,
      gainDb: track.gainDb,
      pan: track.pan,
      mute: track.mute,
      solo: track.solo,
      ...(track.inputTrimDb !== undefined ? { inputTrimDb: track.inputTrimDb } : {}),
      ...(track.locked !== undefined ? { locked: track.locked } : {}),
      ...(track.note !== undefined ? { note: track.note } : {}),
      ...(track.color !== undefined ? { color: track.color } : {}),
      ...(track.icon !== undefined ? { icon: track.icon } : {}),
      ...(track.invert !== undefined ? { invert: track.invert } : {})
    })
  }

  if (track.instrument) {
    if (host) {
      cmds.push({ op: 'setInstrument', id: track.id, instrument: cloneJson(track.instrument) as MusicInstrument })
    } else {
      warnings.push(`Instrument on “${track.name}” was skipped (track type ${track.type})`)
    }
  }
  return cmds
}

/** Parent, output and send commands of an import, in that order (parents and aux returns exist before they are used). */
function routingImportCommands(order: readonly MusicTrack[], all: readonly MusicTrack[], commands: MusicCommand[], warnings: string[]): void {
  for (const t of order) {
    if (t.parent) {
      if (!MIX_PARENT_TYPES.includes(all.find((x) => x.id === t.parent)?.type ?? '')) {
        warnings.push(`Parent of “${t.name}” is not a folder/bus; placing at top level`)
      } else {
        commands.push({ op: 'setParent', id: t.id, parent: t.parent })
      }
    }
  }

  for (const t of order) {
    // MIDI/instrument/drum hosts have no setOutput; mix tracks do.
    if (t.output && OUTPUT_TRACK_TYPES.includes(t.type)) {
      commands.push({ op: 'setOutput', id: t.id, to: t.output.to, matrix: t.output.matrix })
    }
  }

  for (const t of order) {
    if (t.sends?.length && SEND_TRACK_TYPES.includes(t.type)) {
      for (const s of t.sends) {
        const destAux = all.find((x) => x.id === s.to)
        if (!destAux || destAux.type !== 'aux') {
          warnings.push(`Send on “${t.name}” dropped (target aux missing)`)
          continue
        }
        commands.push({ op: 'setSend', trackId: t.id, send: { id: s.id, to: s.to, level: s.level, post: s.post } })
      }
    }
  }
}

/** Built-in insert and plugin slot commands of an import; a damaged chain is skipped with a warning. */
function effectImportCommands(order: readonly MusicTrack[], pluginSlotsByTrack: TrackTransferBundle['pluginSlotsByTrack'], commands: MusicCommand[], warnings: string[]): void {
  for (const t of order) {
    if (t.inserts?.length) {
      const bad = chainProblem(t.inserts)
      if (bad) {
        warnings.push(`Inserts on “${t.name}” skipped (${bad})`)
      } else if (MIX_TRACK_TYPES.includes(t.type) || t.type === 'audio') {
        commands.push({ op: 'setInserts', target: t.id, inserts: cloneJson(t.inserts), label: 'Import inserts' })
      }
    }
    const slots = pluginSlotsByTrack[t.id]
    if (slots?.length) {
      const chain = readChain(slots)
      if (chain.status !== 'ok') {
        warnings.push(`Plugins on “${t.name}” skipped (${chain.reason})`)
      } else {
        commands.push({ op: 'setPluginSlots', target: t.id, slots: cloneJson(slots), label: 'Import plugins' })
      }
    }
  }
}

/** Clip commands of an import (clip, fades, envelope). Sources are attached via addClip.source when first referenced. */
function clipImportCommands(order: readonly MusicTrack[], sources: readonly MusicSource[], commands: MusicCommand[]): void {
  const sourceById = new Map(sources.map((s) => [s.id, s]))
  const addedSources = new Set<string>()

  for (const t of order) {
    if (!EDITABLE_TRACK_TYPES.includes(t.type)) continue
    for (const c of t.clips ?? []) {
      const newClip: NewClip = {
        id: c.id,
        media: { kind: c.media.kind, id: c.media.id },
        sourceStart: c.sourceStart,
        length: c.length,
        start: c.start,
        anchor: c.anchor,
        gainDb: c.gainDb,
        fadeIn: c.fadeIn,
        fadeOut: c.fadeOut
      }
      let source: MusicSource | undefined
      if (c.media.kind === 'music' && !addedSources.has(c.media.id)) {
        source = sourceById.get(c.media.id)
        if (source) addedSources.add(c.media.id)
      }
      commands.push(source ? { op: 'addClip', trackId: t.id, clip: newClip, source } : { op: 'addClip', trackId: t.id, clip: newClip })
      if (c.fadeInShape || c.fadeOutShape || c.fadeIn || c.fadeOut) {
        commands.push({
          op: 'setClipFades',
          id: c.id,
          fadeIn: c.fadeIn,
          fadeOut: c.fadeOut,
          ...(c.fadeInShape ? { fadeInShape: c.fadeInShape } : {}),
          ...(c.fadeOutShape ? { fadeOutShape: c.fadeOutShape } : {})
        })
      }
      if (c.gainEnv?.length) {
        commands.push({ op: 'setClipEnvelope', id: c.id, points: c.gainEnv.map((p) => ({ at: p.at, db: p.db })) })
      }
    }
  }
}

/**
 * Plan a single undoable import into `dest`. Bundle track/source ids are remapped
 * with `newId` unless `alreadyRemapped` is true (caller already ran remapTrackBundle).
 */
export function planTrackImport(
  dest: MusicSection,
  bundle: TrackTransferBundle,
  newId: () => string,
  opts?: { alreadyRemapped?: boolean }
): TrackTransferResult<ImportPlanOk> {
  const parsed = parseTrackTransferBundle(bundle)
  if (!parsed.ok) return parsed

  const warnings: string[] = []
  if (dest.sampleRate !== bundle.sampleRate) {
    warnings.push(`Source sample rate ${bundle.sampleRate} Hz differs from this project (${dest.sampleRate} Hz); clip lengths stay in samples`)
  }

  let remapped = bundle
  let idMap: Record<string, string> = {}
  if (!opts?.alreadyRemapped) {
    const r = remapTrackBundle(bundle, newId)
    if (!r.ok) return r
    remapped = r.bundle
    idMap = r.idMap
  } else {
    for (const t of remapped.tracks) idMap[t.id] = t.id
  }

  if (dest.tracks.length + remapped.tracks.length > MUSIC_CAPS.tracks) {
    return { ok: false, reason: `import would exceed ${MUSIC_CAPS.tracks} tracks` }
  }

  // Parents before children; aux/bus before senders.
  const order = topologicalTracks(remapped.tracks)
  const commands: MusicCommand[] = []

  for (const t of order) {
    commands.push(addTrackCommand(t))
    commands.push(...stripCommandsForTrack(t, warnings))
  }

  routingImportCommands(order, remapped.tracks, commands, warnings)
  effectImportCommands(order, remapped.pluginSlotsByTrack, commands, warnings)

  for (const t of order) {
    if (t.instrumentOutput && t.type === 'aux') {
      commands.push({ op: 'setInstrumentOutput', id: t.id, output: t.instrumentOutput })
    }
  }

  clipImportCommands(order, remapped.sources, commands)

  for (const clip of remapped.midiClips) {
    commands.push({ op: 'midi', command: { op: 'putClip', clip } })
  }

  for (const curve of remapped.automation) {
    if (!curve.points.length) continue
    const first = curve.points[0]!
    commands.push({
      op: 'automationAddPoint',
      curveId: curve.id,
      pos: first.pos,
      v: first.v,
      e: first.e,
      create: {
        target: curve.target,
        prop: curve.prop,
        anchor: curve.anchor,
        ...(curve.param ? { param: curve.param } : {})
      }
    })
    for (let i = 1; i < curve.points.length; i++) {
      const p = curve.points[i]!
      commands.push({ op: 'automationAddPoint', curveId: curve.id, pos: p.pos, v: p.v, e: p.e })
    }
  }

  for (const t of order) {
    if (t.frozen) {
      commands.push({ op: 'setFrozen', id: t.id, frozen: t.frozen })
    }
  }

  const command: MusicCommand = { op: 'batch', label: IMPORT_TRACKS_LABEL, commands }
  // Dry-run against a copy of dest so we refuse before the UI applies.
  const probe = applyMusicCommand(dest, command)
  if (!probe.ok) return { ok: false, reason: probe.reason }

  return {
    ok: true,
    command,
    label: IMPORT_TRACKS_LABEL,
    warnings,
    tracksAdded: remapped.tracks.length,
    mediaCopy: remapped.mediaCopy,
    idMap
  }
}

/** Parents and routing targets before dependents. */
function topologicalTracks(tracks: readonly MusicTrack[]): MusicTrack[] {
  const byId = new Map(tracks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const out: MusicTrack[] = []
  const visit = (id: string): void => {
    if (seen.has(id)) return
    seen.add(id)
    const t = byId.get(id)
    if (!t) return
    if (t.parent && byId.has(t.parent)) visit(t.parent)
    if (t.output?.to && t.output.to !== MASTER_OUTPUT && byId.has(t.output.to)) visit(t.output.to)
    for (const s of t.sends ?? []) if (byId.has(s.to)) visit(s.to)
    if (t.instrumentOutput?.track && byId.has(t.instrumentOutput.track)) visit(t.instrumentOutput.track)
    out.push(t)
  }
  for (const t of tracks) visit(t.id)
  return out
}

/** Read music from a project-shaped object (`{ music: ... }` or a bare section). */
export function musicSectionFromProject(raw: unknown): TrackTransferResult<{ section: MusicSection }> {
  if (!isObj(raw)) return { ok: false, reason: 'project is not an object' }
  // Prefer project.music; if caller passed a section directly (has version), read that.
  const candidate = isObj(raw.music) ? raw.music : raw.version !== undefined ? raw : undefined
  const read = readMusic(candidate)
  if (read.status === 'ok') return { ok: true, section: read.section }
  if (read.status === 'absent') return { ok: false, reason: 'the project has no music section' }
  if (read.status === 'opaque') return { ok: false, reason: 'music section is an older opaque layout and cannot be edited' }
  if (read.status === 'newer') return { ok: false, reason: `music section is from a newer format (${read.version})` }
  return { ok: false, reason: read.reason }
}

/**
 * After main copies media, rewrite `addClip.source.ref` (and nested batch commands)
 * so the one undo Apply uses the destination paths / unchanged library refs.
 */
export function patchImportCommandMediaRefs(
  command: MusicCommand,
  copied: readonly { destSourceId: string; ref: string; ok: boolean }[]
): MusicCommand {
  const byId = new Map(copied.filter((c) => c.ok).map((c) => [c.destSourceId, c.ref]))
  if (!byId.size) return command
  const patchOne = (cmd: MusicCommand): MusicCommand => {
    if (cmd.op === 'batch') {
      return { ...cmd, commands: cmd.commands.map(patchOne) }
    }
    if (cmd.op === 'addClip' && cmd.source && byId.has(cmd.source.id)) {
      return { ...cmd, source: { ...cmd.source, ref: byId.get(cmd.source.id)! } }
    }
    return cmd
  }
  return patchOne(command)
}

/** Empty destination helper for tests. */
export function emptyDest(sampleRate = 48000): MusicSection {
  return emptyMusicSection(sampleRate)
}
