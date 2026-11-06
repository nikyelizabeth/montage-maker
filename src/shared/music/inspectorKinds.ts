import type { InspectorRegistry } from '../inspector'
import type { MusicSection } from './model'

/**
 * Inspector selection kinds of the Music Studio (DAW-B9d), registered into the UI-7a registry: the whole song (`musicProject`),
 * one audio track (`audioTrack`) and one audio clip (`audioClip`). Pure: which kind a selection means, and the registration.
 * Only properties the music ops can change are offered; nothing is shown that cannot be edited or saved.
 */
export const MUSIC_KINDS = ['musicProject', 'audioTrack', 'audioClip', 'midiNotes'] as const
export type MusicInspectorKind = (typeof MUSIC_KINDS)[number]

/** Section ids of the music Inspector, by kind. */
export const MUSIC_SECTIONS: Readonly<Record<MusicInspectorKind, string>> = { musicProject: 'musicSong', audioTrack: 'musicTrack', audioClip: 'musicClip', midiNotes: 'musicMidiNotes' }

export function registerMusicInspector(reg: InspectorRegistry): void {
  reg.registerKind('musicProject', { label: 'Song', categories: ['general', 'song'] })
  reg.registerKind('audioTrack', { label: 'Audio track', categories: ['general', 'track'] })
  reg.registerKind('audioClip', { label: 'Audio clip', categories: ['general', 'clip'] })
  reg.registerSection('song', MUSIC_SECTIONS.musicProject, 'Song')
  reg.registerSection('track', MUSIC_SECTIONS.audioTrack, 'Track')
  reg.registerSection('clip', MUSIC_SECTIONS.audioClip, 'Clip')
  reg.registerKind('midiNotes', { label: 'MIDI notes', categories: ['general', 'midiNotes'] })
  reg.registerSection('midiNotes', MUSIC_SECTIONS.midiNotes, 'MIDI notes')
}

export interface MusicSelection {
  clips: readonly string[]
  track: string | null
  midi?: { clipId: string; noteIds: readonly string[] }
}

/** The kind a selection means; ids that no longer exist in the section fall back to the song. A clip beats a track. */
export function musicKindOf(sel: MusicSelection, section: MusicSection): MusicInspectorKind {
  if (sel.midi && section.midi?.clips.some(c => c.id === sel.midi!.clipId)) return 'midiNotes'
  const clip = sel.clips[sel.clips.length - 1]
  if (clip && section.tracks.some((t) => (t.clips ?? []).some((c) => c.id === clip))) return 'audioClip'
  if (sel.track && section.tracks.some((t) => t.id === sel.track)) return 'audioTrack'
  return 'musicProject'
}
