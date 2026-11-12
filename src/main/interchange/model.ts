/**
 * Timeline interchange (FEATURE-timeline-interchange-otio-send-to): a neutral, editor-agnostic view
 * of a project's resolved arrangement, read-only. The OTIO, EDL and FCP XML writers only read this.
 *
 * Times are seconds on the project's output timeline (the same `scene.start + clip.start - offset`
 * mapping as `montageTimeline` / `previewHit`). Nothing here changes the project.
 */
import { effectiveArrangement } from '../../shared/montage/effects'
import { audioMix, musicClips, musicTimeline } from '../../shared/montage/audio'
import type { ClipInstance, Scene, ScenePanel } from '../../shared/montage/model'
import { PROTECTED_PREFIX } from '../../shared/library'
import type { MediaItem, Project } from '../../shared/types'

export type IxOffline = 'filler' | 'protected' | 'missing' | 'removed'

export interface IxClip {
  /** Display name in the receiving editor. */
  name: string
  /** Absolute file path; null for fillers and for media that must not leave the app (protected). */
  path: string | null
  /** Why `path` is null or the file is unusable. */
  offline?: IxOffline
  kind: 'video' | 'image' | 'gif' | 'audio' | 'filler'
  /** Seconds on the output timeline where the clip starts (record in). */
  at: number
  /** Seconds it lasts on the output timeline. */
  duration: number
  /** Seconds into the source where it starts (source in). */
  sourceIn: number
  /** Playback speed (1 = normal; negative = reverse; 0 = freeze frame). */
  speed: number
  /** Natural length of the source in seconds when known (video/audio). */
  sourceLength: number | null
  /** Clip sound level in dB (0 = unchanged). */
  gainDb: number
  fadeIn?: number
  fadeOut?: number
  /** Transition into this clip from the previous one on the same track (dissolve/fade only). */
  transitionIn?: { kind: 'dissolve' | 'fade'; duration: number }
  /** Video clips only: the clip's own sound plays (has sound, not muted, not reversed/frozen). */
  sound?: boolean
  /** Video clips only: the source file has a sound stream (false when the project knows it has none). */
  fileHasSound?: boolean
}

export interface IxTrack {
  kind: 'video' | 'audio'
  name: string
  clips: IxClip[]
}

export interface IxMarker {
  at: number
  /** Range length in seconds (0 = a point). */
  duration: number
  name: string
  /** #rrggbb */
  color: string
  note?: string
}

export interface IxTimeline {
  name: string
  fps: number
  width: number
  height: number
  duration: number
  /** Video tracks bottom first (panel 1 is the last, i.e. on top, as in the montage's stacking). */
  video: IxTrack[]
  audio: IxTrack[]
  markers: IxMarker[]
  /** What the project uses that the neutral timeline leaves out (shown before saving and in the file's notes). */
  notTranslated: string[]
}

const EPS = 1e-6
/** Protected items are written without their file or title. */
export const PROTECTED_NAME = 'Protected item'

function itemName(m: MediaItem): string {
  return m.title?.trim() || m.name || 'Clip'
}

function sourcePanel(scene: Scene, p: ScenePanel): ScenePanel {
  return p.mirrorOf === null ? p : (scene.panels.find((q) => q.index === p.mirrorOf) ?? p)
}

/** A file reference that may be written into an interchange file, or why not. */
function fileOf(m: { path: string; missing?: boolean } | undefined): { path: string | null; offline?: IxOffline } {
  if (!m) return { path: null, offline: 'removed' }
  // Protected library items (`mmlib:`) are never named in a file outside the app.
  if (m.path.startsWith(PROTECTED_PREFIX)) return { path: null, offline: 'protected' }
  return m.missing ? { path: m.path, offline: 'missing' } : { path: m.path }
}

function clipSpeed(c: ClipInstance): number {
  if (c.freeze) return 0
  const s = c.speed && c.speed > 0 ? c.speed : 1
  return c.reverse ? -s : s
}

