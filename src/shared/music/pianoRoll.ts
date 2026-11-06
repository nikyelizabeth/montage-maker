/** Data-only MIDI note editing. Uses persisted local ticks; never owns a clock or device. */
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
