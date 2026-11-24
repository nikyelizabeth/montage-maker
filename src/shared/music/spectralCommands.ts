/**
 * POST-spectral-render: the project command once a repaired copy of a clip's source exists. Pure; applies nothing.
 *
 * ONE batch (one undo step): the saved recipe leaves the clip (it was made against the original file, so it must never be applied to
 * the repaired one), the clip is replaced by a copy that plays the repaired source (same place, trim, gain, fades), and the repaired
 * source keeps the recipe and the original file's hash (`spectralRepair`) so the origin stays known. The original source and its
 * file stay in the project untouched.
 */
import type { MusicClip, MusicCommand, MusicSection } from './model'
import type { MusicSource } from './sources'
import type { SpectralRecipe } from './spectralRepair'

export interface RepairedAudio {
  source: MusicSource
  clipId: string
}

/** What the repaired source remembers about how it was made. */
export interface SpectralOrigin {
  recipeId: string
  fromSource: string
  sourceHash: string
  regions: SpectralRecipe['regions']
}

export function spectralRenderCommands(section: MusicSection, trackId: string, clipId: string, made: RepairedAudio): MusicCommand | { reason: string } {
  const track = section.tracks.find((t) => t.id === trackId && t.type === 'audio')
  const clip: MusicClip | undefined = (track?.clips ?? []).find((c) => c.id === clipId)
  const recipe = section.spectral?.recipes.find((r) => r.trackId === trackId && r.clipId === clipId)
  if (!track || !clip) return { reason: 'The clip changed while the audio was being made. Nothing was changed.' }
  if (!recipe) return { reason: 'The clip has no saved spectral repair. Save one first.' }
  if (clip.media.kind !== 'music') return { reason: 'Only audio imported in the Music Studio can be repaired.' }
  if (clip.stretch !== undefined || clip.offline !== undefined) return { reason: 'Reset the stretch or offline processing on this clip first; a repair is made from the original audio.' }
  const origin: SpectralOrigin = { recipeId: recipe.id, fromSource: clip.media.id, sourceHash: recipe.sourceHash, regions: recipe.regions }
  const source: MusicSource = { ...made.source, spectralRepair: origin }
  const { id: _id, media: _media, ...keep } = clip
  const rest = (section.spectral?.recipes ?? []).filter((r) => r !== recipe)
  const commands: MusicCommand[] = [
    { op: 'setSpectral', spectral: rest.length === 0 ? null : { ...section.spectral, recipes: rest } },
    { op: 'removeClip', id: clip.id },
    { op: 'addClip', trackId, source, clip: { ...keep, id: made.clipId, media: { kind: 'music', id: source.id } } as never }
  ]
  return { op: 'batch', label: 'Render repaired copy', commands }
}
