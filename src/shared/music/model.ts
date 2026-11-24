/**
 * The music project model (DAW-B5). `Project.music` stays a plain JSON object inside the one project
 * container (so save, autosave, recovery and the protected envelope carry it unchanged); this module is
 * the typed, versioned, validated VIEW of it and the pure commands that edit it.
 *
 * Rules:
 *  - Unknown keys at every level are kept: commands spread the existing objects, never rebuild them.
 *  - A section from a newer version, an older opaque (SH1b) object, or a corrupt section is never
 *    edited, rewritten or "repaired": `readMusic` reports why, the raw data stays as it is.
 *  - Clips reference media by id only (project media or Library item). No audio data or paths are stored.
 *  - Audio/mix commands refuse reserved types. D4 explicitly creates MIDI data tracks; note edits remain data only.
 */
import { MAX_SIG_EVENTS, MAX_TEMPO_EVENTS, MAX_TICKS, SAMPLE_RATES, TempoMap, locateAfterTempoChange, validateSync, type AnchorMode, type SigEvent, type SyncModel, type TempoEvent } from './timebase'
import { isInt, isMusicId, isObj, isSample } from './check'
import { checkEnvelope, readEnvelope, sliceEnvelope, type EnvPoint } from './clipEnvelope'
import { chainProblem, type MusicInsert } from '../audioInserts'
import { feedsReachWithKeys, keyFromProblem } from './keyRouting'
import { chainEditProblem, PLUGIN_STATE_CAPS, readSlot, sectionStateBytes } from '../plugins/pluginState'
import { DEFAULT_PAN_LAW_DB, PAN_LAWS_DB } from '../audioGraph'
import { ChannelLayoutError, defaultLayout, defaultRouting, parseRoutingMatrix, type RoutingMatrix } from './channelLayout'
import { validateAnalysisRefs, type AnalysisRef } from './analysis'
import { validateAutomation, type AutomationCurve } from './automation'
import { automationCommandLabel, automationCommandTarget, runAutomation, type AutomationCommand } from './automationOps'
import { addDrumRow, consolidateDrumClipList, createDrumPattern, DRUM_LIMITS, drumPatternFromMidiClip, drumPatternMidiNotes, setDrumStep, validateDrumPattern, validateDrumPatternList, type DrumPattern, type DrumStepPatch } from './drumPattern'
import { validateMidiVisual, type MidiVisualSection } from './midiVisual'
import { applyMidiCommand, validateMidiData, type MidiCommand, type MidiData } from './midi'
import { sourcesOf, validateSources, type MusicSource } from './sources'
import { clipStretchProblem, scaleClipShape, type ClipStretch } from './clipStretchCore'
import { clipOfflineProblem, type ClipOffline } from './clipOfflineCore'
import { CompError, compRegions, toTake, validateComping, type Comp, type CompPick, type CompRegion, type FadeCurve, type MusicTake, type NewTake, type TakeLane } from './comping'
import { musicOpFamily, runMusicBatchCommands, wrapAutomationRunResult } from './musicModelComplexityHelpers'
import { gameMetadataProblem, type GameMetadata } from '../gameMetadata'
import { vcaListProblem } from './vcaModel'
import { mixSnapshotStoreProblem, type MusicOutput, type MusicSend } from './mixerSnapshotModel'
import { cleanTimelineNotes, cleanTrackNotes, type TimelineNote, type TrackNote } from './projectNotes'
import { macroListProblem } from './macroModel'
import { modulationListProblem } from './modulationModel'
import { rackProblem } from './rack'
import { midiFxProblem } from './midiFx'
import { expressionMapProblem } from './expressionMaps'
import { launcherProblem } from './clipLauncher'
import { visualModulationProblem } from './visualModulationModel'
import { exprBindingsProblem } from '../expressions/bindingsModel'
import { recordOnSignalProblem, type RecordOnSignalSettings } from './recordSafe'
import { AdrError, isEmptyAdr, parseAdr, type AdrSection } from './adrCues'
import { parsePostCueSheet, PostCueError, type PostCueSheet } from './postCueSheet'
import { applyDialogueConform, DialogueConformError, isEmptyPictureChangeMap, parsePictureChangeMap, type ConformMove, type PictureChangeMap } from './dialogueConform'
import { isEmptySpectral, parseSpectral, SpectralRepairError, type SpectralSection } from './spectralRepair'
import { isEmptyObjectAudio, ObjectAudioError, parseObjectAudio, type ObjectAudioSection } from './objectAudio'
import { DEFAULT_SURROUND_PAN, isSurroundPanFormat, parseSurroundPan, SurroundPanError, type SurroundPan, type SurroundPanFormat } from './surroundPan'

export type { MusicSource }

export { isMusicId }

export const MUSIC_VERSION = 1

export const TRACK_TYPES = ['audio', 'midi', 'instrument', 'drum', 'folder', 'bus', 'aux'] as const
export type TrackType = (typeof TRACK_TYPES)[number]
export const EDITABLE_TRACK_TYPES: readonly string[] = ['audio']
/** DAW-C7: tracks the mixer can hold (audio, folder, group bus, aux return). Clip editing stays audio-only (`EDITABLE_TRACK_TYPES`). */
export const MIX_TRACK_TYPES: readonly string[] = ['audio', 'folder', 'bus', 'aux']
/** DAW-C7: a track in `parent` must be a folder or group bus; sends leave audio or group tracks and go to an aux return. */
export const MIX_PARENT_TYPES: readonly string[] = ['folder', 'bus']
export const SEND_TRACK_TYPES: readonly string[] = ['audio', 'bus']
/** DAW-C13: tracks that have an output (folders only organise), and the tracks an output can go to (besides "master"). */
export const OUTPUT_TRACK_TYPES: readonly string[] = ['audio', 'bus', 'aux']
export const OUTPUT_TARGET_TYPES: readonly string[] = ['bus', 'aux']
/** Output target meaning the master bus. */
export const MASTER_OUTPUT = 'master'

/** Size caps: a corrupt or hostile project must not allocate unboundedly. */
export const MUSIC_CAPS = { tracks: 256, clips: 20_000, markers: 10_000, tempoEvents: MAX_TEMPO_EVENTS, sigEvents: MAX_SIG_EVENTS, nameLength: 200, sendsPerTrack: 8, instrumentBytes: 8192 } as const

export const MIN_GAIN_DB = -96
export const MAX_GAIN_DB = 24

/** `music`: an entry of `MusicSection.sources` (audio imported in the Music Studio; never part of the video's media or music list). */
export interface MediaRef { kind: 'project' | 'library' | 'music'; id: string }
export interface MusicClip {
  id: string
  media: MediaRef
  /** Samples into the source where the clip starts. */
  sourceStart: number
  /** Samples. */
  length: number
  /** Timeline position in samples. */
  start: number
  anchor: AnchorMode
  gainDb: number
  fadeIn: number
  fadeOut: number
  /**
   * Optional fade curve for the clip fade-in / fade-out (Labs crossfade editor).
   * Absent = linear (equal-gain), matching the engine default. Unknown/invalid values
   * are refused on validate; older projects without these keys stay valid.
   */
  fadeInShape?: FadeCurve
  fadeOutShape?: FadeCurve
  /** MX-3: gain envelope points (see clipEnvelope.ts); absent = none. Read it with `readEnvelope`, never trust it raw. */
  gainEnv?: Array<{ at: number; db: number }>
  /** Optional game-audio metadata (see `gameMetadata.ts`). Absent unless used; unknown keys inside are kept. */
  game?: GameMetadata
  /** R12b: offline process history + the original range it renders from (see clipOfflineCore.ts). Optional; never together with `stretch`. */
  offline?: ClipOffline
  [unknown: string]: unknown
}
/**
 * DAW-C7: `MusicSend` = a send from a track to an aux return (`post` taps after the fader; otherwise pre-fader).
 * DAW-C13: `MusicOutput` = where a track's signal goes (`to` is "master", a group bus or an aux return; `matrix` is the DAW-C1
 * routing matrix; absent = master with the default map). Defined in mixerSnapshotModel.ts to avoid a dependency cycle.
 */
export type { MusicSend, MusicOutput }
export interface MusicTrack {
  id: string
  type: string
  name: string
  gainDb: number
  pan: number
  mute: boolean
  solo: boolean
  /**
   * Solo-safe: when any other strip is soloed, this strip stays audible on the mix (returns stay in the send path).
   * On aux/return strips the default is on (absent = on for aux; absent = off for other types). Explicit `false` opts out.
   */
  soloSafe?: boolean
  clips?: MusicClip[]
  /** DAW-C7: the folder or group bus this track belongs to (null or absent: top level). */
  parent?: string | null
  /** DAW-C7: polarity (phase) inverted. */
  invert?: boolean
  /** MX-1b2: input trim in dB before the inserts, -24..+24 (absent = 0). */
  inputTrimDb?: number
  /** MX-1b2: strip lock. A locked strip refuses fader, pan, mute, solo, polarity, trim, solo-safe, output and send edits (absent = unlocked). */
  locked?: boolean
  /** MX-1b2: strip note, plain text up to `NOTE_MAX` characters. Lives inside the sealed project like every other field; never put its text in errors, labels or logs. */
  note?: string
  /** NOTES-contract: several typed notes (see `projectNotes.ts`). Named `trackNotes`, not `notes`: reserved midi/drum tracks already keep opaque `notes` data. Additive; the legacy `note` above is kept as it is. Stamps `requires: ['project-notes']`. */
  trackNotes?: TrackNote[]
  /** MX-1c: strip and header colour, `#rrggbb` (absent: the default). */
  color?: string
  /** MX-1c: strip and header icon id from `TRACK_ICONS` (absent: none). */
  icon?: string
  /** DAW-C7: sends to aux returns. */
  sends?: MusicSend[]
  /** DAW-C13: output routing (see `MusicOutput`). */
  output?: MusicOutput
  /** DAW-C8: built-in processors in order (see `audioInserts.ts`). */
  inserts?: MusicInsert[]
  /** DAW-D9: the instrument preset of an instrument-playing track (see `MusicInstrument`). */
  instrument?: MusicInstrument
  /** DAW-D16: set while the track is frozen: the audio track and clip that stand in for it. The MIDI, preset and track stay. */
  frozen?: { audioTrackId: string; clipId: string }
  /**
   * DAW-G2: on an aux track: this channel plays output bus `bus` (1..7) of the hosted plugin instrument on track `track`
   * (a multi-output instrument). Absent = an ordinary aux return. A link to a track that no longer exists is kept and
   * plays nothing (see `instrumentOutputs.ts`).
   */
  instrumentOutput?: { track: string; bus: number }
  /** 1.6.14: record-safe lock — while true the track cannot be armed (see recordSafe.ts). Absent = unlocked. */
  recordSafe?: boolean
  /** 1.6.14: optional threshold-triggered record with pre-roll (see recordSafe.ts). Absent = off. */
  recordOnSignal?: RecordOnSignalSettings
  /** 1.6.14: inactive track — kept with every setting but not loaded, played or rendered (see inactiveTracks.ts). Absent = active. */
  inactive?: boolean
  /**
   * R12b: surround panner settings (see `surroundPan.ts`, validated by `parseSurroundPan`). Used only while the master format
   * is surround; a stereo master ignores it and keeps the data. Absent = front centre defaults.
   */
  surroundPan?: SurroundPan
  [unknown: string]: unknown
}
/**
 * DAW-D9: the preset an instrument-playing track uses. `preset` is an opaque id: an id this build does not know is kept
 * unchanged (never cleared or rewritten on save). Unknown keys inside the object are kept too.
 */
export interface MusicInstrument { preset: string; [unknown: string]: unknown }
/** DAW-D9: track types that can carry `instrument` (the types `instrumentScore.ts` plays as instruments). */
export const INSTRUMENT_HOST_TRACK_TYPES: readonly string[] = ['midi', 'instrument', 'drum']
/** DAW-D18b: the `setTrack` fields an instrument (MIDI) track accepts: the mixer strip's mute/solo, fader, pan, lock and style. */
const INSTRUMENT_STRIP_FIELDS: readonly string[] = ['mute', 'solo', 'gainDb', 'pan', 'locked', 'color', 'icon']
/** DAW-C7: `memory` is a memory location (a named position the user returns to); `marker` is a plain arrangement marker. */
export type MarkerKind = 'marker' | 'memory'
export interface MusicMarker { id: string; sample: number; name: string; kind?: MarkerKind; [unknown: string]: unknown }
/** A sample range on the timeline (loop or punch). */
export interface MusicRange { start: number; end: number; enabled: boolean; [unknown: string]: unknown }
export interface MusicSection {
  version: number
  sampleRate: number
  tempoMap: TempoEvent[]
  timeSigMap: SigEvent[]
  keySig?: string | null
  tracks: MusicTrack[]
  /** `format` (R12b): a surround master bus format (lcr, 5.1, 7.1, 7.1.4). Absent = stereo; "2.0" is never stored. */
  master: { gainDb: number; inserts?: MusicInsert[]; format?: SurroundPanFormat; [unknown: string]: unknown }
  markers: MusicMarker[]
  loop?: MusicRange
  /** DAW-C7: punch in/out range (the recording gate uses it; the range itself is data). */
  punch?: MusicRange
  sync?: SyncModel
  /** ARCH-2, optional: references to time-indexed audio analysis (values live in the cache or the private location). */
  analysis?: AnalysisRef[]
  /** ARCH-2, optional: shared automation curves (audio at sample rate, video at frame rate). */
  automation?: AutomationCurve[]
  /** ARCH-2, optional: MIDI-driven visual mappings and their source events. */
  midiVisual?: MidiVisualSection
  /** Validated MIDI data. D4 piano editor uses these clips; playback/instruments remain unavailable. */
  midi?: MidiData
  /** DAW-D12b, optional: drum step patterns (see `drumPattern.ts`). Patterns are data; they become MIDI clips only through a command. */
  drumPatterns?: DrumPattern[]
  /** DAW-D12b cp2, optional: project-level seed for drum probability (text, up to 64 characters). Absent = "0". Saved with the project. */
  drumSeed?: string
  /** DAW-B7d3d, optional: audio files the clips use (`media: { kind: 'music' }`). Kept in the music section, not in the video media. */
  sources?: MusicSource[]
  /** DAW-C4, optional: takes (each references a source by id and a time range), take lanes and comps. See `comping.ts`. */
  takes?: MusicTake[]
  takeLanes?: TakeLane[]
  comps?: Comp[]
  /** NOTES-contract, optional: notes pinned to a time or range (samples). Stamps `requires: ['project-notes']`. */
  timelineNotes?: TimelineNote[]
  /** IMM-objects, optional: objects and beds (see `objectAudio.ts`). Absent when empty, so older projects resave unchanged. */
  objectAudio?: ObjectAudioSection
  /** POST-ADR, optional: the ADR cue list (see `adrCues.ts`). Absent when empty, so older projects resave unchanged. */
  adr?: AdrSection
  /** POST-delivery, optional: the post-production cue sheet (see `postCueSheet.ts`). Absent when empty, so older projects resave unchanged. */
  postCueSheet?: PostCueSheet
  /** POST-conform, optional: the picture-change map for dialogue conform (see `dialogueConform.ts`). Absent when empty, so older projects resave unchanged. */
  pictureChange?: PictureChangeMap
  /** POST-spectral, optional: spectral repair recipes per clip (see `spectralRepair.ts`). Absent when empty, so older projects resave unchanged. */
  spectral?: SpectralSection
  [unknown: string]: unknown
}

export function emptyMusicSection(sampleRate = 48000): MusicSection {
  return {
    version: MUSIC_VERSION,
    sampleRate,
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    tracks: [],
    master: { gainDb: 0 },
    markers: []
  }
}

// ---- reading -------------------------------------------------------------------------------------------------------

export type MusicRead =
  | { status: 'absent' }
  /** A valid section of the current version: editable. */
  | { status: 'ok'; section: MusicSection }
  /** Older opaque data (SH1b) with no `version`: kept as is, not editable. */
  | { status: 'opaque'; notice: string }
  /** Written by a newer build: kept as is, read-only. */
  | { status: 'newer'; version: number; notice: string }
  /** Fails validation: kept as is, music part disabled. */
  | { status: 'corrupt'; reason: string; notice: string }

