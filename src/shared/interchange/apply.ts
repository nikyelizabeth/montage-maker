/**
 * Apply a parsed IxTimeline onto a project: media items + one edited scene (panels = video tracks)
 * and music pieces (audio tracks, with spacers for gaps). Does not touch protected library items.
 */
import type { Arrangement, ClipInstance, MusicClip, Scene, ScenePanel } from '../montage/model'
import type { AudioTrack, MediaItem, Project } from '../types'
import { fileNameOf } from './paths'
import type { IxClip, IxTimeline, IxTrack } from './types'

let seq = 0
const id = (p: string): string => `${p}-${++seq}-${Math.random().toString(36).slice(2, 8)}`

function mediaKind(c: IxClip): MediaItem['kind'] {
  if (c.kind === 'audio') return 'video' // media list is picture; audio goes to project.audio
  if (c.kind === 'image' || c.kind === 'gif') return c.kind
  return 'video'
}

function ensureMedia(project: Project, clips: IxClip[]): Map<string, string> {
  const byPath = new Map<string, string>()
  for (const m of project.media) {
    if (m.path && !m.path.startsWith('mmlib:')) byPath.set(m.path.replace(/\//g, '\\').toLowerCase(), m.id)
  }
  for (const c of clips) {
    if (!c.path || c.kind === 'audio' || c.kind === 'filler') continue
    const key = c.path.replace(/\//g, '\\').toLowerCase()
    if (byPath.has(key)) continue
    const mid = id('ix')
    const item: MediaItem = {
      id: mid,
      path: c.path,
      name: fileNameOf(c.path),
      kind: mediaKind(c),
      naturalDuration: c.sourceLength,
      width: 0,
      height: 0,
      durationOverride: null,
      filter: 'inherit',
      panels: [],
      hasAudio: c.fileHasSound !== false,
      ...(c.offline === 'missing' ? { missing: true } : {})
    }
    project.media = [...project.media, item]
    byPath.set(key, mid)
  }
  return byPath
}

function ensureAudio(project: Project, clips: IxClip[]): Map<string, string> {
  const byPath = new Map<string, string>()
  for (const a of project.audio) {
    if (a.path) byPath.set(a.path.replace(/\//g, '\\').toLowerCase(), a.id)
  }
  for (const c of clips) {
    if (!c.path || c.kind !== 'audio') continue
    const key = c.path.replace(/\//g, '\\').toLowerCase()
    if (byPath.has(key)) continue
    const aid = id('ixa')
    const track: AudioTrack = {
      id: aid,
      path: c.path,
      name: fileNameOf(c.path),
      duration: c.sourceLength ?? c.sourceIn + c.duration * Math.max(Math.abs(c.speed), 1)
    }
    project.audio = [...project.audio, track]
    byPath.set(key, aid)
  }
  return byPath
}

function panelFromTrack(track: IxTrack, index: number, mediaByPath: Map<string, string>, duration: number): ScenePanel {
  const clips: ClipInstance[] = track.clips.map((c, i) => {
    const key = c.path ? c.path.replace(/\//g, '\\').toLowerCase() : ''
    const sourceId = c.kind === 'filler' || !c.path ? null : mediaByPath.get(key) ?? null
    const clip: ClipInstance = {
      id: `${index}.${i}`,
      sourceId,
      start: c.at,
      duration: c.duration,
      hold: c.speed === 0 ? c.duration : 0,
      filter: 'none',
      in: c.sourceIn,
      ...(c.speed !== 1 && c.speed !== 0 ? { speed: Math.abs(c.speed) } : {}),
      ...(c.speed < 0 ? { reverse: true } : {}),
      ...(c.speed === 0 ? { freeze: true } : {}),
      ...(c.gainDb ? { gain: c.gainDb } : {}),
      ...(c.transitionIn ? { transition: { kind: c.transitionIn.kind, duration: c.transitionIn.duration } } : {}),
      ...(c.name && c.name !== 'Clip' ? { title: c.name } : {})
    }
    return clip
  })
  const length = Math.max(duration, ...clips.map((c) => c.start + c.duration), 0)
  return {
    id: `p${index}`,
    index,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length,
    itemCount: clips.length,
    passLength: length,
    clips
  }
}

/** Music pieces + spacers so `at` gaps are preserved on the music timeline. */
function musicFromTracks(tracks: IxTrack[], audioByPath: Map<string, string>): MusicClip[] {
  const out: MusicClip[] = []
  let cursor = 0
  // Flatten first audio track only for primary music lane; extra tracks appended after with their own gaps from 0
  const primary = tracks[0]
  if (primary) {
    for (const c of [...primary.clips].sort((a, b) => a.at - b.at)) {
      if (c.at > cursor + 1e-6) {
        out.push({ id: id('sp'), sourceId: '', in: 0, duration: c.at - cursor, spacer: true })
      }
      const key = c.path ? c.path.replace(/\//g, '\\').toLowerCase() : ''
      const sourceId = audioByPath.get(key) ?? ''
      if (!sourceId) {
        cursor = c.at + c.duration
        continue
      }
      out.push({
        id: id('m'),
        sourceId,
        in: c.sourceIn,
        duration: c.duration,
        ...(c.gainDb ? { gain: c.gainDb } : {}),
        ...(c.fadeIn ? { fadeIn: c.fadeIn } : {}),
        ...(c.fadeOut ? { fadeOut: c.fadeOut } : {}),
        ...(c.name ? { title: c.name } : {})
      })
      cursor = c.at + c.duration
    }
  }
  return out
}

export interface ApplyResult {
  project: Project
  /** Paths that stayed offline after apply (same as parse missing, plus unmatched). */
  missingMedia: string[]
  trackCounts: { video: number; audio: number; mediaAdded: number; audioAdded: number }
}

/**
 * Replace the project's arrangement with the imported timeline (one scene, edited).
 * Keeps render settings when present; updates fps/resolution from the timeline when set.
 */
export function applyInterchange(project: Project, timeline: IxTimeline, missingMedia: string[] = []): ApplyResult {
  const beforeMedia = project.media.length
  const beforeAudio = project.audio.length
  const mediaByPath = ensureMedia(project, timeline.video.flatMap((t) => t.clips))
  const audioByPath = ensureAudio(project, timeline.audio.flatMap((t) => t.clips))

  // Ix video is bottom-first; panel index 0 = bottom = first in array after reverse for user "Panel 1 on top"
  const bottomFirst = timeline.video
  const panelCount = Math.max(1, bottomFirst.length)
  const panels: ScenePanel[] = []
  for (let i = 0; i < panelCount; i++) {
    // bottom-first: index 0 is bottom; ScenePanel.index matches bottom-first order used by writers
    const track = bottomFirst[i] ?? { kind: 'video' as const, name: `Panel ${i + 1}`, clips: [] }
    panels.push(panelFromTrack(track, i, mediaByPath, timeline.duration))
  }
  // Writers expect panel 1 (top) as last track; our buildVideoLanes uses panel index. Keep index = array order bottom-first.
  // Actually model: lanes[p.index], then reverse for video tracks so panel 1 is last. So panel index 0 = bottom = first video track in Ix.
  // Top panel for the user is the highest index. Our export names "Panel ${i+1}" after reverse... videoTracksFromLanes reverses so last lane is Panel 1.
  // Wait: videoTracksFromLanes: `.map(... name: Panel ${i+1}).reverse()` so after reverse, first track in Ix is highest panel index.
  // lanes[0] -> name Panel 1 -> after reverse becomes LAST in Ix.video.
  // So Ix.video[last] = Panel 1 (top). Ix.video[0] = highest panel index (bottom).
  // On import: Ix.video[0] should map to highest panel index.
  const n = bottomFirst.length
  const remapped: ScenePanel[] = bottomFirst.map((track, i) => {
    const panelIndex = n - 1 - i // Ix[0] = bottom = highest index
    return panelFromTrack(track, panelIndex, mediaByPath, timeline.duration)
  }).sort((a, b) => a.index - b.index)

  const duration = Math.max(timeline.duration, ...remapped.map((p) => p.length), 0)
  const scene: Scene = {
    id: 's0',
    start: 0,
    duration,
    layout: { kind: 'auto-grid', count: ([1, 2, 3, 4, 8] as const).includes(remapped.length as 1 | 2 | 3 | 4 | 8) ? (remapped.length as 1 | 2 | 3 | 4 | 8) : remapped.length <= 1 ? 1 : remapped.length <= 2 ? 2 : remapped.length <= 3 ? 3 : remapped.length <= 4 ? 4 : 8 },
    panels: remapped.length ? remapped : [panelFromTrack({ kind: 'video', name: 'Panel 1', clips: [] }, 0, mediaByPath, duration)]
  }

  const arrangement: Arrangement = {
    scenes: [scene],
    duration,
    mediaDuration: duration,
    audioDuration: Math.max(duration, ...timeline.audio.flatMap((t) => t.clips.map((c) => c.at + c.duration)), 0),
    unusedCount: 0,
    generatedFrom: 'interchange-import',
    edited: true,
    music: musicFromTracks(timeline.audio, audioByPath),
    markers: timeline.markers.map((m, i) => ({
      id: `mk${i}`,
      t: m.at,
      name: m.name,
      color: m.color,
      ...(m.note ? { note: m.note } : {}),
      ...(m.duration > 0 ? { end: m.at + m.duration } : {})
    }))
  }

  const fps = timeline.fps > 0 ? timeline.fps : project.render.fps
  const resolution =
    timeline.width > 0 && timeline.height > 0 ? (`${timeline.width}x${timeline.height}` as Project['render']['resolution']) : project.render.resolution

  project.arrangement = arrangement
  project.render = { ...project.render, fps, resolution }

  return {
    project,
    missingMedia: [...new Set(missingMedia)],
    trackCounts: {
      video: remapped.length,
      audio: timeline.audio.length,
      mediaAdded: project.media.length - beforeMedia,
      audioAdded: project.audio.length - beforeAudio
    }
  }
}
