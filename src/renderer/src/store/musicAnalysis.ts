/**
 * Renderer access to "Detect tempo" / "Key & chords" (NF-6) for one Library item: the IPC calls behind
 * MusicAnalysisPanel (the view never calls window.api itself). The main process decodes, detects in a worker and stores.
 */
import type { EffectiveMusic, MusicCorrection } from '../../../shared/music/musicAnalysisStore'
import type { FitRequest, FitResult } from '../../../shared/music/fitToLengthRequest'

export type MusicAnalysisResult = { ok: true; music: EffectiveMusic } | { ok: false; error: string }

/** The stored result with the user's correction, or null (not analysed, or the item is unavailable). No decode. */
export const storedMusic = (id: string): Promise<EffectiveMusic | null> => window.api.library.musicStored(id)

/** Stored result, or decode + detect + store (on request only). */
export const detectMusic = (id: string): Promise<MusicAnalysisResult> => window.api.library.musicDetect(id)

/** Sets the whole correction; null = "Reset to detected". */
export const correctMusic = (id: string, c: MusicCorrection | null): Promise<MusicAnalysisResult> => window.api.library.musicCorrect(id, c)

/** R14 Fit to length: plans for the item (analysed first when needed); positions only, nothing is stored. */
export const fitMusic = (id: string, request: FitRequest): Promise<FitResult> => window.api.library.musicFit(id, request)
