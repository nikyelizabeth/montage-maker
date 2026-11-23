import { current, castDraft } from 'immer'
import { applyMusicCommand, commandLabel, type MusicClip, type MusicCommand, type MusicResult, type MusicSection } from '../../../shared/music/model'
import type { Project } from '../../../shared/types'
import * as store from './project'
import { musicSelection, setSelectedClips } from './musicSelection'
import { musicPlayhead } from './musicTransport'
import { readMusic } from '../../../shared/music/model'
import type { AnchorMode } from '../../../shared/music/timebase'
import { editPianoNotes, type NoteEdit } from '../../../shared/music/pianoRoll'
import type { MidiClip } from '../../../shared/music/midi'
import { transformMidiCommand, type Transform } from '../../../shared/music/noteTransforms'
import { arpeggioMidiCommand, insertChordMidiCommand, progressionMidiCommand, scaleLockMidiCommand, type ArpPattern, type ScaleName } from '../../../shared/music/scales'
import { CompError, picksWithNewPick, picksWithoutRange, type FadeCurve } from '../../../shared/music/comping'
import { editMidiControls, type ControlEdit } from '../../../shared/music/midiControllers'
import { setOutputsCommand } from '../../../shared/music/instrumentOutputs'
import { RACK_HOSTED_LIMIT, type Rack } from '../../../shared/music/rack'
import { MAX_TEMPO_EVENTS, TempoMap, type TempoEvent } from '../../../shared/music/timebase'

/**
 * Runs one music command as one step of the single project history, scope `music` (workspace-lifecycle rules 1-4).
 * Only `Project.music` is written, so video data and video steps are never touched. Returns null on success or the
 * reason it was refused (unsupported track, newer/corrupt section, bad value); a refusal changes nothing.
 */
export function musicCommand(cmd: MusicCommand, opts: { coalesce?: string; noUndo?: boolean } = {}): string | null {
  let refused: string | null = null
  // DAW-E4a2: `noUndo` = the save refresh of plugin settings only: no history step, the stored steps are kept.
  const how = opts.noUndo ? { record: false, keepHistory: true } : opts.coalesce ? { coalesce: opts.coalesce, sticky: true } : {}
  store.edit(
    commandLabel(cmd),
    (d) => {
      const r = applyMusicCommand((current(d) as Project).music, cmd)
      if (!r.ok) {
        refused = r.reason
        return
      }
      d.music = castDraft(r.section)
    },
    { scope: 'music', ...how }
  )
  return refused
}

/**
 * Labs beat mapping: replace the whole tempo map in one undo step so orphan ticks
 * from prior setTempo merges cannot remain. model.ts is outside this task's Owns;
 * this helper mirrors applyMusicCommand's section write without a new MusicCommand op.
 * Units: TempoEvent.tick (musical ticks), bpm in [MIN_BPM, MAX_BPM]. Tick 0 required.
 */
export function applyReplaceTempoMap(section: MusicSection, tempoIn: readonly TempoEvent[]): MusicResult {
  if (!Array.isArray(tempoIn) || tempoIn.length < 1 || tempoIn.length > MAX_TEMPO_EVENTS) {
    return { ok: false, reason: 'tempo map event count is out of range' }
  }
  const tempo = tempoIn.map((e) => ({ tick: e.tick, bpm: e.bpm, ...(e.ramp ? { ramp: true as const } : {}) }))
  if (!tempo.some((e) => e.tick === 0)) {
    return { ok: false, reason: 'tempo map must include an event at tick 0 (bar 1 / sample 0)' }
  }
  try {
    new TempoMap({ tempo, sig: section.timeSigMap }, section.sampleRate)
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'tempo map is invalid' }
  }
  return { ok: true, section: { ...section, tempoMap: tempo } }
}

/** One undo step ("Replace tempo map"). Null on success, else the refusal text. */
export function replaceTempoMap(tempo: readonly TempoEvent[]): string | null {
  let refused: string | null = null
  store.edit(
    'Replace tempo map',
    (d) => {
      const read = readMusic((current(d) as Project).music)
      if (read.status !== 'ok') {
        refused = read.status === 'absent' ? 'No music in this project yet.' : read.notice
        return
      }
      const r = applyReplaceTempoMap(read.section, tempo)
      if (!r.ok) {
        refused = r.reason
        return
      }
      d.music = castDraft(r.section)
    },
    { scope: 'music' }
  )
  return refused
}

