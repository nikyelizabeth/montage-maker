import type { MusicSection } from './model'

/** Preserve saved data without claiming to render features not wired into sectionToGraph. */
export function musicAudioLimitations(section: MusicSection): string[] {
  const limitations: string[] = []
  if (section.midi?.clips.length) limitations.push('MIDI playback and instruments')
  // DAW-CARRY-2b: groups, returns, folders, sends, polarity and outputs are in the engine graph (sectionToGraph) and the offline render.
  if (section.tracks.some((track) => !['audio', 'bus', 'aux', 'folder'].includes(track.type))) limitations.push('Non-audio tracks')
  if (section.master.inserts?.length || section.tracks.some((track) => track.inserts?.length)) limitations.push('Saved insert effects')
  // 3436e: comps play and render through compToClips (sectionToGraph), so they are no longer a limitation.
  return limitations
}

export function musicRenderRefusal(section: MusicSection): string | null {
  const limitations = musicAudioLimitations(section)
  return limitations.length ? `${limitations.join('; ')} are not supported by this version's playback and mix export. Saved data is kept. Use a version that supports these features to render this project.` : null
}
