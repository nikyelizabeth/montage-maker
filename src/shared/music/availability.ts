import type { MusicSection } from './model'

/** Preserve saved data without claiming to render features not wired into sectionToGraph. */
export function musicAudioLimitations(section: MusicSection): string[] {
  const limitations: string[] = []
  if (section.midi?.clips.length) limitations.push('MIDI playback and instruments')
  if (section.tracks.some((track) => track.type !== 'audio')) limitations.push('Non-audio tracks and group/return processing')
  if (section.tracks.some((track) => track.parent || track.invert || track.sends?.length || track.output)) limitations.push('Folder, send, polarity and output routing')
  if (section.master.inserts?.length || section.tracks.some((track) => track.inserts?.length)) limitations.push('Saved insert effects')
  if (section.comps?.length) limitations.push('Take comping')
  return limitations
}

export function musicRenderRefusal(section: MusicSection): string | null {
  const limitations = musicAudioLimitations(section)
  return limitations.length ? `${limitations.join('; ')} are not supported by this version's playback and mix export. Saved data is kept. Use a version that supports these features to render this project.` : null
}