/**
 * DAW-G2: makes exactly `buses` (1..7) the active extra outputs of the instrument on `trackId`: ONE undo step ("Activate
 * outputs" / "Deactivate outputs") that adds linked aux channels or removes them. Null on success (or nothing to change),
 * else the refusal.
 */
export function setInstrumentOutputs(trackId: string, buses: readonly number[]): string | null {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return read.status === 'absent' ? 'No music in this project yet.' : read.notice
  const cmd = setOutputsCommand(read.section, trackId, buses, () => `tr${crypto.randomUUID().slice(0, 10)}`)
  return cmd ? musicCommand(cmd) : null
}

/**
 * MX-racksd: sets (or, with null, removes) the rack of `trackId` as ONE undo step ("Change rack"). `coalesce` merges a drag of one
 * control into one step. Null on success, else the refusal (bad range, a layer that names no plugin slot of this track, ...).
 */
export function setTrackRack(trackId: string, rack: Rack | null, opts: { coalesce?: string } = {}): string | null {
  return musicCommand({ op: 'setRack', id: trackId, rack }, opts)
}

/** MX-midi-fx-ui: sets (or, with null, removes) the MIDI FX chain of `trackId` as ONE undo step ("Change MIDI FX"). Null on success, else the refusal. */
export function setTrackExpressionMap(trackId: string, expressionMap: unknown | null, opts: { coalesce?: string } = {}): string | null {
  return musicCommand({ op: 'setExpressionMap', id: trackId, expressionMap }, opts)
}
export function setTrackMidiFx(trackId: string, midiFx: unknown | null, opts: { coalesce?: string } = {}): string | null {
  return musicCommand({ op: 'setMidiFx', id: trackId, midiFx }, opts)
}

/** MX-clip-launcher: sets (or, with null, removes) the session launcher as ONE undo step ("Change clip launcher"). Null on success, else the refusal. */
export function setSessionLauncher(launcher: unknown | null, opts: { coalesce?: string } = {}): string | null {
  return musicCommand({ op: 'setLauncher', launcher }, opts)
}

/** The plugin slots of a track a rack layer may use, in slot order (their ids are the layers' `deviceRef`). */
export function rackSlotChoices(track: { pluginSlots?: unknown }): { id: string; name: string }[] {
  const list = Array.isArray(track.pluginSlots) ? (track.pluginSlots as unknown[]) : []
  return list.flatMap((x) => {
    if (typeof x !== 'object' || x === null) return []
    const o = x as { id?: unknown; plugin?: { name?: unknown } }
    return typeof o.id === 'string' ? [{ id: o.id, name: typeof o.plugin?.name === 'string' && o.plugin.name ? o.plugin.name : o.id }] : []
  })
}

/** A new rack: one full-range layer per plugin slot (up to the hosted limit), nothing bypassed. Null when the track has no slots. */
export function defaultRack(slotIds: readonly string[]): Rack | null {
  const ids = slotIds.slice(0, RACK_HOSTED_LIMIT)
  return ids.length ? { layers: ids.map((deviceRef, i) => ({ id: `ly${i + 1}`, deviceRef })) } : null
}

/** A layer id not used in `rack` yet. */
export function newRackLayerId(rack: Rack): string {
  const used = new Set(rack.layers.map((l) => l.id))
  for (let n = rack.layers.length + 1; ; n++) if (!used.has(`ly${n}`)) return `ly${n}`
}

/**
 * Picks a take for a timeline range of a track's comp as one `setComp` step (undo name "Set comp"). Returns null on
 * success or the refusal text (unknown take, empty/outside range, bad fade); a refusal changes nothing.
 */