class Invalid extends Error {}
const bad = (m: string): never => {
  throw new Invalid(m)
}
/** MX-1b2 input trim range in dB. */
export const MAX_TRIM_DB = 24
const isTrimDb = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= -MAX_TRIM_DB && v <= MAX_TRIM_DB
const isDb = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= MIN_GAIN_DB && v <= MAX_GAIN_DB
const isName = (v: unknown): v is string => typeof v === 'string' && v.length <= MUSIC_CAPS.nameLength

function validateClip(c: unknown, where: string): void {
  if (!isObj(c)) bad(`${where}: clip is not an object`)
  const x = c as Record<string, unknown>
  if (!isMusicId(x.id)) bad(`${where}: clip id is invalid`)
  const m = x.media
  if (!isObj(m) || (m.kind !== 'project' && m.kind !== 'library' && m.kind !== 'music') || !isMusicId(m.id)) bad(`clip ${String(x.id)}: media reference is invalid`)
  if (!isSample(x.sourceStart)) bad(`clip ${String(x.id)}: sourceStart out of range`)
  if (!isSample(x.length) || (x.length as number) < 1) bad(`clip ${String(x.id)}: length out of range`)
  if (!isSample(x.start)) bad(`clip ${String(x.id)}: start out of range`)
  if (x.anchor !== 'musical' && x.anchor !== 'absolute') bad(`clip ${String(x.id)}: anchor must be musical or absolute`)
  if (!isDb(x.gainDb)) bad(`clip ${String(x.id)}: gain out of range`)
  if (!isSample(x.fadeIn) || !isSample(x.fadeOut) || (x.fadeIn as number) + (x.fadeOut as number) > (x.length as number)) bad(`clip ${String(x.id)}: fades out of range`)
  if (x.fadeInShape !== undefined && x.fadeInShape !== 'linear' && x.fadeInShape !== 'equalPower') {
    bad(`clip ${String(x.id)}: fadeInShape must be linear or equalPower`)
  }
  if (x.fadeOutShape !== undefined && x.fadeOutShape !== 'linear' && x.fadeOutShape !== 'equalPower') {
    bad(`clip ${String(x.id)}: fadeOutShape must be linear or equalPower`)
  }
  if (x.stretch !== undefined) {
    const p = clipStretchProblem(x.stretch)
    if (p) bad(`clip ${String(x.id)}: ${p}`)
  }
  if (x.offline !== undefined) {
    const p = clipOfflineProblem(x.offline)
    if (p) bad(`clip ${String(x.id)}: ${p}`)
    if (x.stretch !== undefined) bad(`clip ${String(x.id)}: a clip cannot have both stretch and offline processes`)
  }
  if (x.game !== undefined) {
    const p = gameMetadataProblem(x.game)
    if (p) bad(`clip ${String(x.id)}: ${p}`)
  }
}

const validRange = (r: unknown): boolean => {
  const x = r as Record<string, unknown>
  return isObj(r) && isSample(x.start) && isSample(x.end) && (x.end as number) > (x.start as number) && typeof x.enabled === 'boolean'
}

/**
 * DAW-C7: checks the references between tracks: `invert`, `parent` (a folder or group bus, no loops) and `sends`
 * (to an aux return, no duplicate ids, level in range). Tracks are passed as stored, so unknown keys are untouched.
 */
function validateMixRefs(tracks: Record<string, unknown>[]): void {
  const byId = new Map<unknown, Record<string, unknown>>(tracks.map((t) => [t.id, t]))
  for (const t of tracks) {
    const id = String(t.id)
    if (t.invert !== undefined && typeof t.invert !== 'boolean') bad(`track ${id}: invert must be true or false`)
    if (t.surroundPan !== undefined) {
      if (!OUTPUT_TRACK_TYPES.includes(String(t.type))) bad(`track ${id}: ${String(t.type)} tracks have no surround pan`)
      try { parseSurroundPan(t.surroundPan) } catch (e) { bad(`track ${id}: ${e instanceof SurroundPanError ? e.message : 'surround pan is invalid'}`) }
    }
    if (t.parent !== undefined && t.parent !== null) {
      const parent = byId.get(t.parent)
      if (!isMusicId(t.parent) || !parent || !MIX_PARENT_TYPES.includes(String(parent.type))) bad(`track ${id}: parent must be a folder or group bus`)
      let cur: unknown = t.parent
      for (let hops = 0; cur !== undefined && cur !== null; hops++) {
        if (cur === t.id || hops > tracks.length) bad(`track ${id}: folder loop`)
        cur = byId.get(cur)?.parent
      }
    }
    if (t.output !== undefined) {
      if (!OUTPUT_TRACK_TYPES.includes(String(t.type))) bad(`track ${id}: ${String(t.type)} tracks have no output`)
      const o = t.output
      if (!isObj(o) || typeof o.to !== 'string') bad(`track ${id}: output is invalid`)
      const out = o as Record<string, unknown>
      if (out.to !== MASTER_OUTPUT) {
        const target = byId.get(out.to)
        if (out.to === t.id || !target || !OUTPUT_TARGET_TYPES.includes(String(target.type))) bad(`track ${id}: output must go to master, a group bus or an aux return`)
      }
      try {
        parseRoutingMatrix(out.matrix)
      } catch (e) {
        if (e instanceof ChannelLayoutError) bad(`track ${id}: output routing: ${e.message}`)
        throw e
      }
      let cur: unknown = out.to
      for (let hops = 0; cur !== MASTER_OUTPUT && cur !== undefined; hops++) {
        if (cur === t.id || hops > tracks.length) bad(`track ${id}: output loop`)
        const next = byId.get(cur)?.output
        cur = isObj(next) ? (next as Record<string, unknown>).to : undefined
      }
    }
    if (t.sends !== undefined) {
      if (!Array.isArray(t.sends) || t.sends.length > MUSIC_CAPS.sendsPerTrack) bad(`track ${id}: sends is not a list or has too many entries`)
      const sends = t.sends as unknown[]
      if (sends.length > 0 && !SEND_TRACK_TYPES.includes(String(t.type))) bad(`track ${id}: ${String(t.type)} tracks cannot have sends`)
      const sids = new Set<unknown>()
      for (const x of sends) {
        if (!isObj(x) || !isMusicId(x.id) || sids.has(x.id) || !isDb(x.level) || typeof x.post !== 'boolean') bad(`track ${id}: a send is invalid`)
        sids.add((x as Record<string, unknown>).id)
        const target = byId.get((x as Record<string, unknown>).to)
        if (!target || target.type !== 'aux') bad(`track ${id}: a send must go to an aux return`)
      }
    }
  }
  // DAW-CARRY-2: outputs and sends together must not form a loop (a bus sending to a return that outputs back into it).
  for (const t of tracks) {
    for (const next of feedTargets(t as Parameters<typeof feedTargets>[0])) {
      if (feedsReach({ tracks: tracks as unknown as Parameters<typeof feedsReach>[0]['tracks'] }, next, String(t.id))) bad(`track ${String(t.id)}: routing loop through sends and outputs`)
    }
  }
}

function validateSectionTracks(tracks: unknown[]): number {
  let clipCount = 0
  const ids = new Set<string>()
  for (const t of tracks) {
    if (!isObj(t)) bad('a track is not an object')
    const tr = t as Record<string, unknown>
    if (!isMusicId(tr.id) || ids.has(tr.id)) bad('a track id is missing, invalid or duplicated')
    ids.add(tr.id as string)
    if (typeof tr.type !== 'string' || !tr.type) bad(`track ${String(tr.id)}: type is missing`)
    if (!isName(tr.name)) bad(`track ${String(tr.id)}: name is invalid`)
    if (!isDb(tr.gainDb)) bad(`track ${String(tr.id)}: gain out of range`)
    if (typeof tr.pan !== 'number' || !(tr.pan >= -1 && tr.pan <= 1)) bad(`track ${String(tr.id)}: pan out of range`)
    if (typeof tr.mute !== 'boolean' || typeof tr.solo !== 'boolean') bad(`track ${String(tr.id)}: mute/solo must be true or false`)
    if (tr.soloSafe !== undefined && typeof tr.soloSafe !== 'boolean') bad(`track ${String(tr.id)}: soloSafe must be true or false`)
    if (tr.locked !== undefined && typeof tr.locked !== 'boolean') bad(`track ${String(tr.id)}: locked must be true or false`)
    if (tr.inputTrimDb !== undefined && !isTrimDb(tr.inputTrimDb)) bad(`track ${String(tr.id)}: input trim out of range`)
    if (tr.clips !== undefined) {
      if (!Array.isArray(tr.clips)) bad(`track ${String(tr.id)}: clips is not a list`)
      clipCount += (tr.clips as unknown[]).length
      if (clipCount > MUSIC_CAPS.clips) bad(`more than ${MUSIC_CAPS.clips} clips`)
      if (tr.type === 'audio') for (const c of tr.clips as unknown[]) validateClip(c, `track ${String(tr.id)}`)
    }
    if (tr.instrument !== undefined) {
      if (!isObj(tr.instrument)) bad(`track ${String(tr.id)}: instrument must be an object`)
      const ins = tr.instrument as Record<string, unknown>
      if (typeof ins.preset !== 'string' || ins.preset.length === 0 || !isName(ins.preset)) bad(`track ${String(tr.id)}: instrument preset must be a name of 1 to ${MUSIC_CAPS.nameLength} characters`)
      if (!INSTRUMENT_HOST_TRACK_TYPES.includes(String(tr.type))) bad(`track ${String(tr.id)}: ${String(tr.type)} tracks cannot have an instrument`)
      if (JSON.stringify(ins).length > MUSIC_CAPS.instrumentBytes) bad(`track ${String(tr.id)}: instrument data is larger than ${MUSIC_CAPS.instrumentBytes} bytes`)
    }
    if (tr.instrumentOutput !== undefined) { // DAW-G2: shape only (a link to a removed track is kept and plays nothing)
      const o = tr.instrumentOutput as Record<string, unknown>
      if (tr.type !== 'aux' || !isObj(o) || !isMusicId(o.track) || !isInt(o.bus) || (o.bus as number) < 1 || (o.bus as number) > 7) bad(`track ${String(tr.id)}: instrument output is invalid`)
    }
    if (tr.recordSafe !== undefined && typeof tr.recordSafe !== 'boolean') bad(`track ${String(tr.id)}: recordSafe must be true or false`)
    if (tr.inactive !== undefined && typeof tr.inactive !== 'boolean') bad(`track ${String(tr.id)}: inactive must be true or false`)
    if (tr.recordOnSignal !== undefined) {
      const p = recordOnSignalProblem(tr.recordOnSignal)
      if (p) bad(`track ${String(tr.id)}: ${p}`)
    }
  }
  return clipCount
}

function validateSectionMarkers(markers: unknown[]): void {
  const mids = new Set<string>()
  for (const m of markers) {
    if (!isObj(m) || !isMusicId(m.id) || mids.has(m.id) || !isSample(m.sample) || !isName(m.name)) bad('a marker is invalid')
    const kind = (m as Record<string, unknown>).kind
    if (kind !== undefined && kind !== 'marker' && kind !== 'memory') bad(`marker ${String((m as Record<string, unknown>).id)}: kind must be marker or memory`)
    mids.add((m as { id: string }).id)
  }
}

/** Throws `Invalid` with a specific reason. Only the shapes this build edits are checked deeply; other track types are kept untouched. */
function validateSection(s: Record<string, unknown>): MusicSection {
  if (!(SAMPLE_RATES as readonly number[]).includes(s.sampleRate as number)) bad('sampleRate is not a supported rate')
  const tempo = s.tempoMap
  const sig = s.timeSigMap
  if (!Array.isArray(tempo) || tempo.length > MUSIC_CAPS.tempoEvents) bad('tempoMap is missing or has too many events')
  if (!Array.isArray(sig) || sig.length > MUSIC_CAPS.sigEvents) bad('timeSigMap is missing or has too many events')
  if (s.keySig !== undefined && s.keySig !== null && typeof s.keySig !== 'string') bad('keySig must be text')
  try {
    new TempoMap({ tempo: tempo as TempoEvent[], sig: sig as SigEvent[] }, s.sampleRate as number)
  } catch (e) {
    bad(`tempo/signature map: ${(e as Error).message}`)
  }
  if (!Array.isArray(s.tracks)) bad('tracks is missing')
  const tracks = s.tracks as unknown[]
  if (tracks.length > MUSIC_CAPS.tracks) bad(`more than ${MUSIC_CAPS.tracks} tracks`)
  validateSectionTracks(tracks)
  validateMixRefs(tracks as Record<string, unknown>[])
  for (const t of tracks as Record<string, unknown>[]) {
    if (t.inserts === undefined) continue
    const p = chainProblem(t.inserts)
    if (p) bad(`track ${String(t.id)}: ${p}`)
  }
  const clipIds = new Set<string>()
  for (const t of tracks as MusicTrack[]) {
    if (t.type !== 'audio') continue
    for (const c of t.clips ?? []) {
      if (clipIds.has(c.id)) bad(`clip id ${c.id} is duplicated`)
      clipIds.add(c.id)
    }
  }
  if (!isObj(s.master) || !isDb((s.master as Record<string, unknown>).gainDb)) bad('master gain is missing or out of range')
  const panLawDb = (s.master as Record<string, unknown>).panLawDb // MX-4: absent = -3 (the law every older project was mixed with)
  if (panLawDb !== undefined && !(PAN_LAWS_DB as readonly unknown[]).includes(panLawDb)) bad('pan law is not 0, -3, -4.5 or -6 dB')
  const masterFormat = (s.master as Record<string, unknown>).format // R12b: absent = stereo
  if (masterFormat !== undefined && !isSurroundPanFormat(masterFormat)) bad('master format must be lcr, 5.1, 7.1 or 7.1.4')
  const masterInserts = (s.master as Record<string, unknown>).inserts
  if (masterInserts !== undefined) {
    const p = chainProblem(masterInserts)
    if (p) bad(`master: ${p}`)
  }
  if (!Array.isArray(s.markers) || (s.markers as unknown[]).length > MUSIC_CAPS.markers) bad('markers is missing or has too many entries')
  validateSectionMarkers(s.markers as unknown[])
  if (s.loop !== undefined && !validRange(s.loop)) bad('loop is invalid')
  if (s.punch !== undefined && !validRange(s.punch)) bad('punch is invalid')
  if (s.sync !== undefined) {
    try {
      validateSync(s.sync as SyncModel)
    } catch (e) {
      bad(`sync: ${(e as Error).message}`)
    }
  }
  // ARCH-2 sections are optional; each validator checks its own caps before it reads any list.
  const optional: Array<[string, () => void]> = [
    ['analysis', () => validateAnalysisRefs(s.analysis)],
    ['automation', () => validateAutomation(s.automation)],
    ['midiVisual', () => validateMidiVisual(s.midiVisual)],
    ['midi', () => validateMidiData(s.midi, new Set((s.tracks as MusicTrack[]).filter((t) => ['midi', 'instrument', 'drum'].includes(t.type)).map((t) => t.id)))],
    ['sources', () => validateSources(s.sources)],
    ['drumPatterns', () => validateDrumPatternList(s.drumPatterns)],
    ['objectAudio', () => parseObjectAudio(s.objectAudio)],
    ['adr', () => parseAdr(s.adr)],
    ['spectral', () => { if (s.spectral !== undefined) parseSpectral(s.spectral) }],
    ['postCueSheet', () => { if (s.postCueSheet !== undefined) parsePostCueSheet(s.postCueSheet) }],
    ['pictureChange', () => { if (s.pictureChange !== undefined) parsePictureChangeMap(s.pictureChange) }],
    ['drumSeed', () => { if (s.drumSeed !== undefined && (typeof s.drumSeed !== 'string' || s.drumSeed.length > 64)) throw new Error('drum seed must be text up to 64 characters') }]
  ]
  for (const [key, check] of optional) {
    if (s[key] === undefined) continue
    try {
      check()
    } catch (e) {
      bad(`${key}: ${(e as Error).message}`)
    }
  }
  try {
    validateComping(s)
  } catch (e) {
    if (e instanceof CompError) bad(`takes and comps: ${e.message}`)
    throw e
  }
  return s as MusicSection
}

