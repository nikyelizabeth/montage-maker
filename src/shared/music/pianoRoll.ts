/** Data-only MIDI note editing. Uses persisted local ticks; never owns a clock or device.
 * R12b: ghostNotesFromOtherTracks aligns other-track MIDI into the active clip's local tick space (control plane only). */
import { validateMidiData, type MidiClip, type MidiNote } from './midi'
import type { MusicCommand } from './model'

export interface PianoViewport { tick: number; ticksPerPixel: number; topPitch: number; rowHeight: number; width: number; height: number }
export function pianoPoint(x: number, y: number, view: PianoViewport, step: number): { tick: number; pitch: number } {
  if (![x, y, view.tick, view.ticksPerPixel, view.topPitch, view.rowHeight, step].every(Number.isFinite) || view.ticksPerPixel <= 0 || view.rowHeight <= 0 || step < 1) throw new Error('Invalid piano roll geometry')
  return { tick: Math.max(0, Math.round((view.tick + x * view.ticksPerPixel) / step) * step), pitch: Math.max(0, Math.min(127, view.topPitch - Math.floor(y / view.rowHeight))) }
}
export function visiblePianoNotes(clip: MidiClip, view: PianoViewport): MidiNote[] {
  const end = view.tick + view.width * view.ticksPerPixel, low = view.topPitch - Math.ceil(view.height / view.rowHeight)
  return clip.notes.filter(n => n.tick < end && n.tick + n.duration > view.tick && n.pitch <= view.topPitch && n.pitch > low)
}
/** Last painted overlapping note wins. Half-open bounds agree with displayed rows/ticks. */
export function hitPianoNote(clip: MidiClip, tick: number, pitch: number): MidiNote | null {
  for (let i = clip.notes.length - 1; i >= 0; i--) {
    const n = clip.notes[i]
    if (n.pitch === pitch && tick >= n.tick && tick < n.tick + n.duration) return n
  }
  return null
}
/** Shift range follows stable saved note order; selection never changes musical data. */
export function pianoNoteRange(clip: MidiClip, anchor: string | null, id: string): string[] {
  const end = clip.notes.findIndex(n => n.id === id), start = clip.notes.findIndex(n => n.id === anchor)
  if (end < 0) return []
  return start < 0 ? [id] : clip.notes.slice(Math.min(start, end), Math.max(start, end) + 1).map(n => n.id)
}
export type NoteEdit =
  | { type: 'add'; note: MidiNote }
  | { type: 'delete'; ids: readonly string[] }
  | { type: 'move'; ids: readonly string[]; ticks: number; pitches: number }
  | { type: 'resize'; ids: readonly string[]; ticks: number }
  | { type: 'velocity'; ids: readonly string[]; velocity: number }

/** Refuse whole edits at boundaries rather than changing note spacing/durations silently. */
export function editPianoNotes(clip: MidiClip, edit: NoteEdit): MusicCommand {
  let notes: MidiNote[], label: string
  if (edit.type === 'add') { notes = [...clip.notes, { ...edit.note }]; label = 'Add MIDI note' }
  else {
    const ids = new Set(edit.ids)
    const existing = new Set(clip.notes.map(n => n.id))
    if (!ids.size || ids.size !== edit.ids.length || [...ids].some(id => !existing.has(id))) throw new Error('MIDI note selection changed')
    if (edit.type === 'move' && (!Number.isSafeInteger(edit.ticks) || !Number.isSafeInteger(edit.pitches))) throw new Error('Invalid MIDI move')
    if (edit.type === 'resize' && !Number.isSafeInteger(edit.ticks)) throw new Error('Invalid MIDI resize')
    notes = edit.type === 'delete' ? clip.notes.filter(n => !ids.has(n.id)) : clip.notes.map(n => {
      if (!ids.has(n.id)) return n
      if (edit.type === 'move') return { ...n, tick: n.tick + edit.ticks, pitch: n.pitch + edit.pitches }
      if (edit.type === 'resize') return { ...n, duration: n.duration + edit.ticks }
      if (edit.type === 'velocity') return { ...n, velocity: edit.velocity }
      return n
    })
    label = edit.type === 'delete' ? 'Delete MIDI notes' : edit.type === 'move' ? 'Move MIDI notes' : edit.type === 'resize' ? 'Resize MIDI notes' : 'Change MIDI velocity'
  }
  const next = { ...clip, notes }
  validateMidiData({ formatVersion: 1, clips: [next] })
  return { op: 'batch', label, commands: [{ op: 'midi', command: { op: 'putClip', clip: next } }] }
}

/** Labs gate for editing notes from several MIDI clips/tracks in one piano roll (default off). */
export const MULTI_CLIP_MIDI_LABS_ID = 'labs.multiClipMidiEdit' as const

/** One note addressed across clips. Control plane only: ids, never audio-thread data. */
export interface NoteRef { clipId: string; noteId: string }
export const noteRefKey = (r: NoteRef): string => `${r.clipId}:${r.noteId}`

export type MultiNoteEdit =
  | { type: 'delete' }
  | { type: 'move'; ticks: number; pitches: number }
  | { type: 'resize'; ticks: number }
  | { type: 'velocity'; velocity: number }