export function pickTakeCommand(trackId: string, takeId: string, start: number, end: number, fade?: { length: number; curve: FadeCurve }): string | null {
  const r = readMusic(store.getState().project.music)
  if (r.status !== 'ok') return 'the music section cannot be edited'
  const old = (r.section.comps ?? []).find((c) => c.trackId === trackId)
  const fadeLength = fade?.length ?? old?.fadeLength ?? 0
  try {
    const picks = picksWithNewPick(r.section.takes ?? [], old, { takeId, start, end }, fadeLength)
    return musicCommand({ op: 'setComp', trackId, id: old?.id ?? `comp-${trackId}`, picks, fadeLength, fadeCurve: fade?.curve ?? old?.fadeCurve ?? 'linear' })
  } catch (e) {
    if (e instanceof CompError) return e.message
    throw e
  }
}

/**
 * DAW-E10: takes a range out of the comp (the track plays its own clips there again, silence if it has none) as one step
 * (undo name "Set comp"; "Clear comp" when no region is left). Null on success or the refusal text.
 */
export function unpickRangeCommand(trackId: string, start: number, end: number): string | null {
  const r = readMusic(store.getState().project.music)
  if (r.status !== 'ok') return 'the music section cannot be edited'
  const old = (r.section.comps ?? []).find((c) => c.trackId === trackId)
  if (!old) return 'this track has no comp'
  try {
    const picks = picksWithoutRange(old, start, end)
    if (picks.length === 0) return musicCommand({ op: 'clearComp', trackId })
    return musicCommand({ op: 'setComp', trackId, id: old.id, picks, fadeLength: old.fadeLength, fadeCurve: old.fadeCurve })
  } catch (e) {
    if (e instanceof CompError) return e.message
    throw e
  }
}

/** A fresh id for a clip made by Split or Duplicate (the model refuses an id that already exists). */
export const newClipId = (): string => crypto.randomUUID()

/*
 * DAW-CARRY-3b: the clip edits of the Music Inspector, one MusicCommand each (one undo step, labelled by commandLabel). Pure: the
 * caller decides what to run. Units: samples on the timeline and in the source, dB for gain. The model validates the values and
 * refuses (returns a reason through musicCommand) a split point outside the clip, bad fades, or a locked/unsupported track.
 */
/** Split the clip at a timeline sample (the playhead). The right part gets `newId`. */
export const splitClipCommand = (clip: MusicClip, at: number, newId: string): MusicCommand => ({ op: 'splitClip', id: clip.id, at, newId })
/** Copy the clip right after itself on the same track (the copy shares the source). */
export const duplicateClipCommand = (clip: MusicClip, newId: string): MusicCommand => ({ op: 'duplicateClip', id: clip.id, newId, start: clip.start + clip.length })
/** Change where in the source the clip starts (slip edit; the length and timeline position stay). */
export const slipClipCommand = (clip: MusicClip, sourceStart: number): MusicCommand => ({ op: 'slipClip', id: clip.id, sourceStart })
export const clipGainCommand = (clip: MusicClip, gainDb: number): MusicCommand => ({ op: 'setClipGain', id: clip.id, gainDb })
export const clipAnchorCommand = (clip: MusicClip, anchor: AnchorMode): MusicCommand => ({ op: 'setClipAnchor', id: clip.id, anchor })
export const clipFadesCommand = (clip: MusicClip, fadeIn: number, fadeOut: number): MusicCommand => ({ op: 'setClipFades', id: clip.id, fadeIn, fadeOut })
/** One envelope gesture = one command (undo name "Edit clip gain envelope"); null points remove the envelope. */
export const clipEnvelopeCommand = (clip: MusicClip, points: Array<{ at: number; db: number }> | null): MusicCommand => ({ op: 'setClipEnvelope', id: clip.id, points })
/** True when a timeline sample lies strictly inside the clip (the only place Split at playhead can cut it). */
export const playheadInsideClip = (clip: MusicClip, at: number): boolean => at > clip.start && at < clip.start + clip.length

export type ClipEditAction = 'split' | 'duplicate' | 'clearEnvelope'
/**
 * The arrangement's key for a clip edit (pure, no DOM): S splits at the playhead, Mod+D duplicates. Shift and Alt are not part of
 * either key, so Shift+S and Alt+Mod+D fall through to whatever else owns them.
 */
export function clipEditKeyAction(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }): ClipEditAction | null {
  if (e.altKey || e.shiftKey) return null
  const k = e.key.toLowerCase()
  if (k === 's' && !e.ctrlKey && !e.metaKey) return 'split'
  if (k === 'd' && (e.ctrlKey || e.metaKey)) return 'duplicate'
  return null
}