/** Video clips only: whether the file has a sound stream, and whether the clip's own sound plays. */
function soundFlags(item: MediaItem | undefined, c: ClipInstance, speed: number): Pick<IxClip, 'fileHasSound' | 'sound'> {
  if (item?.kind !== 'video') return {}
  const fileHasSound = item.hasAudio !== false
  return fileHasSound && !c.muteAudio && speed > 0 ? { fileHasSound, sound: true } : { fileHasSound }
}

export function interchangeTimeline(project: Project, name = 'Montage'): IxTimeline {
  const a = effectiveArrangement(project)
  const fps = project.render.fps > 0 ? project.render.fps : 30
  const [w, h] = String(project.render.resolution).split('x').map((n) => Number(n))
  const media = new Map(project.media.map((m) => [m.id, m]))
  const mix = audioMix(project.render)
  const notes = new Set<string>()

  const panelCount = Math.max(0, ...a.scenes.map((s) => Math.max(s.panels.length, ...s.panels.map((p) => p.index + 1))))
  const lanes: IxClip[][] = Array.from({ length: panelCount }, () => [])
  for (const scene of a.scenes) {
    if (scene.card) notes.add('Intro, outro and break scenes (title cards) become gaps')
    if (scene.frameLook?.length) notes.add('Scene filters')
    if (scene.panels.length > 1) notes.add('Split-screen layout (panel position and size): each panel is its own track')
    for (const p of scene.panels) {
      const src = sourcePanel(scene, p)
      for (const c of src.clips) {
        const from = c.start - p.offset
        const to = Math.min(c.start + c.duration - p.offset, scene.duration)
        if (to <= Math.max(0, from) + EPS) continue
        const at = scene.start + Math.max(0, from)
        const duration = scene.start + to - at
        const skipped = Math.max(0, -from) // seconds of the clip cut off by the panel offset
        const speed = clipSpeed(c)
        const item = c.sourceId ? media.get(c.sourceId) : undefined
        if (c.look?.length || c.dynamic) notes.add('Filters and colour looks')
        if (c.kf && Object.keys(c.kf).length) notes.add('Keyframes (position, scale, rotation, opacity, crop)')
        if (c.crop || c.flip && c.flip !== 'none' || p.flip !== 'none') notes.add('Crop and flip')
        if (c.overlays?.length) notes.add('Overlays')
        if (c.hold > EPS) notes.add('Held last frames (the clip ends at its last source frame instead)')
        if (c.eq) notes.add('Clip EQ')
        const t = c.transition
        const transitionIn =
          t && t.duration > EPS && (t.kind === 'dissolve' || t.kind === 'fade') ? { kind: t.kind, duration: t.duration } : undefined
        if (t && t.duration > EPS && t.kind !== 'cut' && !transitionIn) notes.add('Stylised transitions (spiral, zoom, wipes…) become cuts')
        if (!c.sourceId) {
          lanes[p.index].push({ name: 'Black', path: null, offline: 'filler', kind: 'filler', at, duration, sourceIn: 0, speed: 1, sourceLength: null, gainDb: 0 })
          continue
        }
        const f = fileOf(item)
        lanes[p.index].push({
          name: f.offline === 'protected' ? PROTECTED_NAME : item ? itemName(item) : 'Removed clip',
          ...f,
          kind: item?.kind ?? 'video',
          at,
          duration,
          sourceIn: Math.max(0, (c.in ?? 0) + (speed === 0 ? 0 : skipped * Math.abs(speed))),
          speed,
          sourceLength: item?.naturalDuration ?? null,
          gainDb: c.gain ?? 0,
          ...soundFlags(item, c, speed),
          ...(transitionIn ? { transitionIn } : {})
        })
      }
    }
  }

  const video: IxTrack[] = lanes
    .map((clips, i) => ({ kind: 'video' as const, name: `Panel ${i + 1}`, clips: clips.sort((x, y) => x.at - y.at) }))
    .reverse()

  const audio: IxTrack[] = []
  if (!mix.panelsMute) {
    lanes.forEach((clips, i) => {
      const sound = clips
        .filter((c) => c.sound && c.offline !== 'protected')
        .map(({ sound: _s, transitionIn: _t, ...c }) => ({ ...c, kind: 'audio' as const, gainDb: c.gainDb + mix.panelsGain }))
      if (sound.length) audio.push({ kind: 'audio', name: `Panel ${i + 1} sound`, clips: sound })
    })
    if (lanes.some((l) => l.some((c) => c.kind === 'video' && c.speed <= 0))) notes.add('Reversed and frozen clips are silent')
  }

  if (!mix.musicMute) {
    const tracks = new Map(project.audio.map((t) => [t.id, t]))
    const mc = musicClips(project, a)
    const tl = musicTimeline(mc, mix.autoCrossfade)
    const all: IxClip[] = mc.map((c, i) => {
      const t = tracks.get(c.sourceId)
      const f = fileOf(t)
      if (c.kf && Object.keys(c.kf).length) notes.add('Music volume keyframes')
      if (c.eq || t?.eq) notes.add('Music EQ')
      const x = tl[i].crossfade
      return {
        name: f.offline === 'protected' ? PROTECTED_NAME : c.title?.trim() || t?.title?.trim() || t?.name || 'Music',
        ...f,
        kind: 'audio',
        at: tl[i].start,
        duration: c.duration,
        sourceIn: c.in,
        speed: 1,
        sourceLength: t?.duration ?? null,
        gainDb: (c.gain ?? 0) + (t?.mute ? -Infinity : (t?.gain ?? 0)) + mix.musicGain,
        ...(c.fadeIn ? { fadeIn: c.fadeIn } : {}),
        ...(c.fadeOut ? { fadeOut: c.fadeOut } : {}),
        ...(x > EPS ? { transitionIn: { kind: 'dissolve' as const, duration: x } } : {})
      }
    })
    // A muted track's pieces are left out (not written at -inf).
    const music = all.filter((c) => Number.isFinite(c.gainDb))
    if (music.some((c) => c.transitionIn)) {
      // Crossfaded pieces overlap; most editors want one clip per track position, so alternate two tracks.
      const one = music.filter((_, i) => i % 2 === 0).map((c) => ({ ...c, transitionIn: undefined }))
      const two = music.filter((_, i) => i % 2 === 1).map((c) => ({ ...c, transitionIn: undefined }))
      notes.add('Music crossfades: overlapping pieces are on two tracks (fades are kept)')
      audio.push({ kind: 'audio', name: 'Music A', clips: one }, { kind: 'audio', name: 'Music B', clips: two })
    } else if (music.length) audio.push({ kind: 'audio', name: 'Music', clips: music })
  }
  if (mix.master !== 0 || mix.limiter) notes.add('Master level, limiter and master EQ')
  if (a.texts?.length) notes.add('Titles and text scripts')
  if (a.layers?.length) notes.add('Overlay layers')
  if (project.render.background && project.render.background !== '#000000') notes.add('Background colour')

  const markers: IxMarker[] = (a.markers ?? []).map((m) => ({
    at: m.t,
    duration: m.end != null && m.end > m.t ? m.end - m.t : 0,
    name: m.name,
    color: m.color,
    ...(m.note ? { note: m.note } : {})
  }))

  return {
    name,
    fps,
    width: Number.isFinite(w) && w > 0 ? w : 1920,
    height: Number.isFinite(h) && h > 0 ? h : 1080,
    duration: a.duration,
    video,
    audio,
    markers,
    notTranslated: [...notes].sort()
  }
}

/** How many clips refer to media that won't relink (protected, missing, removed). */
export function offlineCounts(t: IxTimeline): Record<Exclude<IxOffline, 'filler'>, number> {
  const out = { protected: 0, missing: 0, removed: 0 }
  for (const tr of [...t.video, ...t.audio]) for (const c of tr.clips) if (c.offline && c.offline !== 'filler') out[c.offline]++
  return out
}
