import { locate, type ClipRef } from '../../../shared/montage/edit'
import type { Arrangement } from '../../../shared/montage/model'
import { cleanTitle, displayTitle } from '../../../shared/titles'
import type { AudioTrack, MediaItem } from '../../../shared/types'
import { setMusicClip } from './music'
import * as store from './project'

const quoted = (s: string): string => `“${s.length > 40 ? `${s.slice(0, 39)}…` : s}”`

function retitle<T extends MediaItem | AudioTrack>(item: T, text: string): void {
  const t = cleanTitle(text, item.name)
  if (t) item.title = t
  else delete item.title
}

/** Titles media files in this project (empty: back to the file name). Files are never renamed. */
export function renameMedia(titles: Map<string, string>, label?: string): void {
  if (!titles.size) return
  const first = store.getState().project.media.find((m) => titles.has(m.id))
  store.edit(label ?? (titles.size === 1 && first ? `Rename ${quoted(displayTitle(first))}` : `Rename ${titles.size} files`), (d) => {
    for (const m of d.media) {
      const t = titles.get(m.id)
      if (t !== undefined) retitle(m, t)
    }
  })
}

/** Titles music tracks in this project (empty: back to the file name). */
export function renameTracks(titles: Map<string, string>, label?: string): void {
  if (!titles.size) return
  const first = store.getState().project.audio.find((t) => titles.has(t.id))
  store.edit(label ?? (titles.size === 1 && first ? `Rename ${quoted(displayTitle(first))}` : `Rename ${titles.size} tracks`), (d) => {
    for (const t of d.audio) {
      const next = titles.get(t.id)
      if (next !== undefined) retitle(t, next)
    }
  })
}

/** Titles for files just added, media and music together, as one undo step. */
export function renameAdded(media: Map<string, string>, audio: Map<string, string>): void {
  if (!media.size && !audio.size) return
  store.edit(`Title ${media.size + audio.size} added file${media.size + audio.size === 1 ? '' : 's'}`, (d) => {
    for (const m of d.media) {
      const t = media.get(m.id)
      if (t !== undefined) retitle(m, t)
    }
    for (const tr of d.audio) {
      const t = audio.get(tr.id)
      if (t !== undefined) retitle(tr, t)
    }
  })
}

/** Titles clips on the timeline (only these uses; empty: back to the media's title). */
export function renameClips(refs: ClipRef[], text: string): void {
  if (!refs.length) return
  const t = cleanTitle(text)
  store.edit(t ? `Title ${refs.length === 1 ? 'clip' : `${refs.length} clips`} ${quoted(t)}` : 'Clear clip title', (d) => {
    for (const r of refs) {
      const c = locate(d.arrangement as Arrangement, r)?.clip
      if (!c) continue
      if (t) c.title = t
      else delete c.title
    }
    // A hand edit: kept when the library or settings change.
    d.arrangement.edited = true
  })
}

/** Titles one piece of music on the timeline (empty: back to the track's title). */
export function renameMusicClip(id: string, text: string): void {
  const t = cleanTitle(text)
  setMusicClip(id, { title: t }, t ? `Title music ${quoted(t)}` : 'Clear music title')
}