/** What this build can do with `Project.music`. Never throws and never changes its input. */
/** MX-1b2: longest strip note, in characters. */
export const NOTE_MAX = 500
// C0/C1 control characters and the Unicode line/paragraph separators, built from a string so the source holds only ASCII escapes.
const NOTE_CONTROL = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g')

/**
 * Strip note text: control characters other than a line break become nothing, line breaks collapse to one space, the text is trimmed
 * and capped at `NOTE_MAX` characters. Returns '' when nothing is left (the field is then removed).
 */
export function sanitiseNote(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\r\n\t]+/g, ' ').replace(NOTE_CONTROL, '').trim().slice(0, NOTE_MAX).trim() /* superseded pattern:  */
}

/** A saved note that is not clean text (hand-edited file) is cleaned or dropped; the rest of the section still loads. Never reports the text. */
function withCleanNotes(s: MusicSection): MusicSection {
  return withCleanNotesV2(withCleanLegacyNotes(s))
}

function withCleanLegacyNotes(s: MusicSection): MusicSection {
  if (!s.tracks.some((t) => t.note !== undefined && t.note !== sanitiseNote(t.note))) return s
  return {
    ...s,
    tracks: s.tracks.map((t) => {
      if (t.note === undefined || t.note === sanitiseNote(t.note)) return t
      const { note: _n, ...rest } = t
      const clean = sanitiseNote(t.note)
      return clean ? { ...rest, note: clean } : rest
    })
  }
}

/** NOTES-contract: v2 track notes and timeline notes that are present are cleaned (unusable entries dropped); absent stays absent. */
function withCleanNotesV2(s: MusicSection): MusicSection {
  const hasTrackNotes = s.tracks.some((t) => t.trackNotes !== undefined)
  if (!hasTrackNotes && s.timelineNotes === undefined) return s
  let out: MusicSection = s
  if (hasTrackNotes) {
    out = {
      ...out,
      tracks: out.tracks.map((t) => {
        if (t.trackNotes === undefined) return t
        const { trackNotes: _n, ...rest } = t
        const clean = cleanTrackNotes(t.trackNotes)
        return clean ? { ...rest, trackNotes: clean } : rest
      })
    }
  }
  if (s.timelineNotes !== undefined) {
    const { timelineNotes: _t, ...rest } = out
    const clean = cleanTimelineNotes(s.timelineNotes)
    out = clean ? { ...rest, timelineNotes: clean } : (rest as MusicSection)
  }
  return out
}

export function readMusic(raw: unknown): MusicRead {
  if (raw === undefined || raw === null) return { status: 'absent' }
  if (!isObj(raw)) return { status: 'corrupt', reason: 'the music section is not an object', notice: 'The music part of this project could not be read (it is not a valid section). It is kept unchanged.' }
  if (Object.keys(raw).length === 0) return { status: 'absent' }
  const v = raw.version
  if (v === undefined) return { status: 'opaque', notice: 'This project holds music data in an older layout. It is kept unchanged and cannot be edited in this version.' }
  if (!isInt(v) || v < 1) return { status: 'corrupt', reason: 'the music version is not a whole number of 1 or more', notice: 'The music part of this project could not be read (invalid version). It is kept unchanged.' }
  if (v > MUSIC_VERSION) {
    return { status: 'newer', version: v, notice: `The music part of this project was made by a newer version of Montage Maker (music format ${v}). It is kept unchanged and is read-only here.` }
  }
  if (v < MUSIC_VERSION) return readMusic(migrateMusic(raw, v).section)
  try {
    return { status: 'ok', section: withCleanNotes(validateSection(raw)) }
  } catch (e) {
    if (!(e instanceof Invalid)) throw e
    return { status: 'corrupt', reason: e.message, notice: `The music part of this project failed a check (${e.message}). It is kept unchanged and music editing is off for this project.` }
  }
}

// ---- migrations ----------------------------------------------------------------------------------------------------

/** `MIGRATIONS[n]` turns a version n section into version n+1 (pure; must not drop unknown keys). Empty while only version 1 exists. */
export const MIGRATIONS: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {}

/** True when saving over a file holding `raw` would migrate its music section: the writer backs the file up first. */
export function musicNeedsMigration(raw: unknown): boolean {
  return isObj(raw) && isInt(raw.version) && raw.version >= 1 && raw.version < MUSIC_VERSION
}

/**
 * vN -> vN+1 -> ... -> current. Returns the migrated section and an untouched deep copy of the original
 * (`backup`, which callers keep before anything is overwritten). A missing step throws instead of guessing.
 */
export function migrateMusic(raw: Record<string, unknown>, from: number, migrations: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = MIGRATIONS, to = MUSIC_VERSION): { section: Record<string, unknown>; backup: Record<string, unknown> } {
  const backup = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>
  let cur = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>
  for (let v = from; v < to; v++) {
    const step = migrations[v]
    if (!step) throw new Error(`no music migration from version ${v}`)
    cur = { ...step(cur), version: v + 1 }
  }
  return { section: cur, backup }
}

// ---- content / inventory -------------------------------------------------------------------------------------------

/**
 * True when the stored music counts as content for `Project.kinds` and the workspace empty states: any
 * opaque, newer or corrupt data (it must be kept and shown), or a typed section with a track or marker.
 * An empty default section does not make a video project a "music" project.
 */
export function musicHasContent(raw: unknown): boolean {
  if (!isObj(raw) || Object.keys(raw).length === 0) return false
  if (raw.version === MUSIC_VERSION && Array.isArray(raw.tracks)) return raw.tracks.length > 0 || (Array.isArray(raw.markers) && raw.markers.length > 0)
  return true
}

export interface MusicMediaUse { ref: MediaRef; clipId: string; trackId: string }

/** Every media reference the music section uses (for relink and "missing media"). Tolerant: reads any track type's clips, never throws. */
export function musicMediaUses(raw: unknown): MusicMediaUse[] {
  if (!isObj(raw) || !Array.isArray(raw.tracks)) return []
  const out: MusicMediaUse[] = []
  for (const t of raw.tracks as unknown[]) {
    if (!isObj(t) || !Array.isArray(t.clips)) continue
    for (const c of t.clips as unknown[]) {
      if (!isObj(c) || !isObj(c.media)) continue
      const m = c.media
      if ((m.kind === 'project' || m.kind === 'library' || m.kind === 'music') && typeof m.id === 'string' && typeof c.id === 'string') out.push({ ref: { kind: m.kind, id: m.id }, clipId: c.id, trackId: String(t.id) })
    }
  }
  return out
}

/** The distinct media ids used, split by where they live. */
export function musicMediaIds(raw: unknown): { project: string[]; library: string[] } {
  const uses = musicMediaUses(raw)
  const pick = (k: MediaRef['kind']): string[] => [...new Set(uses.filter((u) => u.ref.kind === k).map((u) => u.ref.id))]
  return { project: pick('project'), library: pick('library') }
}

/**
 * Clips whose media is not available. `library` null means the Library index is not known here, so Library
 * references are not judged. A missing clip stays in the project and is shown as missing; nothing throws.
 */
export function missingMusicClips(raw: unknown, available: { project: ReadonlySet<string>; library: ReadonlySet<string> | null; music?: ReadonlySet<string> | null }): MusicMediaUse[] {
  // A music reference is missing when its source entry is gone, or (when the caller checked the files) the file is not there.
  const listed = new Set(sourcesOf(raw).map((s) => s.id))
  return musicMediaUses(raw).filter((u) => {
    if (u.ref.kind === 'music') return !listed.has(u.ref.id) || (available.music != null && !available.music.has(u.ref.id))
    return u.ref.kind === 'project' ? !available.project.has(u.ref.id) : available.library !== null && !available.library.has(u.ref.id)
  })
}

// ---- commands ------------------------------------------------------------------------------------------------------

export interface NewClip {
  id: string
  media: MediaRef
  sourceStart?: number
  length: number
  start: number
  anchor?: AnchorMode
  gainDb?: number
  fadeIn?: number
  fadeOut?: number
}

export type MusicCommand =
  /** Data-only MIDI track; no instrument, audio routing or native service is enabled. */
  | { op: 'addMidiTrack'; id: string; name: string }
  | { op: 'removeEmptyMidiTrack'; id: string }
  | { op: 'midi'; command: MidiCommand }
  | { op: 'addTrack'; id: string; name: string; type?: string }
  | { op: 'removeTrack'; id: string }
  | { op: 'renameTrack'; id: string; name: string }
  | { op: 'reorderTrack'; id: string; to: number }
  | { op: 'setTrack'; id: string; gainDb?: number; pan?: number; inputTrimDb?: number; locked?: boolean; note?: string | null; mute?: boolean; solo?: boolean; soloSafe?: boolean; invert?: boolean; color?: string | null; icon?: string | null }
  /** DAW-D9: sets the instrument preset of a midi/instrument/drum track; `null` removes it. Other track types are refused. */
  | { op: 'setInstrument'; id: string; instrument: MusicInstrument | null; sources?: MusicSource[] }
  /** DAW-D16: marks an instrument-playing track frozen (its stand-in audio track and clip) or clears the mark with `null`. */
  | { op: 'setFrozen'; id: string; frozen: { audioTrackId: string; clipId: string } | null }
  /** DAW-C7: puts a track in a folder or group bus (`null`: top level). No loops. */
  | { op: 'setParent'; id: string; parent: string | null }
  /** DAW-C7: adds or replaces a send (by `send.id`) on an audio or group track; `send.to` must be an aux return. */
  | { op: 'setSend'; trackId: string; send: MusicSend }
  | { op: 'removeSend'; trackId: string; sendId: string }
  /** DAW-C13: sets a track's output: "master", a group bus or an aux return. `matrix` defaults to the stereo-to-stereo map. Loops are refused. */
  | { op: 'setOutput'; id: string; to: string; matrix?: RoutingMatrix }
  /** DAW-G2: links an aux track to output bus `bus` of the plugin instrument on `track` (`null` unlinks). One instrument bus feeds one channel. */
  | { op: 'setInstrumentOutput'; id: string; output: { track: string; bus: number } | null }
  /** MX-racks: sets or (null) removes the track's instrument/FX rack (`rack.ts`). Layers point at the track's own plugin slots. */
  | { op: 'setRack'; id: string; rack: unknown | null; label?: string }
  /** MX-midi-fx: sets or (null) removes the track's MIDI FX chain (`midiFx.ts`); a playback transform, never baked into clip notes. */
  | { op: 'setMidiFx'; id: string; midiFx: unknown | null; label?: string }
  /** MX-expression-maps: sets or (null) removes the track's expression map (`expressionMaps.ts`); a playback transform, never baked into clip notes. */
  | { op: 'setExpressionMap'; id: string; expressionMap: unknown | null; label?: string }
  /** MX-clip-launcher: sets or (null) removes the optional `launcher` section (`clipLauncher.ts`). Never writes arrangement clips. */
  | { op: 'setLauncher'; launcher: unknown | null; label?: string }
  /** DAW-C7: sets the loop or punch range; `null` clears it. */
  | { op: 'setLoop'; range: { start: number; end: number; enabled: boolean } | null }
  | { op: 'setPunch'; range: { start: number; end: number; enabled: boolean } | null }
  | { op: 'setMaster'; gainDb: number }
  /** MX-4: project pan law in dB (0, -3, -4.5 or -6). -3 removes the field (the default every older project uses). */
  | { op: 'setPanLaw'; panLawDb: number }
  /** R12b: surround master format (lcr, 5.1, 7.1, 7.1.4); `null` = stereo and removes the field. Track panner data is kept. */
  | { op: 'setMasterFormat'; format: SurroundPanFormat | null }
  /** R12b: merges `pan` into the track's surround panner settings (missing fields keep their value or the default). */
  | { op: 'setSurroundPan'; id: string; pan: Partial<SurroundPan> }
  | { op: 'setObjectAudio'; objectAudio: unknown | null }
  /** POST-ADR: replaces the whole ADR cue list (one undo step). null or an empty list removes the key. */
  | { op: 'setAdr'; adr: unknown | null }
  /** POST-delivery: replaces the whole post cue sheet (one undo step). null or a sheet with no cues and no title removes the key. */
  | { op: 'setPostCueSheet'; postCueSheet: unknown | null }
  /** POST-conform: replaces the picture-change map (null or an empty list removes the key). */
  | { op: 'setPictureChange'; pictureChange: unknown | null }
  /** POST-spectral: replaces the spectral repair recipes (one undo step). null or an empty list removes the key. Sources are never modified. */
  | { op: 'setSpectral'; spectral: unknown | null }
  /** POST-conform: applies a previewed dialogue conform (moves/trims of existing clips) and consumes the map, as one undo step. Sources are never modified. */
  | { op: 'conformDialogue'; moves: ConformMove[] }
  /**
   * DAW-C8: replaces the insert chain of a track (`target` = track id) or of the master (`target` = "@master"). Every chain
   * edit (add, remove, reorder, bypass, dry/wet, parameter, paste, preset) is built with the pure helpers in `audioInserts.ts`
   * and applied as one command, so each is one undo step. `label` names the step ("Change EQ", "Bypass insert", ...).
   */
  /** `sources`: audio sources an insert names (a convolution reverb's own impulse response), added in the same undo step. */
  | { op: 'setInserts'; target: string; inserts: MusicInsert[]; label?: string; sources?: MusicSource[] }
  /**
   * DAW-E4: replaces the hosted-plugin slots of a track (`target` = track id) or the master ("@master"). Built with the
   * pure helpers in `plugins/pluginState.ts` (add, remove, bypass, relink, discard previous, store host state); one
   * undo step. Corrupt/newer slots may only be carried unchanged. An empty list removes the key.
   */
  | { op: 'setPluginSlots'; target: string; slots: unknown[]; label?: string }
  /**
   * Replaces the section's space presets (`spacePresets.ts`: build the list with putSpace/removeSpace so entries this build
   * cannot read are carried unchanged). `sources`: the presets' IR audio, added in the same step when not listed yet.
   * An empty list removes the key. "Save space" sends it in a batch with the setInserts that points a reverb at it.
   */
  | { op: 'setSpaces'; spaces: unknown[]; sources?: MusicSource[]; label?: string }
  /** G-4: replaces the mixer VCA list (`vca.ts`: build it with the command helpers there). Validated; an empty list removes the key. */
  | { op: 'setVcas'; vcas: unknown[]; label?: string }
  /** G-4: replaces the mixer macro list (`macros.ts` builds it; moving a macro is a batch with the values it sets). */
  | { op: 'setMacros'; macros: unknown[]; label?: string }
  /** EP-2: replaces the modulator list (`modulation.ts` builds it). Validated; an empty list removes the key. */
  | { op: 'setModulation'; modulators: unknown[]; label?: string }
  /** R14: replaces the music-driven picture bindings (`visualModulation.ts` builds it). Validated; an empty list removes the key. */
  | { op: 'setVisualModulation'; bindings: unknown[]; label?: string }
  /** EXPRb: replaces the property expressions (`shared/expressions/wiring.ts`). Validated; an empty list removes the key. */
  | { op: 'setExprBindings'; bindings: unknown[]; label?: string }
  /** MX-8: replaces the mixer snapshot store (`mixerSnapshot.ts` builds it). Validated; `null` removes the key. */
  | { op: 'setMixSnapshots'; store: unknown; label?: string }
  /** `source` (for a `music` media reference): added to `sources` in the same step when its id is not listed yet. */
  | { op: 'addClip'; trackId: string; clip: NewClip; source?: MusicSource }
  | { op: 'moveClip'; id: string; start: number; trackId?: string }
  | { op: 'trimClip'; id: string; sourceStart: number; length: number; start: number }
  | { op: 'removeClip'; id: string }
  /** `ramp` (MX-tempo-ramps): true = bpm moves linearly to the next event; false clears it; omitted keeps the event's current flag. */
  | { op: 'setTempo'; tick: number; bpm: number; ramp?: boolean }
  | { op: 'setTimeSig'; bar: number; num: number; den: number }
  | { op: 'addMarker'; id: string; sample: number; name: string; kind?: MarkerKind }
  /** Rename a marker or memory location (one undo step). */
  | { op: 'renameMarker'; id: string; name: string }
  /** Remove a marker or memory location (one undo step). */
  | { op: 'removeMarker'; id: string }
  /** DAW-C4: adds takes to a take lane (the lane is created when `laneId` is new). Each take's source must be in `sources`. */
  | { op: 'addTakes'; trackId: string; laneId: string; takes: NewTake[] }
  /** DAW-C4: sets a comp from picks (newest pick wins where picks overlap); replaces the comp with this id. */
  | { op: 'setComp'; trackId: string; id: string; picks: CompPick[]; fadeLength: number; fadeCurve: FadeCurve }
  | { op: 'clearComp'; trackId: string }
  /** DAW-C6: cuts a clip at timeline sample `at` (strictly inside it). The left part keeps `id`; the right part gets `newId`. */
  | { op: 'splitClip'; id: string; at: number; newId: string }
  /** DAW-C6: slip edit: changes the source offset only; the clip's timeline start and length stay the same. */
  | { op: 'slipClip'; id: string; sourceStart: number }
  /** DAW-C6: copies a clip to a new id at `start` (same track unless `trackId` is given). */
  | { op: 'duplicateClip'; id: string; newId: string; start: number; trackId?: string }
  /** DAW-C6: clip gain as data (nondestructive). */
  | { op: 'setClipGain'; id: string; gainDb: number }
  /** Switches how the clip follows tempo changes. The clip never moves: `start` (samples) is kept in both directions; the beat position is derived from the tempo map at the time of a later tempo change. */
  | { op: 'setClipAnchor'; id: string; anchor: AnchorMode }
  /**
   * DAW-C6: fade lengths as data (nondestructive). Refused when the fades would be longer than the clip.
   * Optional shapes (Labs crossfade): when omitted, existing clip shapes are left unchanged.
   */
  | { op: 'setClipFades'; id: string; fadeIn: number; fadeOut: number; fadeInShape?: FadeCurve; fadeOutShape?: FadeCurve }
  /** MX-3: sets the clip's gain envelope (points relative to the clip start), or removes it with `points: null`. */
  | { op: 'setClipEnvelope'; id: string; points: Array<{ at: number; db: number }> | null }
  /**
   * DAW-E9: points the clip at its stretched (derived) audio with the stretch settings, or back at the original (`stretch: null`).
   * Start, gain and anchor stay; fades and gain envelope scale to the new length. `source` is added when new (see clipStretch.ts).
   */
  | { op: 'setClipStretch'; id: string; media: MediaRef; sourceStart: number; length: number; stretch: ClipStretch | null; source?: MusicSource }
  /**
   * R12b: points the clip at its offline-processed (derived) audio with the process history, or back at the original (`offline: null`).
   * Same shape as `setClipStretch` (see clipOffline.ts); refused on a stretched clip.
   */
  | { op: 'setClipOffline'; id: string; media: MediaRef; sourceStart: number; length: number; offline: ClipOffline | null; source?: MusicSource }
  /** 1.6.14: per-track record-safe lock (refuses arming while true). */
  | { op: 'setRecordSafe'; id: string; safe: boolean }
  /** 1.6.14: threshold-triggered record with pre-roll; `null` clears the settings. */
  | { op: 'setRecordOnSignal'; id: string; settings: RecordOnSignalSettings | null }
  /** 1.6.14: marks a track inactive (not played or rendered, all settings kept) or active again. Bulk = a `batch` of these. */
  | { op: 'setTrackInactive'; id: string; inactive: boolean }
  /** DAW-D12b cp1: adds a drum pattern (its id must be new). Patterns are data until converted to a MIDI clip. */
  | { op: 'addDrumPattern'; id: string; length: number; stepTicks: number }
  /** DAW-D12b cp1: adds a row (kick, snare, ...) with every step off. */
  | { op: 'addDrumRow'; patternId: string; row: { id: string; name: string; pitch: number } }
  /** DAW-D12b cp1: changes one step's on flag, velocity, probability or ratchet. Bad values are refused. */
  | { op: 'setDrumStep'; patternId: string; rowId: string; index: number; patch: DrumStepPatch }
  /** DAW-D12b cp2: adds a data-only drum track (type "drum"); its MIDI clips hold the converted patterns. */
  | { op: 'addDrumTrack'; id: string; name: string }
  /** DAW-D12b cp2: one undo step: a MIDI clip on a drum track holding one cycle of the pattern (`drumPatternEvents`, same seed). */
  /** DAW-D14: `repeat` (1 to DRUM_CLIP_REPEAT_MAX, default 1) holds that many consecutive cycles in the one clip. */
  | { op: 'drumPatternToMidiClip'; patternId: string; trackId: string; clipId: string; startTick: number; cycle?: number; repeat?: number }
  /** DAW-D14b: reads a one-cycle MIDI clip on a drum track back onto a pattern (steps on + velocity only; probability and ratchet are not recovered). */
  | { op: 'midiClipToDrumPattern'; patternId: string; clipId: string }
  /** DAW-D14b: one undo step: merges contiguous clips of the same pattern on a drum track. */
  | { op: 'consolidateDrumClips'; trackId: string }
  /** DAW-D14c: moves a MIDI clip on the tick grid (optionally to another track of a compatible kind). Notes and drum link fields are kept; the source pattern is not touched. */
  | { op: 'moveMidiClip'; id: string; startTick: number; trackId?: string }
  /** DAW-D14d: copies a MIDI clip (notes and drum link fields) under a new id at a tick, optionally on another compatible track. */
  | { op: 'duplicateMidiClip'; id: string; newId: string; startTick: number; trackId?: string }
  /** DAW-C6: several commands as one user action (one undo step). Applied in order; any refusal refuses the whole batch. Batches do not nest. */
  /** SE-5: automation point add/set/move/remove (see automationOps.ts); one undo step each. */
  | AutomationCommand
  | { op: 'batch'; label: string; commands: MusicCommand[] }