/**
 * Runs a clip edit on the one selected audio clip, reading the live selection, playhead and document (the Arrangement key and the
 * Command Search entry share it). Returns the reason when nothing ran, else null.
 */
export function runClipEdit(action: ClipEditAction): string | null {
  const live = readMusic(store.getState().project.music)
  if (live.status !== 'ok') return 'The music section is not available.'
  const sel = musicSelection()
  const clip = sel.clips.length === 1 ? live.section.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === sel.clips[0]) : undefined
  if (!clip) return 'Select one audio clip first.'
  if (action === 'duplicate') return musicCommand(duplicateClipCommand(clip, newClipId()))
  if (action === 'clearEnvelope') return clip.gainEnv ? musicCommand(clipEnvelopeCommand(clip, null)) : 'This clip has no gain envelope.'
  const at = musicPlayhead()
  if (!playheadInsideClip(clip, at)) return 'Move the playhead inside the clip to split it.'
  return musicCommand(splitClipCommand(clip, at, newClipId()))
}

/**
 * Delete the selected arrangement clips (same behaviour as Arrangement Delete/Backspace). Clears the selection first so
 * the UI does not keep ids of removed clips; returns the first refusal, else null.
 */
export function runDeleteSelectedClips(): string | null {
  const live = readMusic(store.getState().project.music)
  if (live.status !== 'ok') return 'The music section is not available.'
  const ids = [...musicSelection().clips]
  if (!ids.length) return 'Select clips to delete first.'
  setSelectedClips([])
  for (const id of ids) {
    const err = musicCommand({ op: 'removeClip', id })
    if (err) return err
  }
  return null
}

/** Full-clip snapshots must never replace edits from a newer document/selection result. */
export function pianoCommand(clip: MidiClip, edit: NoteEdit, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => editPianoNotes(clip, edit))
}
/** DAW-D6b: apply a quantize/humanize/swing/groove transform as one undoable batch (same stale-clip guard as piano edits). */
export function transformCommand(clip: MidiClip, t: Transform, ids: readonly string[] | undefined, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => transformMidiCommand(clip, t, ids))
}
/** DAW-D7: scale lock (fold selected or all notes to a key/scale) as one undoable batch. */
export function scaleLockCommand(clip: MidiClip, root: number, scale: ScaleName, ids: readonly string[] | undefined, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => scaleLockMidiCommand(clip, root, scale, ids))
}
/** DAW-D7: insert a chord (pitches at one start/length) as one undoable batch. */
export function insertChordCommand(clip: MidiClip, pitches: readonly number[], at: { tick: number; duration: number; idPrefix: string }, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => insertChordMidiCommand(clip, pitches, at))
}
/** DAW-D7b: insert an arpeggio of the given pitches as one undoable batch (same stale-clip guard). */
export function arpeggioCommand(clip: MidiClip, pitches: readonly number[], at: { tick: number; idPrefix: string; pattern: ArpPattern; stepTicks: number; gatePercent: number; octaves: number; steps: number }, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => arpeggioMidiCommand(clip, pitches, at))
}
/** DAW-D7b: insert a diatonic chord progression (scale degrees) as one undoable batch. */
export function progressionCommand(clip: MidiClip, root: number, scale: ScaleName, degrees: readonly number[], at: { tick: number; chordTicks: number; idPrefix: string; inversion: number; voicing: 'close' | 'open' | 'drop2' }, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => progressionMidiCommand(clip, root, scale, degrees, at))
}
export function midiControlCommand(clip: MidiClip, edit: ControlEdit, expectedSerial: number): string | null {
  return currentMidiClipCommand(clip, expectedSerial, () => editMidiControls(clip, edit))
}
function currentMidiClipCommand(clip: MidiClip, expectedSerial: number, build: () => MusicCommand): string | null {
  const live = readMusic(store.getState().project.music)
  if (expectedSerial !== store.getDocumentSerial() || live.status !== 'ok' || live.section.midi?.clips.find(c => c.id === clip.id) !== clip) return 'The MIDI clip or document changed. Retry the edit.'
  try { return musicCommand(build()) }
  catch (error) { return error instanceof Error ? error.message : 'MIDI edit refused' }
}