/**
 * Applies one edit to notes spread over several clips as a single batch, so it is one undo step.
 * Ticks are clip-local deltas (identical in every clip, since all clips share the tempo map) and pitches are semitones.
 * Refuses the whole edit (throws) if any ref is stale, duplicated, or any clip would become invalid.
 */
export function editMultiClipNotes(clips: readonly MidiClip[], refs: readonly NoteRef[], edit: MultiNoteEdit): MusicCommand {
  if (!refs.length) throw new Error('MIDI note selection changed')
  if (new Set(refs.map(noteRefKey)).size !== refs.length) throw new Error('MIDI note selection changed')
  const byClip = new Map<string, string[]>()
  for (const r of refs) byClip.set(r.clipId, [...(byClip.get(r.clipId) ?? []), r.noteId])
  const commands: MusicCommand[] = []
  for (const [clipId, ids] of byClip) {
    const clip = clips.find(c => c.id === clipId)
    if (!clip) throw new Error('MIDI note selection changed')
    const sub: NoteEdit = edit.type === 'delete' ? { type: 'delete', ids } : { ...edit, ids }
    const cmd = editPianoNotes(clip, sub)
    if (cmd.op !== 'batch') throw new Error('Invalid MIDI edit')
    commands.push(...cmd.commands)
  }
  const label = edit.type === 'delete' ? 'Delete MIDI notes' : edit.type === 'move' ? 'Move MIDI notes' : edit.type === 'resize' ? 'Resize MIDI notes' : 'Change MIDI velocity'
  return { op: 'batch', label, commands }
}

/** A note of any clip placed in the active clip's local tick space (display position; clipped at the clip start). */
export interface MultiClipNote { key: string; clipId: string; trackId: string; note: MidiNote; tick: number; duration: number }

/** Viewport-intersecting notes of every clip, so several tracks can be drawn and picked in one grid. Cap 1024. */
export function multiClipVisibleNotes(clips: readonly MidiClip[], activeClipId: string, view: PianoViewport, opts?: { max?: number }): MultiClipNote[] {
  const active = clips.find(c => c.id === activeClipId)
  if (!active) return []
  if (![view.tick, view.ticksPerPixel, view.topPitch, view.rowHeight, view.width, view.height].every(Number.isFinite)
    || view.ticksPerPixel <= 0 || view.rowHeight <= 0) throw new Error('Invalid piano roll geometry')
  const max = opts?.max ?? 1024
  const viewEnd = view.tick + view.width * view.ticksPerPixel
  const low = view.topPitch - Math.ceil(view.height / view.rowHeight)
  const out: MultiClipNote[] = []
  for (const c of clips) {
    for (const n of c.notes) {
      const tick = n.tick + c.startTick - active.startTick
      const showTick = Math.max(0, tick), showDur = tick < 0 ? n.duration + tick : n.duration
      if (showDur < 1 || showTick >= viewEnd || showTick + showDur <= view.tick) continue
      if (n.pitch > view.topPitch || n.pitch <= low) continue
      out.push({ key: noteRefKey({ clipId: c.id, noteId: n.id }), clipId: c.id, trackId: c.trackId, note: n, tick: showTick, duration: showDur })
      if (out.length >= max) return out
    }
  }
  return out
}

/** Ghost note drawn from another track's MIDI clip (read-only; never selected or edited here). */
export interface GhostNote {
  id: string
  tick: number
  duration: number
  pitch: number
  sourceClipId: string
  trackId: string
}

/**
 * Notes from other MIDI clips, shifted into the active clip's local tick space via arrangement startTick.
 * Only notes that intersect the viewport (and the active clip's length) are returned. Cap 1024 for dense views.
 * Pure: never mutates clips; ghosts are display-only.
 */
export function ghostNotesFromOtherTracks(
  clips: readonly MidiClip[],
  activeClipId: string,
  view: PianoViewport,
  opts?: { max?: number }
): GhostNote[] {
  const active = clips.find(c => c.id === activeClipId)
  if (!active) return []
  if (![view.tick, view.ticksPerPixel, view.topPitch, view.rowHeight, view.width, view.height].every(Number.isFinite)
    || view.ticksPerPixel <= 0 || view.rowHeight <= 0) throw new Error('Invalid piano roll geometry')
  const max = opts?.max ?? 1024
  const viewEnd = view.tick + view.width * view.ticksPerPixel
  const low = view.topPitch - Math.ceil(view.height / view.rowHeight)
  const out: GhostNote[] = []
  for (const c of clips) {
    if (c.id === activeClipId) continue
    for (const n of c.notes) {
      const tick = n.tick + c.startTick - active.startTick
      if (tick >= active.lengthTicks) continue
      const duration = Math.min(n.duration, active.lengthTicks - Math.max(0, tick))
      if (duration < 1) continue
      const showTick = Math.max(0, tick)
      const showDur = tick < 0 ? duration + tick : duration
      if (showDur < 1) continue
      if (showTick >= viewEnd || showTick + showDur <= view.tick) continue
      if (n.pitch > view.topPitch || n.pitch <= low) continue
      out.push({ id: `ghost:${c.id}:${n.id}`, tick: showTick, duration: showDur, pitch: n.pitch, sourceClipId: c.id, trackId: c.trackId })
      if (out.length >= max) return out
    }
  }
  return out
}