export type MusicResult = { ok: true; section: MusicSection } | { ok: false; reason: string }

/** The label shown for the undo step. */
export function commandLabel(c: MusicCommand): string {
  switch (c.op) {
    case 'setInstrument': return c.instrument ? 'Change instrument' : 'Remove instrument'
    case 'setInserts': return c.label ?? 'Change inserts'
    case 'setPluginSlots': return c.label ?? 'Change plugins'
    case 'setSpaces': return c.label ?? 'Change spaces'
    case 'setVcas': return c.label ?? 'Change VCA'
    case 'setMacros': return c.label ?? 'Change macros'
    case 'setModulation': return c.label ?? 'Change modulation'
    case 'setVisualModulation': return c.label ?? 'Change picture modulation'
    case 'setExprBindings': return c.label ?? 'Change expression'
    case 'setMixSnapshots': return c.label || 'Change mix snapshots'
    case 'addMarker': return c.kind === 'memory' ? 'Add memory location' : 'Add marker'
    case 'renameMarker': return 'Rename location'
    case 'removeMarker': return 'Remove location'
    case 'setClipEnvelope': return c.points === null ? 'Remove clip gain envelope' : 'Edit clip gain envelope'
    case 'setClipStretch': return c.stretch === null ? 'Reset stretch and pitch' : 'Stretch and pitch clip'
    case 'setClipOffline': return c.offline === null ? 'Reset offline processes' : 'Process clip offline'
    case 'setDrumStep': return drumStepLabel(c.patch)
    case 'batch': return c.label
    case 'automationAddPoint':
    case 'automationSetPoint':
    case 'automationMovePoint':
    case 'automationRemovePoint': return automationCommandLabel(c)
    default: return COMMAND_LABELS[c.op]
  }
}

/** Fixed undo names; the commands whose name depends on their payload are in `commandLabel`. */
const COMMAND_LABELS: Record<Exclude<MusicCommand['op'], 'setInstrument' | 'setInserts' | 'setPluginSlots' | 'setSpaces' | 'setVcas' | 'setMacros' | 'setModulation' | 'setVisualModulation' | 'setExprBindings' | 'setMixSnapshots' | 'addMarker' | 'renameMarker' | 'removeMarker' | 'setClipEnvelope' | 'setClipStretch' | 'setDrumStep' | 'batch' | AutomationCommand['op']>, string> = {
  setClipOffline: 'Process clip offline',
  addMidiTrack: 'Add MIDI track',
  removeEmptyMidiTrack: 'Remove empty MIDI track',
  midi: 'Edit MIDI clip',
  addTrack: 'Add track',
  removeTrack: 'Remove track',
  renameTrack: 'Rename track',
  reorderTrack: 'Move track',
  setTrack: 'Change track',
  setFrozen: 'Freeze track',
  setMaster: 'Change master',
  setPanLaw: 'Change pan law',
  setMasterFormat: 'Change master format',
  setSurroundPan: 'Change surround pan',
  setObjectAudio: 'Change objects',
  setAdr: 'Change ADR cues',
  setPostCueSheet: 'Change cue sheet',
  setPictureChange: 'Change picture changes',
  setSpectral: 'Change spectral repair',
  conformDialogue: 'Conform dialogue',
  addClip: 'Add clip',
  moveClip: 'Move clip',
  trimClip: 'Trim clip',
  removeClip: 'Remove clip',
  setTempo: 'Set tempo',
  setTimeSig: 'Set time signature',
  setParent: 'Move to folder',
  setSend: 'Change send',
  removeSend: 'Remove send',
  setOutput: 'Change output',
  setInstrumentOutput: 'Link instrument output',
  setRack: 'Change rack',
  setMidiFx: 'Change MIDI FX',
  setExpressionMap: 'Change expression map',
  setLauncher: 'Change clip launcher',
  setRecordSafe: 'Change record-safe',
  setRecordOnSignal: 'Change record-on-signal',
  setTrackInactive: 'Change track active state',
  setLoop: 'Change loop range',
  setPunch: 'Change punch range',
  addTakes: 'Add takes',
  setComp: 'Set comp',
  clearComp: 'Clear comp',
  splitClip: 'Split clip',
  slipClip: 'Slip clip',
  duplicateClip: 'Duplicate clip',
  setClipGain: 'Change clip gain',
  setClipAnchor: 'Change clip anchor',
  setClipFades: 'Change clip fades',
  addDrumPattern: 'Add drum pattern',
  addDrumRow: 'Add drum row',
  addDrumTrack: 'Add drum track',
  drumPatternToMidiClip: 'Convert drum pattern to MIDI clip',
  midiClipToDrumPattern: 'Read MIDI clip into drum pattern',
  consolidateDrumClips: 'Consolidate drum clips',
  moveMidiClip: 'Move MIDI clip',
  duplicateMidiClip: 'Duplicate MIDI clip',
}

/** DAW-D12b cp1: the undo name of a step edit (keyboard names: Space toggles, R ratchet, P probability, Shift+arrows velocity). */
function drumStepLabel(patch: DrumStepPatch): string {
  if (patch.on !== undefined) return 'Toggle drum step'
  if (patch.ratchet !== undefined) return 'Set drum step ratchet'
  if (patch.probability !== undefined) return 'Set drum step probability'
  if (patch.velocity !== undefined) return 'Set drum step velocity'
  return 'Change drum step'
}

type Refusal = { ok: false; reason: string }
/** MX-1c: the icon ids a strip can carry (the labels and glyphs live in `musicUi.ts`). */
const TRACK_ICON_IDS: readonly string[] = ['mic', 'guitar', 'keys', 'drums', 'bass', 'vocal', 'synth', 'fx', 'speaker', 'note']
const no = (reason: string): Refusal => ({ ok: false, reason })

/** Why music commands cannot run on this stored value (null: they can, including when it is absent: the first command creates the section). */
export function musicEditBlock(raw: unknown): string | null {
  const r = readMusic(raw)
  return r.status === 'ok' || r.status === 'absent' ? null : r.status === 'corrupt' || r.status === 'opaque' || r.status === 'newer' ? r.notice : null
}

/**
 * Applies one command to the stored music value. Pure: the input is never changed (new objects are made by
 * spreading, so keys this build doesn't know survive). The result is validated before it is returned.
 */
export function applyMusicCommand(raw: unknown, cmd: MusicCommand): MusicResult {
  const read = readMusic(raw)
  if (read.status !== 'ok' && read.status !== 'absent') return no(read.notice)
  const s: MusicSection = read.status === 'ok' ? read.section : emptyMusicSection()
  const next = run(s, cmd)
  if (!('tracks' in next)) return next as Refusal
  const section = next as MusicSection
  try {
    validateSection(section)
  } catch (e) {
    if (e instanceof Invalid) return no(e.message)
    throw e
  }
  return { ok: true, section }
}

const findTrack = (s: MusicSection, id: string): MusicTrack | undefined => s.tracks.find((t) => t.id === id)
const unsupported = (t: { type: string }): string => `${t.type} tracks are not supported yet`
const mapTrack = (s: MusicSection, id: string, f: (t: MusicTrack) => MusicTrack): MusicSection => ({ ...s, tracks: s.tracks.map((t) => (t.id === id ? f(t) : t)) })

/** MX-1b2: the setTrack fields a locked strip refuses (colour, icon and the lock itself stay editable). */
const LOCKED_REFUSES = ['gainDb', 'pan', 'mute', 'solo', 'soloSafe', 'invert', 'inputTrimDb'] as const

/** The refusal for a command that would change the mix of a locked strip, or null when the command may proceed. */
function lockRefusal(s: MusicSection, cmd: MusicCommand): Refusal | null {
  let id: string | undefined
  if (cmd.op === 'setTrack') id = LOCKED_REFUSES.some((k) => cmd[k] !== undefined) ? cmd.id : undefined
  else if (cmd.op === 'setSend' || cmd.op === 'removeSend') id = cmd.trackId
  else if (cmd.op === 'setOutput' || cmd.op === 'setSurroundPan') id = cmd.id
  else if (cmd.op === 'setClipEnvelope' || cmd.op === 'setClipAnchor') id = locate(s, cmd.id)?.track.id // MX-3b: the envelope is a level edit; the anchor decides whether later tempo edits move the clip
  else if (cmd.op === 'automationAddPoint' || cmd.op === 'automationSetPoint' || cmd.op === 'automationMovePoint' || cmd.op === 'automationRemovePoint') id = automationCommandTarget(s, cmd) ?? undefined
  const t = id === undefined ? undefined : findTrack(s, id)
  return t?.locked === true ? no(`${t.name} is locked. Unlock the strip to change it.`) : null
}

