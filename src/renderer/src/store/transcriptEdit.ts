import type { Arrangement } from '../../../shared/montage/model'
import { cutSourceRanges, type CutResult } from '../../../shared/montage/textCut'
import * as store from './project'

export type LoadedTranscript = { segments: { start: number; end: number; text: string }[]; name: string; lang: string; by: string } | { error: string }

/** The speech transcript of a Library asset (protected items refuse in the main process). */
export const loadTranscript = (assetId: string): Promise<LoadedTranscript> => window.api.text.transcriptSegments(assetId)

/**
 * Text-based cut (CA-text-edit): removes source-time ranges of one project media item from the timeline and closes the
 * gaps as ONE undo step. A dry run on a copy first, so a refused or empty cut never leaves an undo entry.
 */
export function cutTranscriptRanges(mediaId: string, ranges: { start: number; end: number }[], label: string): CutResult {
  const { project } = store.getState()
  const item = project.media.find((m) => m.id === mediaId)
  const fps = project.render.fps
  const dry = cutSourceRanges(structuredClone(project.arrangement) as Arrangement, mediaId, ranges, fps, item)
  if (!dry.removed) return dry
  let result: CutResult = dry
  store.edit(label, (d) => {
    result = cutSourceRanges(d.arrangement as Arrangement, mediaId, ranges, fps, item)
  })
  return result
}
