import { insertUnavailable } from '../audioInserts'
import { MAX_HEAVY_INSERTS } from '../audioGraph'
import type { MusicSection } from './model'

/** Preserve saved data without claiming to render features not wired into sectionToGraph. */
export function musicAudioLimitations(section: MusicSection): string[] {
  const limitations: string[] = []
  if (section.midi?.clips.length) limitations.push('MIDI playback and instruments')
  // DAW-CARRY-2b: groups, returns, folders, sends, polarity and outputs are in the engine graph (sectionToGraph) and the offline render.
  if (section.tracks.some((track) => !['audio', 'bus', 'aux', 'folder'].includes(track.type))) limitations.push('Non-audio tracks')
  // 3589a: the 8 built-in processors play and export (sectionToGraph carries the chains; the offline render mixes that graph).
  // An insert made by a newer version (unknown type or extra parameters; it plays bypassed) or more delay/reverb inserts than
  // the engine has buffers for is still refused for the render.
  const chains = [section.master.inserts ?? [], ...section.tracks.map((track) => track.inserts ?? [])]
  if (chains.some((c) => c.some((x) => insertUnavailable(x)))) limitations.push('Unknown insert effects (made with a newer version)')
  else if (chains.flat().filter((x) => x.type === 'delay' || x.type === 'reverb').length > MAX_HEAVY_INSERTS) limitations.push(`More than ${MAX_HEAVY_INSERTS} delay or reverb inserts`)
  // 3436e: comps play and render through compToClips (sectionToGraph), so they are no longer a limitation.
  return limitations
}

export function musicRenderRefusal(section: MusicSection): string | null {
  const limitations = musicAudioLimitations(section)
  return limitations.length ? `${limitations.join('; ')} are not supported by this version's playback and mix export. Saved data is kept. Use a version that supports these features to render this project.` : null
}