/** DAW-D12b cp1: drum pattern commands. Each one returns a new list; the caller's section is never changed. */
type DrumCommand = Extract<MusicCommand, { op: 'addDrumPattern' | 'addDrumRow' | 'setDrumStep' | 'addDrumTrack' | 'drumPatternToMidiClip' | 'midiClipToDrumPattern' | 'consolidateDrumClips' }>
function runDrum(s: MusicSection, cmd: DrumCommand): MusicSection | Refusal {
  const list = s.drumPatterns ?? []
  try {
    if (cmd.op === 'addDrumPattern') {
      if (list.some((p) => p.id === cmd.id)) return no('a drum pattern with this id exists')
      if (list.length >= DRUM_LIMITS.patterns) return no(`a project holds at most ${DRUM_LIMITS.patterns} drum patterns`)
      return { ...s, drumPatterns: [...list, validateDrumPattern(createDrumPattern(cmd.id, cmd.length, cmd.stepTicks))] }
    }
    if (cmd.op === 'addDrumTrack') {
      if (findTrack(s, cmd.id)) return no('a track with this id exists')
      if (s.tracks.length >= MUSIC_CAPS.tracks) return no(`a project holds at most ${MUSIC_CAPS.tracks} tracks`)
      return { ...s, tracks: [...s.tracks, { id: cmd.id, type: 'drum', name: cmd.name, gainDb: 0, pan: 0, mute: false, solo: false }] }
    }
    if (cmd.op === 'consolidateDrumClips') {
      const track = findTrack(s, cmd.trackId)
      if (!track || track.type !== 'drum') return no('choose a drum track')
      const clips = consolidateDrumClipList(s.midi?.clips ?? [], cmd.trackId)
      if (!clips || !s.midi) return no('no adjacent drum clips of the same pattern to consolidate')
      return { ...s, midi: validateMidiData({ ...s.midi, clips }) }
    }
    const target = list.find((p) => p.id === cmd.patternId)
    if (!target) return no('no such drum pattern')
    if (cmd.op === 'midiClipToDrumPattern') {
      const clip = s.midi?.clips.find((c) => c.id === cmd.clipId)
      if (!clip) return no('no such MIDI clip')
      const track = findTrack(s, clip.trackId)
      if (!track || track.type !== 'drum') return no('the clip is not on a drum track')
      const next = drumPatternFromMidiClip(target, clip)
      return { ...s, drumPatterns: list.map((p) => (p.id === cmd.patternId ? next : p)) }
    }
    if (cmd.op === 'drumPatternToMidiClip') {
      const track = findTrack(s, cmd.trackId)
      if (!track || track.type !== 'drum') return no('choose a drum track for the clip')
      if (s.midi?.clips.some((c) => c.id === cmd.clipId)) return no('a MIDI clip with this id exists')
      const cycle = cmd.cycle ?? 0
      const body = drumPatternMidiNotes(target, { seed: drumPlaybackSeed(s, target.id), cycle, repeat: cmd.repeat ?? 1 })
      if (body.notes.length === 0) return no('the pattern has no hits to convert')
      const clip = { id: cmd.clipId, trackId: cmd.trackId, startTick: cmd.startTick, lengthTicks: body.lengthTicks, notes: body.notes, events: [], drumPatternId: target.id, drumCycle: cycle, drumRepeat: cmd.repeat ?? 1 }
      return { ...s, midi: applyMidiCommand(s.midi, { op: 'putClip', clip }) }
    }
    const next = cmd.op === 'addDrumRow' ? addDrumRow(target, cmd.row) : setDrumStep(target, cmd.rowId, cmd.index, cmd.patch)
    return { ...s, drumPatterns: list.map((p) => (p.id === cmd.patternId ? next : p)) }
  } catch (e) {
    return no((e as Error).message)
  }
}

/** DAW-D12b cp2: the seed a pattern plays with: project seed + pattern id (the same for conversion and playback). */
export function drumPlaybackSeed(s: { drumSeed?: unknown }, patternId: string): string {
  return `${typeof s.drumSeed === 'string' ? s.drumSeed : '0'}|${patternId}`
}

type MidiOpsCommand = Extract<MusicCommand, { op: 'addMidiTrack' | 'removeEmptyMidiTrack' | 'midi' | 'moveMidiClip' | 'duplicateMidiClip' }>
function runMidiOps(s: MusicSection, cmd: MidiOpsCommand): MusicSection | Refusal {
  if (cmd.op === 'addMidiTrack') {
    if (findTrack(s, cmd.id)) return no('a track with this id exists')
    if (s.tracks.length >= MUSIC_CAPS.tracks) return no(`a project holds at most ${MUSIC_CAPS.tracks} tracks`)
    return { ...s, tracks: [...s.tracks, { id: cmd.id, type: 'midi', name: cmd.name, gainDb: 0, pan: 0, mute: false, solo: false }] }
  }
  if (cmd.op === 'removeEmptyMidiTrack') {
    const track = findTrack(s, cmd.id)
    if (!track || track.type !== 'midi') return no('no such MIDI track')
    if (track.clips?.length || s.midi?.clips.some(c => c.trackId === cmd.id) || s.takeLanes?.some(l => l.trackId === cmd.id) || s.comps?.some(c => c.trackId === cmd.id)) return no('remove the MIDI track content explicitly first')
    return { ...s, tracks: s.tracks.filter(t => t.id !== cmd.id).map(t => unlinkTrack(t, cmd.id)) }
  }
  if (cmd.op === 'midi') {
    try { return { ...s, midi: applyMidiCommand(s.midi, cmd.command) } }
    catch (e) { return no((e as Error).message) }
  }
  if (cmd.op === 'moveMidiClip') {
    const clip = s.midi?.clips.find((c) => c.id === cmd.id)
    if (!clip) return no('no such MIDI clip')
    const target = findTrack(s, cmd.trackId ?? clip.trackId)
    if (!target) return no('no such track')
    if (clip.drumPatternId !== undefined && target.type !== 'drum') return no('a drum clip can only sit on a drum track')
    if (clip.drumPatternId === undefined && target.type !== 'midi') return no('a MIDI clip can only sit on a MIDI track')
    if (!Number.isSafeInteger(cmd.startTick) || cmd.startTick < 0 || cmd.startTick + clip.lengthTicks > MAX_TICKS) return no('the clip would end past the project limit')
    try { return { ...s, midi: applyMidiCommand(s.midi, { op: 'putClip', clip: { ...clip, trackId: target.id, startTick: cmd.startTick } }) } }
    catch (e) { return no((e as Error).message) }
  }
  const clip = s.midi?.clips.find((c) => c.id === cmd.id)
  if (!clip) return no('no such MIDI clip')
  if (s.midi?.clips.some((c) => c.id === cmd.newId)) return no('a MIDI clip with this id exists')
  const target = findTrack(s, cmd.trackId ?? clip.trackId)
  if (!target) return no('no such track')
  if (clip.drumPatternId !== undefined && target.type !== 'drum') return no('a drum clip can only sit on a drum track')
  if (clip.drumPatternId === undefined && target.type !== 'midi') return no('a MIDI clip can only sit on a MIDI track')
  if (!Number.isSafeInteger(cmd.startTick) || cmd.startTick < 0 || cmd.startTick + clip.lengthTicks > MAX_TICKS) return no('the clip would end past the project limit')
  try { return { ...s, midi: applyMidiCommand(s.midi, { op: 'putClip', clip: { ...clip, id: cmd.newId, trackId: target.id, startTick: cmd.startTick } }) } }
  catch (e) { return no((e as Error).message) }
}

type TrackOpsCommand = Extract<MusicCommand, { op: 'addTrack' | 'removeTrack' | 'renameTrack' | 'reorderTrack' | 'setFrozen' | 'setTrack' | 'setInstrument' }>

