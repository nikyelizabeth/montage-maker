import { useSyncExternalStore } from 'react'
import { audioMix } from '../../../shared/montage/audio'
import type { AudioTrack } from '../../../shared/types'
import { assignSpeaker, clampSpeakerGain, planLevels, type SpeakerSlot } from '../../../shared/podcast/preset'
import { parseChapterLines, planChapters } from '../../../shared/podcast/chapters'
import { measureLoudness } from '../preview/loudness'
import { castDraft } from 'immer'
import { markerRun, markersOf, playheadNow } from './markerEdits'
import { editTrack } from './mixer'
import * as store from './project'

/** Podcast interview mode (CA-podcast): open state and the edits. Every edit is one undo step through the project store. */

let open = false
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())

export function setPodcastOpen(v: boolean): void {
  if (v === open) return
  open = v
  emit()
}

export function usePodcastOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open
  )
}

/** Puts a track into a speaker slot (null clears it): one undo step, also lists it as narration. */
export function setSpeakerTrack(slot: SpeakerSlot, trackId: string | null): void {
  const tracks = store.getState().project.audio
  const patches = assignSpeaker(tracks, slot, trackId)
  if (!patches.length) return
  store.edit('Podcast speaker ' + slot, (d) => {
    for (const p of patches) {
      const t = d.audio.find((x) => x.id === p.id)
      if (!t) continue
      if ('speaker' in p) {
        if (p.speaker) t.speaker = p.speaker
        else delete t.speaker
      }
      if (p.role) t.role = p.role
    }
  })
}

/** Nudges a speaker track's level by `deltaDb` (clamped); one undo step. */
export function nudgeSpeaker(track: AudioTrack, deltaDb: number): void {
  const next = clampSpeakerGain((track.gain ?? 0) + deltaDb)
  if (next === (track.gain ?? 0)) return
  editTrack(track.id, { gain: next }, `Level of ${track.title ?? track.name}`)
}

export type LevelsResult = { lufs: number | null; error: string | null }

/** Measures the mix the way the Mixer does. */
export async function measureMix(): Promise<LevelsResult> {
  const r = await measureLoudness(store.getState().project)
  return r ? { lufs: r.lufs, error: null } : { lufs: null, error: 'The mix could not be measured. Open the preview first, then try again.' }
}

/** Writes the podcast normalization target (one undo step). Returns false when it was already set. */
export function applyPodcastLevels(): boolean {
  const mix = audioMix(store.getState().project.render)
  const plan = planLevels(mix.normalize?.target, null)
  if (!plan.target) return false
  store.edit('Podcast loudness target', (d) => void (d.render.audioMix = castDraft({ ...audioMix(d.render), normalize: plan.target })))
  return true
}

export function chapterPreview(text: string): { parsed: ReturnType<typeof parseChapterLines>; plan: ReturnType<typeof planChapters> } {
  const parsed = parseChapterLines(text)
  return { parsed, plan: planChapters(markersOf(), parsed.chapters) }
}

/** Applies the typed chapters as one undo step. Returns an error text or null. */
export function applyChapters(text: string): string | null {
  const { parsed, plan } = chapterPreview(text)
  if (parsed.bad.length) return `Line ${parsed.bad[0]} is not "m:ss Title".`
  if (plan.error) return plan.error
  if (!plan.calls.length) return 'Nothing to change.'
  return markerRun('Podcast chapters', plan.calls)
}

/** One line "m:ss Title" for the playhead, to append to the chapter text. */
export function playheadChapterLine(): string {
  const s = Math.floor(playheadNow())
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const clock = h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
  return `${clock} Chapter`
}
