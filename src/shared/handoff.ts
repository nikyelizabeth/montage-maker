/**
 * UX-cross-app-handoff (checkpoints 1, 3, 4): send a soundtrack piece to the Music Studio and get it back updated.
 * Pure and immutable: every function returns a new project (or a reason) and never touches the input. The link lives on the
 * piece (`MusicClip.link`); the music side is the project's own `music` section (one project, no second file). Non-destructive:
 * the original `AudioTrack` stays in `project.audio`; a bounce adds a new one and the piece points at it; revert/unlink keep both.
 */
import type { AudioTrack, Project } from './types'
import type { AudioLink, MusicClip as VideoMusicClip } from './montage/model'
import { applyMusicCommand, readMusic, type MusicSection } from './music/model'

/** Stills: "Edit in Image Studio" lives with the other hand-offs (path-only request, no fake round trip). */
export { requestImageHandoff, type ImageHandoffResult } from './imageStudio'

export type HandoffResult ={ ok: true; project: Project; link: AudioLink } | { ok: false; reason: string }
export type LinkStatus = 'none' | 'ok' | 'stale' | 'missing'

export interface HandoffIds { trackId: string; clipId: string; sourceId: string }

const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

function pieceOf(p: Project, pieceId: string): VideoMusicClip | undefined {
  return p.arrangement.music?.find((m) => m.id === pieceId)
}

/** The music track's clips and sources the link depends on, as a string; it changes when the music side is edited. */
export function musicSignature(p: Project, link: AudioLink): string | null {
  const read = readMusic(p.music)
  if (read.status !== 'ok') return null
  const track = read.section.tracks.find((t) => t.id === link.trackId)
  if (!track) return null
  const clips = track.clips ?? []
  const used = new Set(clips.map((c) => (c.media.kind === 'music' ? c.media.id : '')))
  const sources = (read.section.sources ?? []).filter((s) => used.has(s.id))
  return JSON.stringify({ clips, sources, gainDb: track.gainDb, inserts: track.inserts ?? null })
}

/** Sends the piece to the Music Studio: adds an audio track holding it in `project.music` and links the piece. Idempotent when already linked. */
export function startHandoff(project: Project, pieceId: string, ids: HandoffIds): HandoffResult {
  const piece = pieceOf(project, pieceId)
  if (!piece) return no('That piece is not on the edited soundtrack.')
  if (piece.link) return { ok: true, project, link: piece.link }
  const audio = project.audio.find((a) => a.id === piece.sourceId)
  if (!audio || audio.missing) return no('The audio file of this piece is missing, so it cannot be edited in the Music Studio.')
  const read = readMusic(project.music)
  if (read.status === 'corrupt' || read.status === 'newer') return no('The music part of this project cannot be edited here; it is kept unchanged.')
  const rate = read.status === 'ok' ? read.section.sampleRate : 48000
  const batch = applyMusicCommand(project.music, {
    op: 'batch',
    label: 'Edit audio in Music Studio',
    commands: [
      { op: 'addTrack', id: ids.trackId, name: audio.title ?? audio.name, type: 'audio' },
      {
        op: 'addClip',
        trackId: ids.trackId,
        clip: { id: ids.clipId, media: { kind: 'music', id: ids.sourceId }, sourceStart: Math.round(piece.in * rate), length: Math.max(1, Math.round(piece.duration * rate)), start: 0 },
        source: { id: ids.sourceId, ref: audio.path, name: audio.name, duration: audio.duration, channels: 2, sampleRate: rate }
      }
    ]
  })
  if (!batch.ok) return no(batch.reason)
  const link: AudioLink = { studio: 'music', trackId: ids.trackId, clipId: ids.clipId, originalSourceId: piece.sourceId, originalIn: piece.in }
  const next = structuredClone(project) as Project
  next.music = batch.section as unknown as Record<string, unknown>
  const np = pieceOf(next, pieceId)!
  np.link = link
  return { ok: true, project: next, link }
}

/** The bounce came back: the piece now plays `bounce` (a new audio track, added if absent); the original stays. */
export function completeHandoff(project: Project, pieceId: string, bounce: AudioTrack): HandoffResult {
  const piece = pieceOf(project, pieceId)
  if (!piece?.link) return no('This piece is not linked to the Music Studio.')
  if (bounce.id === piece.link.originalSourceId) return no('The bounce must be a new audio track, never the original.')
  const sig = musicSignature(project, piece.link)
  if (sig === null) return no('The linked Music Studio track is missing.')
  const next = structuredClone(project) as Project
  if (!next.audio.some((a) => a.id === bounce.id)) next.audio.push({ ...bounce })
  const np = pieceOf(next, pieceId)!
  np.sourceId = bounce.id
  np.in = 0
  np.duration = Math.min(np.duration, bounce.duration)
  np.link = { ...piece.link, bouncedSourceId: bounce.id, bouncedSignature: sig }
  return { ok: true, project: next, link: np.link }
}

/** Back to the original audio; the link and the bounce are kept (a later bounce can replace it again). */
export function revertHandoff(project: Project, pieceId: string): HandoffResult {
  const piece = pieceOf(project, pieceId)
  if (!piece?.link) return no('This piece is not linked to the Music Studio.')
  if (!project.audio.some((a) => a.id === piece.link!.originalSourceId)) return no('The original audio is no longer in the project.')
  const next = structuredClone(project) as Project
  const np = pieceOf(next, pieceId)!
  np.sourceId = piece.link.originalSourceId
  np.in = piece.link.originalIn
  np.link = { ...piece.link }
  delete np.link.bouncedSourceId
  delete np.link.bouncedSignature
  return { ok: true, project: next, link: np.link }
}

/** Removes the link only. What the piece plays now, the music track and every audio file are left exactly as they are. */
export function unlinkHandoff(project: Project, pieceId: string): Project {
  const next = structuredClone(project) as Project
  const np = pieceOf(next, pieceId)
  if (np) delete np.link
  return next
}

/** `missing`: the music track/clip is gone (or the music part unreadable); `stale`: the music side changed after the last bounce. */
export function linkStatus(project: Project, pieceId: string): LinkStatus {
  const link = pieceOf(project, pieceId)?.link
  if (!link) return 'none'
  const read = readMusic(project.music)
  if (read.status !== 'ok') return 'missing'
  const sec: MusicSection = read.section
  const clip = sec.tracks.find((t) => t.id === link.trackId)?.clips?.find((c) => c.id === link.clipId)
  if (!clip) return 'missing'
  if (!link.bouncedSourceId) return 'ok'
  return musicSignature(project, link) === link.bouncedSignature ? 'ok' : 'stale'
}

/** Every linked piece with a status other than `ok` (checked when a project opens). */
export function problemLinks(project: Project): Array<{ pieceId: string; status: LinkStatus }> {
  const out: Array<{ pieceId: string; status: LinkStatus }> = []
  for (const m of project.arrangement.music ?? []) {
    if (!m.link) continue
    const status = linkStatus(project, m.id)
    if (status !== 'ok') out.push({ pieceId: m.id, status })
  }
  return out
}