function runTrackStructure(s: MusicSection, cmd: Extract<TrackOpsCommand, { op: 'addTrack' | 'removeTrack' | 'renameTrack' | 'reorderTrack' | 'setFrozen' | 'setInstrument' }>): MusicSection | Refusal {
  if (cmd.op === 'addTrack') {
    const type = cmd.type ?? 'audio'
    if (!(TRACK_TYPES as readonly string[]).includes(type)) return no(`unknown track type ${type}`)
    if (!MIX_TRACK_TYPES.includes(type)) return no(unsupported({ type }))
    if (findTrack(s, cmd.id)) return no('a track with this id exists')
    if (s.tracks.length >= MUSIC_CAPS.tracks) return no(`a project holds at most ${MUSIC_CAPS.tracks} tracks`)
    const base = { id: cmd.id, type, name: cmd.name, gainDb: 0, pan: 0, mute: false, solo: false, ...(type === 'aux' ? { soloSafe: true as const } : {}) }
    return { ...s, tracks: [...s.tracks, type === 'audio' ? { ...base, clips: [] } : base] }
  }
  if (cmd.op === 'removeTrack') {
    const t = findTrack(s, cmd.id)
    if (!t) return no('no such track')
    if (!MIX_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
    // Members of a removed folder or bus go to the top level; sends to a removed return are dropped.
    const next: MusicSection = { ...s, tracks: s.tracks.filter((x) => x.id !== cmd.id).map((x) => unlinkTrack(x, cmd.id)) }
    // REVIEW-1.6.6: take lanes, their takes and comps of the removed track go with it (else validation refused the removal).
    if (s.takeLanes?.some((l) => l.trackId === cmd.id)) {
      const gone = new Set(s.takeLanes.filter((l) => l.trackId === cmd.id).flatMap((l) => l.takeIds))
      const kept = s.takeLanes.filter((l) => l.trackId !== cmd.id)
      const shared = new Set(kept.flatMap((l) => l.takeIds))
      next.takeLanes = kept
      next.takes = (s.takes ?? []).filter((k) => !gone.has(k.id) || shared.has(k.id))
    }
    if (s.comps?.some((c) => c.trackId === cmd.id)) next.comps = s.comps.filter((c) => c.trackId !== cmd.id)
    return next
  }
  if (cmd.op === 'renameTrack') {
    const t = findTrack(s, cmd.id)
    if (!t) return no('no such track')
    if (!MIX_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
    return mapTrack(s, cmd.id, (x) => ({ ...x, name: cmd.name }))
  }
  if (cmd.op === 'reorderTrack') {
    const from = s.tracks.findIndex((t) => t.id === cmd.id)
    if (from < 0) return no('no such track')
    if (!isInt(cmd.to) || cmd.to < 0 || cmd.to >= s.tracks.length) return no('position out of range')
    const tracks = s.tracks.slice()
    const [t] = tracks.splice(from, 1)
    tracks.splice(cmd.to, 0, t)
    return { ...s, tracks }
  }
  if (cmd.op === 'setFrozen') {
    const t = findTrack(s, cmd.id)
    if (!t) return no('no such track')
    if (!INSTRUMENT_HOST_TRACK_TYPES.includes(t.type)) return no('only instrument tracks can be frozen')
    if (cmd.frozen === null) {
      const { frozen: _f, ...rest } = t
      return mapTrack(s, cmd.id, () => rest as MusicTrack)
    }
    const f = cmd.frozen
    if (typeof f?.audioTrackId !== 'string' || typeof f.clipId !== 'string') return no('frozen needs an audio track and clip id')
    return mapTrack(s, cmd.id, (x) => ({ ...x, frozen: { audioTrackId: f.audioTrackId, clipId: f.clipId } }))
  }
  if (cmd.op === 'setInstrument') {
    const t = findTrack(s, cmd.id)
    if (!t) return no('no such track')
    if (!INSTRUMENT_HOST_TRACK_TYPES.includes(t.type)) return no(`${t.type} tracks cannot have an instrument`)
    // DAW-D10b cp3: optional `sources` registers audio sources a sampler plan names (no clip is added to the timeline).
    const known = s.sources ?? []
    const fresh = (cmd.sources ?? []).filter((n, i, a) => !known.some((x) => x.id === n.id) && a.findIndex((y) => y.id === n.id) === i)
    const base: MusicSection = fresh.length ? { ...s, sources: [...known, ...fresh] } : s
    return mapTrack(base, cmd.id, (x) => {
      const { instrument: _old, ...rest } = x
      return cmd.instrument === null ? rest : { ...rest, instrument: { ...cmd.instrument } }
    })
  }
  return no('unsupported track command')
}

function runTrackMix(s: MusicSection, cmd: Extract<TrackOpsCommand, { op: 'setTrack' }>): MusicSection | Refusal {
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  const { op: _op, id: _id, ...changes } = cmd
  const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined))
  // Instrument tracks (MIDI): mute/solo (Freeze track mutes one) and, DAW-D18b, the strip's fader, pan and lock (the graph already
  // applies a MIDI track's gainDb/pan to the built-in instrument). Trim, sends, output, invert stay audio-side.
  const muteOnly = INSTRUMENT_HOST_TRACK_TYPES.includes(t.type) && Object.keys(defined).every((k) => INSTRUMENT_STRIP_FIELDS.includes(k))
  if (muteOnly && cmd.gainDb !== undefined && !isDb(cmd.gainDb)) return no('gain out of range')
  if (muteOnly && cmd.pan !== undefined && !(typeof cmd.pan === 'number' && Number.isFinite(cmd.pan) && cmd.pan >= -1 && cmd.pan <= 1)) return no('pan out of range')
  if (!MIX_TRACK_TYPES.includes(t.type) && !muteOnly) return no(unsupported(t))
  // MX-1c: colour and icon are validated; null clears them.
  if (typeof cmd.color === 'string' && !/^#[0-9a-fA-F]{6}$/.test(cmd.color)) return no('colour must be #rrggbb')
  if (typeof cmd.icon === 'string' && !TRACK_ICON_IDS.includes(cmd.icon)) return no('unknown track icon')
  if (cmd.inputTrimDb !== undefined && !isTrimDb(cmd.inputTrimDb)) return no('input trim out of range (-24 to +24 dB)')
  const { color: _c, icon: _i, inputTrimDb: _t, locked: _l, note: _nt, soloSafe: _ss, ...plain } = defined
  return mapTrack(s, cmd.id, (x) => {
    const out: MusicTrack = { ...x, ...plain }
    // A note is cleaned and capped here; empty removes it. The refusal text never repeats the note.
    if (cmd.note !== undefined) {
      const clean = sanitiseNote(cmd.note)
      if (clean) out.note = clean
      else delete out.note
    }
    // `locked` is stored only while true.
    if (cmd.locked === false) delete out.locked
    else if (cmd.locked === true) out.locked = true
    // Solo-safe: store the boolean; returns default on (see isTrackSoloSafe) so false is the meaningful opt-out.
    if (cmd.soloSafe !== undefined) out.soloSafe = cmd.soloSafe
    // 0 dB is the default and is not stored.
    if (cmd.inputTrimDb === 0) delete out.inputTrimDb
    else if (cmd.inputTrimDb !== undefined) out.inputTrimDb = cmd.inputTrimDb
    if (cmd.color === null) delete out.color
    else if (cmd.color !== undefined) out.color = cmd.color
    if (cmd.icon === null) delete out.icon
    else if (cmd.icon !== undefined) out.icon = cmd.icon
    return out
  })
}

function runTrackOps(s: MusicSection, cmd: TrackOpsCommand): MusicSection | Refusal {
  switch (cmd.op) {
    case 'addTrack':
    case 'removeTrack':
    case 'renameTrack':
    case 'reorderTrack':
    case 'setFrozen':
    case 'setInstrument':
      return runTrackStructure(s, cmd)
    case 'setTrack':
      return runTrackMix(s, cmd)
  }
}

/** DAW-G2: highest output bus a linked channel may play (the instrument's main bus 0 is its own track). */
export const MAX_INSTRUMENT_OUTPUT_BUS = 7
function runInstrumentOutput(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setInstrumentOutput' }>): MusicSection | Refusal {
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (t.type !== 'aux') return no('only an aux channel can play an instrument output')
  if (cmd.output === null) {
    const { instrumentOutput: _gone, ...rest } = t
    return mapTrack(s, cmd.id, () => rest as MusicTrack)
  }
  const { track, bus } = cmd.output
  const inst = findTrack(s, track)
  if (!inst || !INSTRUMENT_HOST_TRACK_TYPES.includes(inst.type)) return no('choose an instrument track')
  if (!isInt(bus) || bus < 1 || bus > MAX_INSTRUMENT_OUTPUT_BUS) return no('instrument output out of range')
  if (s.tracks.some((x) => x.id !== cmd.id && x.instrumentOutput?.track === track && x.instrumentOutput.bus === bus)) return no('this instrument output already has a channel')
  return mapTrack(s, cmd.id, (x) => ({ ...x, instrumentOutput: { track, bus } }))
}

/** MX-racks: a rack lives on the track beside (never inside) `instrument`; layers may only name this track's own plugin slots. */
function runSetRack(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setRack' }>): MusicSection | Refusal {
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (cmd.rack === null) {
    if (t.rack === undefined) return s
    const { rack: _gone, ...rest } = t
    return mapTrack(s, cmd.id, () => rest as MusicTrack)
  }
  if (!INSTRUMENT_HOST_TRACK_TYPES.includes(t.type) && t.type !== 'audio') return no(`${t.type} tracks cannot hold a rack`)
  const slotIds = Array.isArray(t.pluginSlots) ? (t.pluginSlots as unknown[]).flatMap((x) => (isObj(x) && typeof x.id === 'string' ? [x.id] : [])) : []
  const p = rackProblem(cmd.rack, slotIds)
  if (p) return no(p)
  const rack = structuredClone(cmd.rack)
  return mapTrack(s, cmd.id, (x) => ({ ...x, rack }))
}

/** MX-midi-fx: the chain lives on the track beside (never inside) `instrument`; only note-playing tracks hold one. */
function runSetMidiFx(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setMidiFx' }>): MusicSection | Refusal {
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (cmd.midiFx === null) {
    if (t.midiFx === undefined) return s
    const { midiFx: _gone, ...rest } = t
    return mapTrack(s, cmd.id, () => rest as MusicTrack)
  }
  if (!INSTRUMENT_HOST_TRACK_TYPES.includes(t.type) && t.type !== 'midi') return no(`${t.type} tracks cannot hold MIDI FX`)
  const p = midiFxProblem(cmd.midiFx)
  if (p) return no(p)
  const midiFx = structuredClone(cmd.midiFx)
  return mapTrack(s, cmd.id, (x) => ({ ...x, midiFx }))
}

/** MX-expression-maps: the map lives on the track beside (never inside) `instrument`; only note-playing tracks hold one. */
function runSetExpressionMap(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setExpressionMap' }>): MusicSection | Refusal {
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (cmd.expressionMap === null) {
    if (t.expressionMap === undefined) return s
    const { expressionMap: _gone, ...rest } = t
    return mapTrack(s, cmd.id, () => rest as MusicTrack)
  }
  if (!INSTRUMENT_HOST_TRACK_TYPES.includes(t.type) && t.type !== 'midi') return no(`${t.type} tracks cannot hold an expression map`)
  const p = expressionMapProblem(cmd.expressionMap)
  if (p) return no(p)
  const expressionMap = structuredClone(cmd.expressionMap)
  return mapTrack(s, cmd.id, (x) => ({ ...x, expressionMap }))
}

/** MX-clip-launcher: a slot's clip must be a clip of the slot's own track (a dangling id later is silence, but is never created here). */
function runSetLauncher(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setLauncher' }>): MusicSection | Refusal {
  if (cmd.launcher === null) {
    if (s.launcher === undefined) return s
    const { launcher: _gone, ...rest } = s
    return rest as MusicSection
  }
  const p = launcherProblem(cmd.launcher)
  if (p) return no(p)
  for (const slot of (cmd.launcher as { slots: Array<{ trackId: string; clipRef: string }> }).slots) {
    const t = findTrack(s, slot.trackId)
    if (!t) return no('a slot names a track that does not exist')
    if (!t.clips?.some((c) => c.id === slot.clipRef)) return no('a slot names a clip that is not on its track')
  }
  return { ...s, launcher: structuredClone(cmd.launcher) }
}

type RoutingOpsCommand =Extract<MusicCommand, { op: 'setParent' | 'setSend' | 'removeSend' | 'setOutput' }>
function runRoutingOps(s: MusicSection, cmd: RoutingOpsCommand): MusicSection | Refusal {
  if (cmd.op === 'setParent') {
    const t = findTrack(s, cmd.id)
    if (!t) return no('no such track')
    if (!MIX_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
    if (cmd.parent !== null) {
      const p = findTrack(s, cmd.parent)
      if (!p || !MIX_PARENT_TYPES.includes(p.type)) return no('a track can only go in a folder or group bus')
      if (cmd.parent === cmd.id || mixAncestors(s, cmd.parent).includes(cmd.id)) return no('a folder cannot hold itself')
    }
    return mapTrack(s, cmd.id, (x) => ({ ...x, parent: cmd.parent }))
  }
  if (cmd.op === 'setSend') {
    const t = findTrack(s, cmd.trackId)
    if (!t) return no('no such track')
    if (!SEND_TRACK_TYPES.includes(t.type)) return no(`${t.type} tracks cannot send`)
    const target = findTrack(s, cmd.send.to)
    if (!target || target.type !== 'aux') return no('a send goes to an aux return')
    if (!isDb(cmd.send.level)) return no('send level out of range')
    if (feedsReach(s, cmd.send.to, t.id) || feedsReachWithKeys(s, cmd.send.to, t.id)) return no('that send would make a loop')
    const sends = t.sends ?? []
    const exists = sends.some((x) => x.id === cmd.send.id)
    if (!exists && sends.length >= MUSIC_CAPS.sendsPerTrack) return no(`a track holds at most ${MUSIC_CAPS.sendsPerTrack} sends`)
    const next = exists ? sends.map((x) => (x.id === cmd.send.id ? { ...x, ...cmd.send } : x)) : [...sends, { ...cmd.send }]
    return mapTrack(s, t.id, (x) => ({ ...x, sends: next }))
  }
  if (cmd.op === 'removeSend') {
    const t = findTrack(s, cmd.trackId)
    if (!t) return no('no such track')
    if (!(t.sends ?? []).some((x) => x.id === cmd.sendId)) return no('no such send')
    return mapTrack(s, t.id, (x) => ({ ...x, sends: (x.sends ?? []).filter((y) => y.id !== cmd.sendId) }))
  }
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (!OUTPUT_TRACK_TYPES.includes(t.type)) return no(`${t.type} tracks have no output`)
  if (cmd.to !== MASTER_OUTPUT) {
    const target = findTrack(s, cmd.to)
    if (!target || !OUTPUT_TARGET_TYPES.includes(target.type)) return no('an output goes to master, a group bus or an aux return')
    if (cmd.to === cmd.id || outputChain(s, cmd.to).includes(cmd.id) || feedsReach(s, cmd.to, cmd.id) || feedsReachWithKeys(s, cmd.to, cmd.id)) return no('that output would make a loop')
  }
  let matrix: RoutingMatrix
  try {
    matrix = parseRoutingMatrix(cmd.matrix ?? defaultRouting(defaultLayout(), defaultLayout()))
  } catch (e) {
    if (e instanceof ChannelLayoutError) return no(e.message)
    throw e
  }
  return mapTrack(s, t.id, (x) => ({ ...x, output: { ...x.output, to: cmd.to, matrix } }))
}

/** DAW-E4: hosted-plugin slots (see `plugins/pluginState.ts`). Effects on mixer tracks and master; instruments on instrument tracks. */
function runPluginSlots(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setPluginSlots' }>): MusicSection | Refusal {
  const isMaster = cmd.target === '@master'
  const t = isMaster ? undefined : findTrack(s, cmd.target)
  if (!isMaster && !t) return no('no such track')
  const stored = isMaster ? s.master.pluginSlots : t!.pluginSlots
  const p = chainEditProblem(cmd.slots, stored)
  if (p) return no(p)
  for (const x of cmd.slots) {
    const r = readSlot(x)
    if (r.status !== 'ok') continue
    const cat = r.slot.plugin.category
    if (cat === 'instrument' && (isMaster || t!.type !== 'instrument')) return no('an instrument plugin needs an instrument track')
    if (cat === 'effect' && !isMaster && !MIX_TRACK_TYPES.includes(t!.type)) return no(unsupported(t!))
  }
  const list = JSON.parse(JSON.stringify(cmd.slots)) as unknown[]
  const put = <T extends Record<string, unknown>>(o: T): T => {
    const { pluginSlots: _old, ...rest } = o
    return (list.length ? { ...rest, pluginSlots: list } : rest) as T
  }
  const next: MusicSection = isMaster ? { ...s, master: put(s.master) } : mapTrack(s, t!.id, (x) => put(x))
  if (sectionStateBytes(next) > PLUGIN_STATE_CAPS.totalStateBytes) return no('the plugin settings of this project would be larger than 128 MB')
  return next
}

/**
 * A `setInserts` that sets or changes a sidechain key (`keyFrom`) on an insert is checked (keyFromProblem); a key carried
 * unchanged from the stored chain is kept as it is, even when it no longer plays (data is never dropped by an unrelated edit).
 */
function newKeyProblem(s: MusicSection, target: string, inserts: readonly MusicInsert[]): string | null {
  const before = target === '@master' ? s.master.inserts ?? [] : findTrack(s, target)?.inserts ?? []
  for (const x of inserts) {
    if (x.keyFrom === undefined) continue
    const old = before.find((y) => y.id === x.id)
    if (old && old.keyFrom === x.keyFrom && old.type === x.type) continue
    if (typeof x.keyFrom !== 'string') return 'bad key source'
    const p = keyFromProblem(s, target, x.type, x.keyFrom)
    if (p) return p
  }
  return null
}

function runSetInserts(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setInserts' }>): MusicSection | Refusal {
  const p = chainProblem(cmd.inserts)
  if (p) return no(p)
  const k = newKeyProblem(s, cmd.target, cmd.inserts)
  if (k) return no(k)
  const list = cmd.inserts.map((x) => ({ ...x, params: x.params.slice() }))
  const known = s.sources ?? []
  const fresh = (cmd.sources ?? []).filter((n, i, a) => !known.some((x) => x.id === n.id) && a.findIndex((y) => y.id === n.id) === i)
  const base: MusicSection = fresh.length ? { ...s, sources: [...known, ...fresh] } : s
  if (cmd.target === '@master') return { ...base, master: { ...base.master, inserts: list } }
  const t = findTrack(base, cmd.target)
  if (!t) return no('no such track')
  if (!MIX_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
  return mapTrack(base, t.id, (x) => ({ ...x, inserts: list }))
}

function runSetTempo(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setTempo' }>): MusicSection | Refusal {
  if (cmd.ramp !== undefined && typeof cmd.ramp !== 'boolean') return no('tempo ramp must be true or false')
  const ramp = cmd.ramp ?? s.tempoMap.find((e) => e.tick === cmd.tick)?.ramp ?? false
  const ev: TempoEvent = ramp ? { tick: cmd.tick, bpm: cmd.bpm, ramp: true } : { tick: cmd.tick, bpm: cmd.bpm }
  const tempoMap = s.tempoMap.filter((e) => e.tick !== cmd.tick).concat(ev).sort((a, b) => a.tick - b.tick)
  // Musical clips keep their tick position (their sample start moves); absolute clips keep their samples.
  // One snapshot-producing command, so a single undo restores tempo and clip positions together.
  let before: TempoMap
  let after: TempoMap
  try {
    before = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
    after = new TempoMap({ tempo: tempoMap, sig: s.timeSigMap }, s.sampleRate)
  } catch (e) {
    return no(`tempo: ${(e as Error).message}`)
  }
  const tracks = s.tracks.map((t) => {
    if (!t.clips?.some((c) => c.anchor === 'musical')) return t
    return { ...t, clips: t.clips.map((c) => (c.anchor === 'musical' ? { ...c, start: locateAfterTempoChange(before, after, c.start, 'musical').sample } : c)) }
  })
  return { ...s, tempoMap, tracks }
}

type TransportOpsCommand = Extract<MusicCommand, { op: 'setLoop' | 'setPunch' | 'setInserts' | 'setMaster' | 'setPanLaw' | 'setTempo' | 'setTimeSig' | 'addMarker' | 'renameMarker' | 'removeMarker' }>
function runTransportOps(s: MusicSection, cmd: TransportOpsCommand): MusicSection | Refusal {
  if (cmd.op === 'setLoop') {
    if (cmd.range === null) {
      const { loop: _loop, ...rest } = s
      return rest
    }
    return { ...s, loop: { ...cmd.range } }
  }
  if (cmd.op === 'setPunch') {
    if (cmd.range === null) {
      const { punch: _punch, ...rest } = s
      return rest
    }
    return { ...s, punch: { ...cmd.range } }
  }
  if (cmd.op === 'setInserts') return runSetInserts(s, cmd)
  if (cmd.op === 'setMaster') {
    if (!isDb(cmd.gainDb)) return no('master gain out of range')
    return { ...s, master: { ...s.master, gainDb: cmd.gainDb } }
  }
  if (cmd.op === 'setPanLaw') {
    if (!(PAN_LAWS_DB as readonly unknown[]).includes(cmd.panLawDb)) return no('pan law must be 0, -3, -4.5 or -6 dB')
    const { panLawDb: _old, ...master } = s.master
    return { ...s, master: cmd.panLawDb === DEFAULT_PAN_LAW_DB ? master : { ...master, panLawDb: cmd.panLawDb } }
  }
  if (cmd.op === 'setTempo') return runSetTempo(s, cmd)
  if (cmd.op === 'setTimeSig') {
    const timeSigMap = s.timeSigMap.filter((e) => e.bar !== cmd.bar).concat({ bar: cmd.bar, num: cmd.num, den: cmd.den }).sort((a, b) => a.bar - b.bar)
    return { ...s, timeSigMap }
  }
  if (cmd.op === 'addMarker') {
    if (s.markers.some((m) => m.id === cmd.id)) return no('a marker with this id exists')
    if (!isSample(cmd.sample) || !isName(cmd.name)) return no('a marker is invalid')
    if (cmd.kind !== undefined && cmd.kind !== 'marker' && cmd.kind !== 'memory') return no('marker kind must be marker or memory')
    if (s.markers.length >= MUSIC_CAPS.markers) return no(`a project holds at most ${MUSIC_CAPS.markers} markers`)
    return { ...s, markers: [...s.markers, { id: cmd.id, sample: cmd.sample, name: cmd.name, ...(cmd.kind ? { kind: cmd.kind } : {}) }] }
  }
  if (cmd.op === 'renameMarker') {
    if (!s.markers.some((m) => m.id === cmd.id)) return no('no such marker')
    if (!isName(cmd.name)) return no('a marker name is invalid')
    return { ...s, markers: s.markers.map((m) => (m.id === cmd.id ? { ...m, name: cmd.name } : m)) }
  }
  if (cmd.op === 'removeMarker') {
    if (!s.markers.some((m) => m.id === cmd.id)) return no('no such marker')
    return { ...s, markers: s.markers.filter((m) => m.id !== cmd.id) }
  }
  return no(`unsupported transport op: ${String((cmd as { op?: unknown }).op)}`)
}

type ClipOpsCommand = Extract<MusicCommand, { op: 'addClip' | 'moveClip' | 'trimClip' | 'removeClip' | 'splitClip' | 'slipClip' | 'duplicateClip' | 'setClipGain' | 'setClipAnchor' | 'setClipFades' | 'setClipEnvelope' }>

type ClipGeometryCommand = Extract<ClipOpsCommand, { op: 'addClip' | 'moveClip' | 'trimClip' | 'removeClip' | 'splitClip' | 'slipClip' | 'duplicateClip' }>

function runClipPlace(s: MusicSection, cmd: Extract<ClipGeometryCommand, { op: 'addClip' | 'moveClip' | 'removeClip' | 'duplicateClip' }>): MusicSection | Refusal {
  if (cmd.op === 'addClip') {
    const t = findTrack(s, cmd.trackId)
    if (!t) return no('no such track')
    if (!EDITABLE_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
    if (allClips(s).some((c) => c.id === cmd.clip.id)) return no('a clip with this id exists')
    const c = cmd.clip
    const known = s.sources ?? []
    const addSource = cmd.source !== undefined && !known.some((x) => x.id === cmd.source!.id)
    if (c.media.kind === 'music' && !known.some((x) => x.id === c.media.id) && !(addSource && cmd.source!.id === c.media.id)) return no('that audio source is not in the project')
    const withSource: MusicSection = addSource ? { ...s, sources: [...known, cmd.source!] } : s
    const clip: MusicClip ={ id: c.id, media: { kind: c.media.kind, id: c.media.id }, sourceStart: c.sourceStart ?? 0, length: c.length, start: c.start, anchor: c.anchor ?? 'musical', gainDb: c.gainDb ?? 0, fadeIn: c.fadeIn ?? 0, fadeOut: c.fadeOut ?? 0 }
    return mapTrack(withSource, cmd.trackId, (x) => ({ ...x, clips: [...(x.clips ?? []), clip] }))
  }
  if (cmd.op === 'moveClip') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    const dest = cmd.trackId ? findTrack(s, cmd.trackId) : at.track
    if (!dest) return no('no such track')
    if (!EDITABLE_TRACK_TYPES.includes(dest.type)) return no(unsupported(dest))
    const moved = { ...at.clip, start: cmd.start }
    return {
      ...s,
      tracks: s.tracks.map((t) => {
        if (t.id === at.track.id && t.id === dest.id) return { ...t, clips: (t.clips ?? []).map((c) => (c.id === cmd.id ? moved : c)) }
        if (t.id === at.track.id) return { ...t, clips: (t.clips ?? []).filter((c) => c.id !== cmd.id) }
        if (t.id === dest.id) return { ...t, clips: [...(t.clips ?? []), moved] }
        return t
      })
    }
  }
  if (cmd.op === 'removeClip') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    return mapTrack(s, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).filter((c) => c.id !== cmd.id) }))
  }
  if (cmd.op === 'duplicateClip') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    if (allClips(s).some((x) => x.id === cmd.newId)) return no('a clip with this id exists')
    const dest = cmd.trackId ? findTrack(s, cmd.trackId) : at.track
    if (!dest) return no('no such track')
    if (!EDITABLE_TRACK_TYPES.includes(dest.type)) return no(unsupported(dest))
    if (!isInt(cmd.start)) return no('start out of range')
    const copy: MusicClip = { ...at.clip, id: cmd.newId, start: cmd.start }
    return mapTrack(s, dest.id, (t) => ({ ...t, clips: [...(t.clips ?? []), copy] }))
  }
  return no('unsupported clip command')
}

