import { current, castDraft } from 'immer'
import { useSyncExternalStore } from 'react'
import { appendMusicRange, audioMix, musicClips, musicTimeline, removeMusic, setMusicFields, splitMusic, trimMusic } from '../../../shared/montage/audio'
import type { MusicClip } from '../../../shared/montage/model'
import { musicEditRefusal } from '../../../shared/montage/trackState'
import type { AudioTrack, Project } from '../../../shared/types'
import * as store from './project'

/** The selected piece of music on the timeline's music row (one at a time). */
let selected: string | null = null
const listeners = new Set<() => void>()

export function getMusicSelection(): string | null {
  return selected
}

export function selectMusic(id: string | null): void {
  if (id === selected) return
  selected = id
  for (const l of listeners) l()
}

export function useMusicSelection(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => selected
  )
}

/** Music clips with their output start times. */
export function placedMusic(p: Project): { clip: MusicClip; start: number; crossfade: number }[] {
  const clips = musicClips(p, p.arrangement)
  const tl = musicTimeline(clips, audioMix(p.render).autoCrossfade)
  return clips.map((clip, i) => ({ clip, ...tl[i] }))
}

/**
 * An edit to the music track. The first one turns the track list into editable clips, which then
 * belong to the arrangement (kept when it is regenerated).
 */
function editMusic(label: string, fn: (clips: MusicClip[], p: Project) => MusicClip[] | null, coalesce?: string): boolean {
  let changed = false
  store.edit(
    label,
    (d) => {
      const p = current(d) as Project
      if (musicEditRefusal(p.arrangement)) return
      const next = fn(musicClips(p, p.arrangement), p)
      if (!next) return
      d.arrangement.music = castDraft(next)
      changed = true
    },
    coalesce ? { coalesce, sticky: true } : {}
  )
  return changed
}

/** "Send range to timeline" for sound (MP-3): a piece of a track (new to the project or not) at the end of the music; one undo step. Returns its clip id. */
export function addMusicRange(track: AudioTrack, newTrack: boolean, inPoint: number, duration: number): string | null {
  let id: string | null = null
  store.edit('Send music range to the timeline', (d) => {
    const p = current(d) as Project
    if (musicEditRefusal(p.arrangement)) return
    const base = musicClips(p, p.arrangement)
    const next = appendMusicRange(base, track.id, inPoint, duration)
    if (newTrack) d.audio = castDraft(p.audio.concat(track))
    d.arrangement.music = castDraft(next)
    id = next[next.length - 1].id
  })
  if (id) selectMusic(id)
  return id
}

export function splitMusicAt(t: number): boolean {
  return editMusic('Split music', (clips, p) => splitMusic(clips, audioMix(p.render).autoCrossfade, t))
}

/**
 * Registry path for `timeline.split` / S: when only a music clip is selected, split that music at `t`.
 * Returns true when music was split so the caller skips the video-clip split.
 */
export function trySplitSelectedMusicAt(t: number, clipSelected: boolean): boolean {
  if (!selected || clipSelected) return false
  return splitMusicAt(t)
}

export function removeSelectedMusic(): void {
  const id = selected
  if (!id) return
  editMusic('Remove music clip', (clips) => removeMusic(clips, id))
  selectMusic(null)
}

/** Live trim during a drag (one undo step per drag); `original` is the clip list when it started. */
export function trimMusicDrag(drag: string, original: MusicClip[], id: string, edge: 'start' | 'end', delta: number): void {
  editMusic(
    edge === 'start' ? 'Trim music start' : 'Trim music end',
    (_clips, p) => {
      const c = original.find((x) => x.id === id)
      const track = c && p.audio.find((t) => t.id === c.sourceId)
      return track ? trimMusic(original, id, edge, delta, track.duration) : null
    },
    `music-trim:${drag}`
  )
}

export function setMusicClip(id: string, patch: Partial<Omit<MusicClip, 'id' | 'sourceId'>>, label: string, coalesce?: string): void {
  editMusic(label, (clips) => setMusicFields(clips, id, patch), coalesce)
}

/** Back to the tracks as listed (drops trims, splits and fades). */
export function resetMusic(): void {
  let cleared = false
  store.edit('Reset music edits', (d) => {
    if (musicEditRefusal((current(d) as Project).arrangement)) return
    delete d.arrangement.music
    cleared = true
  })
  if (cleared) selectMusic(null)
}