function runClipShape(s: MusicSection, cmd: Extract<ClipGeometryCommand, { op: 'trimClip' | 'splitClip' | 'slipClip' }>): MusicSection | Refusal {
  if (cmd.op === 'trimClip') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    const fadeIn = Math.min(at.clip.fadeIn, cmd.length)
    const fadeOut = Math.min(at.clip.fadeOut, cmd.length - fadeIn)
    // MX-3: the envelope follows the sound: re-based to the new start and cut to the new length.
    const { gainEnv: _env, ...plain } = at.clip
    const keep = sliceEnvelope(readEnvelope(at.clip.gainEnv, at.clip.length), cmd.start - at.clip.start, cmd.start - at.clip.start + cmd.length)
    const hadEnv = at.clip.gainEnv !== undefined
    return mapTrack(s, at.track.id, (t) => ({
      ...t,
      clips: (t.clips ?? []).map((c) => {
        if (c.id !== cmd.id) return c
        if (!hadEnv) return { ...c, sourceStart: cmd.sourceStart, length: cmd.length, start: cmd.start, fadeIn, fadeOut }
        // A hand-edited (unreadable) envelope is kept untouched rather than silently dropped; a readable one is re-based.
        return { ...plain, ...(keep ? { gainEnv: keep } : readEnvelope(at.clip.gainEnv, at.clip.length) ? {} : { gainEnv: at.clip.gainEnv }), sourceStart: cmd.sourceStart, length: cmd.length, start: cmd.start, fadeIn, fadeOut }
      })
    }))
  }
  if (cmd.op === 'splitClip') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    const c = at.clip
    if (allClips(s).some((x) => x.id === cmd.newId)) return no('a clip with this id exists')
    if (!isInt(cmd.at)) return no('split point out of range')
    const left = cmd.at - c.start
    if (left <= 0 || left >= c.length) return no('split point is not inside the clip')
    const right = c.length - left
    const env = readEnvelope(c.gainEnv, c.length)
    const { gainEnv: _env, ...plain } = c
    const withEnv = (e: EnvPoint[] | undefined): { gainEnv?: EnvPoint[] } => (e ? { gainEnv: e } : {})
    const leftClip: MusicClip = { ...plain, ...withEnv(sliceEnvelope(env, 0, left)), length: left, fadeIn: Math.min(c.fadeIn, left), fadeOut: 0 }
    const rightClip: MusicClip = { ...plain, ...withEnv(sliceEnvelope(env, left, c.length)), id: cmd.newId, start: cmd.at, sourceStart: c.sourceStart + left, length: right, fadeIn: 0, fadeOut: Math.min(c.fadeOut, right) }
    return mapTrack(s, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).flatMap((x) => (x.id === cmd.id ? [leftClip, rightClip] : [x])) }))
  }
  if (cmd.op === 'slipClip') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    if (!isInt(cmd.sourceStart) || cmd.sourceStart < 0) return no('source offset out of range')
    return mapTrack(s, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).map((x) => (x.id === cmd.id ? { ...x, sourceStart: cmd.sourceStart } : x)) }))
  }
  return no('unsupported clip command')
}

function runClipGeometry(s: MusicSection, cmd: ClipGeometryCommand): MusicSection | Refusal {
  switch (cmd.op) {
    case 'addClip':
    case 'moveClip':
    case 'removeClip':
    case 'duplicateClip':
      return runClipPlace(s, cmd)
    case 'trimClip':
    case 'splitClip':
    case 'slipClip':
      return runClipShape(s, cmd)
  }
}

function runClipProperties(s: MusicSection, cmd: Extract<ClipOpsCommand, { op: 'setClipGain' | 'setClipAnchor' | 'setClipFades' | 'setClipEnvelope' }>): MusicSection | Refusal {
  if (cmd.op === 'setClipAnchor') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    if (cmd.anchor !== 'musical' && cmd.anchor !== 'absolute') return no('anchor must be musical or absolute')
    return mapTrack(s, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).map((x) => (x.id === cmd.id ? { ...x, anchor: cmd.anchor } : x)) }))
  }
  if (cmd.op === 'setClipGain') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    if (!isDb(cmd.gainDb)) return no('clip gain out of range')
    return mapTrack(s, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).map((x) => (x.id === cmd.id ? { ...x, gainDb: cmd.gainDb } : x)) }))
  }
  if (cmd.op === 'setClipFades') {
    const at = locate(s, cmd.id)
    if (!at) return no('no such clip')
    if (!isInt(cmd.fadeIn) || !isInt(cmd.fadeOut) || cmd.fadeIn < 0 || cmd.fadeOut < 0) return no('fade length out of range')
    if (cmd.fadeIn + cmd.fadeOut > at.clip.length) return no('fades are longer than the clip')
    if (cmd.fadeInShape !== undefined && cmd.fadeInShape !== 'linear' && cmd.fadeInShape !== 'equalPower') {
      return no('fadeInShape must be linear or equalPower')
    }
    if (cmd.fadeOutShape !== undefined && cmd.fadeOutShape !== 'linear' && cmd.fadeOutShape !== 'equalPower') {
      return no('fadeOutShape must be linear or equalPower')
    }
    return mapTrack(s, at.track.id, (t) => ({
      ...t,
      clips: (t.clips ?? []).map((x) => {
        if (x.id !== cmd.id) return x
        const next: MusicClip = { ...x, fadeIn: cmd.fadeIn, fadeOut: cmd.fadeOut }
        if (cmd.fadeInShape !== undefined) next.fadeInShape = cmd.fadeInShape
        if (cmd.fadeOutShape !== undefined) next.fadeOutShape = cmd.fadeOutShape
        return next
      })
    }))
  }
  const at = locate(s, cmd.id)
  if (!at) return no('no such clip')
  if (cmd.points !== null) {
    const bad = checkEnvelope(cmd.points, at.clip.length)
    if (bad) return no(bad)
  }
  return mapTrack(s, at.track.id, (t) => ({
    ...t,
    clips: (t.clips ?? []).map((x) => {
      if (x.id !== cmd.id) return x
      const { gainEnv: _old, ...rest } = x
      return cmd.points === null ? rest : { ...rest, gainEnv: cmd.points.map((p) => ({ at: p.at, db: p.db })) }
    })
  }))
}

function runClipOps(s: MusicSection, cmd: ClipOpsCommand): MusicSection | Refusal {
  switch (cmd.op) {
    case 'addClip':
    case 'moveClip':
    case 'trimClip':
    case 'removeClip':
    case 'splitClip':
    case 'slipClip':
    case 'duplicateClip':
      return runClipGeometry(s, cmd)
    case 'setClipGain':
    case 'setClipAnchor':
    case 'setClipFades':
    case 'setClipEnvelope':
      return runClipProperties(s, cmd)
  }
}

/** DAW-E9: swaps the clip's audio for its stretched render (or back to the original); the section validation checks the result. */
function runClipStretch(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setClipStretch' }>): MusicSection | Refusal {
  const at = locate(s, cmd.id)
  if (!at) return no('no such clip')
  if (!EDITABLE_TRACK_TYPES.includes(at.track.type)) return no(unsupported(at.track))
  if (!isSample(cmd.sourceStart) || !isSample(cmd.length) || cmd.length < 1) return no('clip range out of range')
  if (cmd.stretch !== null) {
    const p = clipStretchProblem(cmd.stretch)
    if (p) return no(p)
  }
  const known = s.sources ?? []
  const addSource = cmd.source !== undefined && !known.some((x) => x.id === cmd.source!.id)
  if (cmd.source !== undefined && cmd.source.id !== cmd.media.id) return no('the new audio does not match the clip')
  if (cmd.media.kind === 'music' && !known.some((x) => x.id === cmd.media.id) && !addSource) return no('that audio source is not in the project')
  const withSource: MusicSection = addSource ? { ...s, sources: [...known, cmd.source!] } : s
  const { stretch: _old, gainEnv: _env, ...plain } = at.clip
  const shape = scaleClipShape(at.clip, cmd.length)
  const clip: MusicClip = { ...plain, ...shape, media: { kind: cmd.media.kind, id: cmd.media.id }, sourceStart: cmd.sourceStart, length: cmd.length, ...(cmd.stretch ? { stretch: cmd.stretch } : {}) }
  return mapTrack(withSource, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).map((c) => (c.id === cmd.id ? clip : c)) }))
}

/** R12b: swaps the clip's audio for its offline-processed render (or back to the original); same rules as `runClipStretch`. */
/** 1.6.14: inactive flag only; every other field of the track is left untouched so reactivating restores it exactly. */
function runTrackInactive(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setTrackInactive' }>): MusicSection | Refusal {
  if (!findTrack(s, cmd.id)) return no('no such track')
  if (typeof cmd.inactive !== 'boolean') return no('inactive must be true or false')
  return mapTrack(s, cmd.id, (x) => {
    if (cmd.inactive) return { ...x, inactive: true }
    const { inactive: _gone, ...rest } = x
    return rest as MusicTrack
  })
}
/** 1.6.14: record-safe lock and record-on-signal settings (one undo each). */
function runRecordSafe(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setRecordSafe' | 'setRecordOnSignal' }>): MusicSection | Refusal {
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (t.type !== 'audio') return no('Record-safe applies to audio tracks only.')
  if (cmd.op === 'setRecordSafe') {
    if (typeof cmd.safe !== 'boolean') return no('record-safe must be true or false')
    if (cmd.safe) return mapTrack(s, cmd.id, (x) => ({ ...x, recordSafe: true }))
    return mapTrack(s, cmd.id, (x) => {
      const { recordSafe: _gone, ...rest } = x
      return rest as MusicTrack
    })
  }
  if (cmd.settings === null) {
    return mapTrack(s, cmd.id, (x) => {
      const { recordOnSignal: _gone, ...rest } = x
      return rest as MusicTrack
    })
  }
  const p = recordOnSignalProblem(cmd.settings)
  if (p) return no(p)
  return mapTrack(s, cmd.id, (x) => ({ ...x, recordOnSignal: { ...cmd.settings! } }))
}

function runClipOffline(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setClipOffline' }>): MusicSection | Refusal {
  const at = locate(s, cmd.id)
  if (!at) return no('no such clip')
  if (!EDITABLE_TRACK_TYPES.includes(at.track.type)) return no(unsupported(at.track))
  if (at.clip.stretch !== undefined) return no('reset the stretch before processing this clip offline')
  if (!isSample(cmd.sourceStart) || !isSample(cmd.length) || cmd.length < 1) return no('clip range out of range')
  if (cmd.offline !== null) {
    const p = clipOfflineProblem(cmd.offline)
    if (p) return no(p)
  }
  const known = s.sources ?? []
  const addSource = cmd.source !== undefined && !known.some((x) => x.id === cmd.source!.id)
  if (cmd.source !== undefined && cmd.source.id !== cmd.media.id) return no('the new audio does not match the clip')
  if (cmd.media.kind === 'music' && !known.some((x) => x.id === cmd.media.id) && !addSource) return no('that audio source is not in the project')
  const withSource: MusicSection = addSource ? { ...s, sources: [...known, cmd.source!] } : s
  const { offline: _old, gainEnv: _env, ...plain } = at.clip
  const shape = scaleClipShape(at.clip, cmd.length)
  const clip: MusicClip = { ...plain, ...shape, media: { kind: cmd.media.kind, id: cmd.media.id }, sourceStart: cmd.sourceStart, length: cmd.length, ...(cmd.offline ? { offline: cmd.offline } : {}) }
  return mapTrack(withSource, at.track.id, (t) => ({ ...t, clips: (t.clips ?? []).map((c) => (c.id === cmd.id ? clip : c)) }))
}

type CompOpsCommand = Extract<MusicCommand, { op: 'addTakes' | 'setComp' | 'clearComp' }>
function runCompOps(s: MusicSection, cmd: CompOpsCommand): MusicSection | Refusal {
  if (cmd.op === 'addTakes') {
    const t = findTrack(s, cmd.trackId)
    if (!t) return no('no such track')
    if (!EDITABLE_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
    if (cmd.takes.length === 0) return no('no takes to add')
    const lanes = s.takeLanes ?? []
    const lane = lanes.find((l) => l.id === cmd.laneId)
    if (lane && lane.trackId !== cmd.trackId) return no('that take lane belongs to another track')
    const ids = cmd.takes.map((n) => n.id)
    const takeLanes = lane
      ? lanes.map((l) => (l.id === cmd.laneId ? { ...l, takeIds: [...l.takeIds, ...ids] } : l))
      : [...lanes, { id: cmd.laneId, trackId: cmd.trackId, takeIds: ids }]
    return { ...s, takes: [...(s.takes ?? []), ...cmd.takes.map(toTake)], takeLanes }
  }
  if (cmd.op === 'setComp') {
    const t = findTrack(s, cmd.trackId)
    if (!t) return no('no such track')
    if (!EDITABLE_TRACK_TYPES.includes(t.type)) return no(unsupported(t))
    let regions: CompRegion[]
    try {
      regions = compRegions(s.takes ?? [], cmd.picks)
    } catch (e) {
      if (e instanceof CompError) return no(e.message)
      throw e
    }
    const comps = s.comps ?? []
    const old = comps.find((c) => c.id === cmd.id)
    const comp: Comp = { ...old, id: cmd.id, trackId: cmd.trackId, regions, fadeLength: cmd.fadeLength, fadeCurve: cmd.fadeCurve }
    return { ...s, comps: old ? comps.map((c) => (c.id === cmd.id ? comp : c)) : [...comps, comp] }
  }
  if (!findTrack(s, cmd.trackId)) return no('no such track')
  if (!s.comps?.some((c) => c.trackId === cmd.trackId)) return no('this track has no comp')
  const comps = s.comps.filter((c) => c.trackId !== cmd.trackId)
  const { comps: _old, ...rest } = s
  return comps.length ? { ...rest, comps } : rest
}

const isMusicSection = (r: MusicSection | Refusal): r is MusicSection => 'tracks' in r

/** Upper bound on stored presets, so a runaway caller cannot grow the project without limit. */
const SPACES_MAX = 512

function runSetSpaces(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setSpaces' }>): MusicSection | Refusal {
  if (!Array.isArray(cmd.spaces)) return no('spaces must be a list')
  if (cmd.spaces.length > SPACES_MAX) return no(`at most ${SPACES_MAX} spaces`)
  const known = s.sources ?? []
  const fresh = (cmd.sources ?? []).filter((n, i, a) => !known.some((x) => x.id === n.id) && a.findIndex((y) => y.id === n.id) === i)
  const base: MusicSection = fresh.length ? { ...s, sources: [...known, ...fresh] } : s
  if (cmd.spaces.length === 0) {
    const { spaces: _old, ...rest } = base
    return rest as MusicSection
  }
  return { ...base, spaces: cmd.spaces.map((p) => (typeof p === 'object' && p !== null ? structuredClone(p) : p)) }
}

function runSetVcas(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setVcas' }>): MusicSection | Refusal {
  const p = vcaListProblem(cmd.vcas, new Set(s.tracks.map((t) => t.id)))
  if (p) return no(p)
  if (cmd.vcas.length === 0) {
    const { vcas: _old, ...rest } = s
    return rest as MusicSection
  }
  return { ...s, vcas: structuredClone(cmd.vcas) }
}

function runSetMacros(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setMacros' }>): MusicSection | Refusal {
  const p = macroListProblem(cmd.macros)
  if (p) return no(p)
  if (cmd.macros.length === 0) {
    const { macros: _old, ...rest } = s
    return rest as MusicSection
  }
  return { ...s, macros: structuredClone(cmd.macros) }
}

function runSetModulation(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setModulation' }>): MusicSection | Refusal {
  const p = modulationListProblem(cmd.modulators)
  if (p) return no(p)
  if (cmd.modulators.length === 0) {
    const { modulators: _old, ...rest } = s
    return rest as MusicSection
  }
  return { ...s, modulators: structuredClone(cmd.modulators) }
}

function runSetVisualModulation(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setVisualModulation' }>): MusicSection | Refusal {
  const p = visualModulationProblem(cmd.bindings)
  if (p) return no(p)
  if (cmd.bindings.length === 0) {
    const { visualModulation: _old, ...rest } = s as MusicSection & { visualModulation?: unknown }
    return rest as MusicSection
  }
  return { ...s, visualModulation: structuredClone(cmd.bindings) } as MusicSection
}

function runSetExprBindings(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setExprBindings' }>): MusicSection | Refusal {
  const p = exprBindingsProblem(cmd.bindings)
  if (p) return no(p)
  if (cmd.bindings.length === 0) {
    const { exprBindings: _old, ...rest } = s as MusicSection & { exprBindings?: unknown }
    return rest as MusicSection
  }
  return { ...s, exprBindings: structuredClone(cmd.bindings) } as MusicSection
}

function runSetMixSnapshots(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setMixSnapshots' }>): MusicSection | Refusal {
  if (cmd.store === null) {
    const { mixSnapshots: _old, ...rest } = s
    return rest as MusicSection
  }
  const p = mixSnapshotStoreProblem(cmd.store)
  if (p) return no(p)
  return { ...s, mixSnapshots: structuredClone(cmd.store) }
}

/** Nested batch runner (batches do not nest; first refusal aborts the whole batch). */
function runBatch(s: MusicSection, cmd: Extract<MusicCommand, { op: 'batch' }>): MusicSection | Refusal {
  return runMusicBatchCommands(s, cmd.commands, run, isMusicSection, no)
}

/** R12b surround commands: master format and a track's panner. */
function runSurround(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setMasterFormat' | 'setSurroundPan' }>): MusicSection | Refusal {
  if (cmd.op === 'setMasterFormat') {
    if (cmd.format !== null && !isSurroundPanFormat(cmd.format)) return no('master format must be lcr, 5.1, 7.1 or 7.1.4')
    const { format: _old, ...master } = s.master
    return { ...s, master: cmd.format === null ? master : { ...master, format: cmd.format } }
  }
  const t = findTrack(s, cmd.id)
  if (!t) return no('no such track')
  if (!OUTPUT_TRACK_TYPES.includes(t.type)) return no(`${t.type} tracks have no surround panner`)
  let pan: SurroundPan
  try {
    // Invalid stored data is replaced by the defaults + this edit (the engine already plays it at the default).
    let prev: SurroundPan
    try { prev = t.surroundPan !== undefined ? parseSurroundPan(t.surroundPan) : { ...DEFAULT_SURROUND_PAN } } catch { prev = { ...DEFAULT_SURROUND_PAN } }
    pan = parseSurroundPan({ ...prev, ...cmd.pan })
  } catch (e) {
    return no(e instanceof SurroundPanError ? e.message : 'surround pan is invalid')
  }
  return mapTrack(s, t.id, (x) => ({ ...x, surroundPan: pan }))
}

/** IMM-objects: replaces the whole object/bed section (one undo step). null or an empty section removes the key. */
function runSetObjectAudio(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setObjectAudio' }>): MusicSection | Refusal {
  const { objectAudio: _old, ...rest } = s
  if (cmd.objectAudio === null) return s.objectAudio === undefined ? s : (rest as MusicSection)
  let next: ObjectAudioSection
  try { next = parseObjectAudio(cmd.objectAudio) } catch (e) { return no(e instanceof ObjectAudioError ? e.message : 'object audio is invalid') }
  const ids = new Set(s.tracks.map((t) => t.id))
  for (const x of [...next.objects, ...next.beds]) if (!ids.has(x.trackId)) return no(`${x.name}: no such track`)
  return isEmptyObjectAudio(next) ? (rest as MusicSection) : { ...s, objectAudio: next }
}

/** POST-ADR: replaces the whole ADR cue list. Cues may only reference takes the section holds. */
function runSetAdr(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setAdr' }>): MusicSection | Refusal {
  const { adr: _old, ...rest } = s
  if (cmd.adr === null) return s.adr === undefined ? s : (rest as MusicSection)
  let next: AdrSection
  try { next = parseAdr(cmd.adr) } catch (e) { return no(e instanceof AdrError ? e.message : 'ADR cues are invalid') }
  const takeIds = new Set((s.takes ?? []).map((t) => t.id))
  for (const c of next.cues) for (const t of c.takeIds ?? []) if (!takeIds.has(t)) return no(`cue ${c.id}: no such take`)
  return isEmptyAdr(next) ? (rest as MusicSection) : { ...s, adr: next }
}

/** POST-delivery: replaces the post cue sheet. */
function runSetPostCueSheet(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setPostCueSheet' }>): MusicSection | Refusal {
  const { postCueSheet: _old, ...rest } = s
  if (cmd.postCueSheet === null) return s.postCueSheet === undefined ? s : (rest as MusicSection)
  let next: PostCueSheet
  try { next = parsePostCueSheet(cmd.postCueSheet) } catch (e) { return no(e instanceof PostCueError ? e.message : 'The cue sheet is invalid') }
  return next.cues.length === 0 && !next.title ? (rest as MusicSection) : { ...s, postCueSheet: next }
}

/** POST-conform: replaces the picture-change map. */
function runSetPictureChange(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setPictureChange' }>): MusicSection | Refusal {
  const { pictureChange: _old, ...rest } = s
  if (cmd.pictureChange === null) return s.pictureChange === undefined ? s : (rest as MusicSection)
  let next: PictureChangeMap
  try { next = parsePictureChangeMap(cmd.pictureChange) } catch (e) { return no(e instanceof DialogueConformError ? e.message : 'The picture changes are invalid') }
  return isEmptyPictureChangeMap(next) ? (rest as MusicSection) : { ...s, pictureChange: next }
}

/** POST-spectral: replaces the spectral repair recipes; recipes must point at existing clips. */
function runSetSpectral(s: MusicSection, cmd: Extract<MusicCommand, { op: 'setSpectral' }>): MusicSection | Refusal {
  const { spectral: _old, ...rest } = s
  if (cmd.spectral === null) return s.spectral === undefined ? s : (rest as MusicSection)
  let next: SpectralSection
  try { next = parseSpectral(cmd.spectral) } catch (e) { return no(e instanceof SpectralRepairError ? e.message : 'The spectral repair is invalid') }
  for (const r of next.recipes) {
    const track = s.tracks.find((t) => t.id === r.trackId)
    if (!track || !(track.clips ?? []).some((c) => c.id === r.clipId)) return no('A spectral repair points at a clip that is not in the project.')
  }
  return isEmptySpectral(next) ? (rest as MusicSection) : { ...s, spectral: next }
}

/** POST-conform: moves/trims clips per a previewed plan and removes the map (so it cannot be applied twice); one undo restores both. */
function runConformDialogue(s: MusicSection, cmd: Extract<MusicCommand, { op: 'conformDialogue' }>): MusicSection | Refusal {
  if (!Array.isArray(cmd.moves) || cmd.moves.length === 0 || cmd.moves.length > MUSIC_CAPS.clips) return no('There is nothing to conform.')
  let tracks: MusicTrack[]
  try { tracks = applyDialogueConform(s.tracks, cmd.moves) } catch (e) { return no(e instanceof DialogueConformError ? e.message : 'The conform plan is invalid') }
  const { pictureChange: _old, ...rest } = s
  return { ...(rest as MusicSection), tracks }
}

/** Family dispatch for one unlocked command (the prior `run` switch, split for complexity). */
function dispatchMusicCommand(s: MusicSection, cmd: MusicCommand): MusicSection | Refusal {
  if (cmd.op === 'setMasterFormat' || cmd.op === 'setSurroundPan') return runSurround(s, cmd)
  if (cmd.op === 'setObjectAudio') return runSetObjectAudio(s, cmd)
  if (cmd.op === 'setAdr') return runSetAdr(s, cmd)
  if (cmd.op === 'setPostCueSheet') return runSetPostCueSheet(s, cmd)
  if (cmd.op === 'setPictureChange') return runSetPictureChange(s, cmd)
  if (cmd.op === 'setSpectral') return runSetSpectral(s, cmd)
  if (cmd.op === 'conformDialogue') return runConformDialogue(s, cmd)
  const family = musicOpFamily(cmd.op)
  if (family === 'midi') return runMidiOps(s, cmd as MidiOpsCommand)
  if (family === 'drum') return runDrum(s, cmd as DrumCommand)
  if (family === 'track') return runTrackOps(s, cmd as TrackOpsCommand)
  if (family === 'routing') return runRoutingOps(s, cmd as RoutingOpsCommand)
  if (family === 'instrumentOutput') return runInstrumentOutput(s, cmd as Extract<MusicCommand, { op: 'setInstrumentOutput' }>)
  if (family === 'rack') return runSetRack(s, cmd as Extract<MusicCommand, { op: 'setRack' }>)
  if (family === 'midiFx') return runSetMidiFx(s, cmd as Extract<MusicCommand, { op: 'setMidiFx' }>)
  if (family === 'expressionMap') return runSetExpressionMap(s, cmd as Extract<MusicCommand, { op: 'setExpressionMap' }>)
  if (family === 'launcher') return runSetLauncher(s, cmd as Extract<MusicCommand, { op: 'setLauncher' }>)
  if (family === 'transport') return runTransportOps(s, cmd as TransportOpsCommand)
  if (family === 'pluginSlots') return runPluginSlots(s, cmd as Extract<MusicCommand, { op: 'setPluginSlots' }>)
  if (family === 'spaces') return runSetSpaces(s, cmd as Extract<MusicCommand, { op: 'setSpaces' }>)
  if (family === 'vcas') return cmd.op === 'setMacros' ? runSetMacros(s, cmd) : runSetVcas(s, cmd as Extract<MusicCommand, { op: 'setVcas' }>)
  if (family === 'modulation') {
    if (cmd.op === 'setExprBindings') return runSetExprBindings(s, cmd)
    return cmd.op === 'setVisualModulation' ? runSetVisualModulation(s, cmd) : runSetModulation(s, cmd as Extract<MusicCommand, { op: 'setModulation' }>)
  }
  if (family === 'mixSnapshots') return runSetMixSnapshots(s, cmd as Extract<MusicCommand, { op: 'setMixSnapshots' }>)
  if (family === 'clip') return runClipOps(s, cmd as ClipOpsCommand)
  if (family === 'clipStretch') return runClipStretch(s, cmd as Extract<MusicCommand, { op: 'setClipStretch' }>)
  if (family === 'clipOffline') return runClipOffline(s, cmd as Extract<MusicCommand, { op: 'setClipOffline' }>)
  if (family === 'recordSafe') return runRecordSafe(s, cmd as Extract<MusicCommand, { op: 'setRecordSafe' | 'setRecordOnSignal' }>)
  if (family === 'inactive') return runTrackInactive(s, cmd as Extract<MusicCommand, { op: 'setTrackInactive' }>)
  if (family === 'comp') return runCompOps(s, cmd as CompOpsCommand)
  if (family === 'automation') return wrapAutomationRunResult(runAutomation(s, cmd as AutomationCommand), no)
  if (family === 'batch') return runBatch(s, cmd as Extract<MusicCommand, { op: 'batch' }>)
  return no(`unsupported music op: ${String((cmd as { op?: unknown }).op)}`)
}

function run(s: MusicSection, cmd: MusicCommand): MusicSection | Refusal {
  const locked = lockRefusal(s, cmd)
  if (locked) return locked
  return dispatchMusicCommand(s, cmd)
}

/** DAW-C7: the folder/group ancestors of a track, nearest first. Capped, so a corrupt loop cannot hang. */
export function mixAncestors(s: MusicSection, id: string): string[] {
  const out: string[] = []
  let cur = findTrack(s, id)?.parent
  while (typeof cur === 'string' && out.length <= s.tracks.length) {
    out.push(cur)
    cur = findTrack(s, cur)?.parent
  }
  return out
}

/** DAW-C13: the tracks a signal passes after `id`, following outputs, ending before master (capped, so a corrupt loop cannot hang). */
export function outputChain(s: MusicSection, id: string): string[] {
  const out: string[] = []
  let cur = findTrack(s, id)?.output?.to
  while (typeof cur === 'string' && cur !== MASTER_OUTPUT && out.length <= s.tracks.length) {
    out.push(cur)
    cur = findTrack(s, cur)?.output?.to
  }
  return out
}

/** DAW-CARRY-2: the tracks a track feeds directly: its output target (not master) and the aux returns it sends to. */
export function feedTargets(t: { output?: { to?: unknown }; sends?: Array<{ to?: unknown }> }): string[] {
  const out: string[] = []
  const o = t.output?.to
  if (typeof o === 'string' && o !== MASTER_OUTPUT) out.push(o)
  for (const x of Array.isArray(t.sends) ? t.sends : []) if (typeof x?.to === 'string') out.push(x.to)
  return out
}

/** DAW-CARRY-2: true when the signal of `from` reaches `to` through outputs and sends (`from === to` counts). Cycle-safe. */
export function feedsReach(s: { tracks: ReadonlyArray<{ id: string; output?: { to?: unknown }; sends?: Array<{ to?: unknown }> }> }, from: string, to: string): boolean {
  const byId = new Map(s.tracks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const stack = [from]
  while (stack.length > 0) {
    const cur = stack.pop() as string
    if (cur === to) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    const t = byId.get(cur)
    if (t) stack.push(...feedTargets(t))
  }
  return false
}

/** Removes references to a track that is being removed: membership, sends and outputs (an orphaned output goes back to master). */
function unlinkTrack(x: MusicTrack, removed: string): MusicTrack {
  let y = x
  if (x.output?.to === removed) {
    const { output: _o, ...rest } = y
    y = rest as MusicTrack
  }
  if (x.parent === removed) y = { ...y, parent: null }
  if ((x.sends ?? []).some((s) => s.to === removed)) y = { ...y, sends: (x.sends ?? []).filter((s) => s.to !== removed) }
  // A compressor/gate keyed from the removed track loses its key in the same step (it then keys from its own input).
  if ((x.inserts ?? []).some((i) => i.keyFrom === removed)) {
    y = { ...y, inserts: (x.inserts ?? []).map((i) => {
      if (i.keyFrom !== removed) return i
      const { keyFrom: _k, ...rest } = i
      return rest as MusicInsert
    }) }
  }
  return y
}

const allClips = (s: MusicSection): MusicClip[] => s.tracks.flatMap((t) => (t.type === 'audio' ? (t.clips ?? []) : []))
function locate(s: MusicSection, id: string): { track: MusicTrack; clip: MusicClip } | null {
  for (const track of s.tracks) {
    if (track.type !== 'audio') continue
    const clip = track.clips?.find((c) => c.id === id)
    if (clip) return { track, clip }
  }
  return null
}
