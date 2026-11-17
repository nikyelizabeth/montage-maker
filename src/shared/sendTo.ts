/**
 * CX-5 Send-to foundation: cross-studio send via the document/link model (live vs copy).
 * Pure and immutable. Project-level helpers keep one project / multiple workspaces; later studios
 * register as extension targets (unavailable until built). Callers apply one undo step via store.edit.
 * Spec: docs/spec/2026-11-05-document-link-model.md; UX: docs/spec/ux-guidelines.md (live link vs copy).
 */
import type { Project } from './types'
import {
  addLink,
  type AssetLink,
  type DocumentSet,
  type LinkMode,
  undoOwner
} from './documents/model'
import { useSongInMontage } from './commandsCombinedActions'
import { startHandoff, type HandoffIds } from './handoff'
import { applyMusicCommand, readMusic } from './music/model'
import { hasMusicData } from './projectKind'

/** User-facing transfer mode shown as a badge. Maps onto document LinkMode. */
export type SendTransferMode = 'live' | 'copy'

/** Studio / surface a send can target. Later studios stay listed but unavailable. */
export type SendToStudio = 'video' | 'music' | 'music-video' | 'live' | 'documents' | 'library' | 'player'

export type SendKind =
  | 'song-to-video'
  | 'clip-audio-to-music'
  | 'image-to-live'
  | 'script-to-teleprompter'

export interface SendToTarget {
  id: string
  kind: SendKind
  studio: SendToStudio
  label: string
  /** False = dark / labelled unavailable (extension point). */
  available: boolean
  reasonUnavailable?: string
}

/** Built-in targets. Image→Live and script→teleprompter stay unavailable until those studios ship. */
export const SEND_TO_TARGETS: readonly SendToTarget[] = [
  { id: 'song-to-video', kind: 'song-to-video', studio: 'video', label: 'Send song to Video (live link)', available: true },
  { id: 'song-to-video-copy', kind: 'song-to-video', studio: 'video', label: 'Send song to Video (copy)', available: true },
  { id: 'clip-audio-to-music', kind: 'clip-audio-to-music', studio: 'music', label: 'Send clip audio to Music (live link)', available: true },
  { id: 'clip-audio-to-music-copy', kind: 'clip-audio-to-music', studio: 'music', label: 'Send clip audio to Music (copy)', available: true },
  {
    id: 'image-to-live',
    kind: 'image-to-live',
    studio: 'live',
    label: 'Send image to Live',
    available: false,
    reasonUnavailable: 'Live Studio is not available in this build yet.'
  },
  {
    id: 'script-to-teleprompter',
    kind: 'script-to-teleprompter',
    studio: 'documents',
    label: 'Send script to teleprompter',
    available: false,
    reasonUnavailable: 'Documents / teleprompter is not available in this build yet.'
  }
]

export function sendTransferBadge(mode: SendTransferMode): 'Live link' | 'Copy' {
  return mode === 'live' ? 'Live link' : 'Copy'
}

/** Document link mode for a user transfer: live follows the target; copy is a frozen snapshot. */
export function linkModeForTransfer(mode: SendTransferMode): LinkMode {
  return mode === 'live' ? 'live' : 'frozen'
}

export type SendToDocRequest = {
  linkId: string
  from: string
  to: string
  mode: SendTransferMode
  /** Required when mode is copy (frozen content hash of the rendered/copied asset). */
  frozenHash?: string
}

export type SendToDocOk = {
  ok: true
  set: DocumentSet
  link: AssetLink
  badge: 'Live link' | 'Copy'
  undoDocumentId: string
  label: string
}
export type SendToDocFail = { ok: false; reason: string }
export type SendToDocResult = SendToDocOk | SendToDocFail

/**
 * Add a send-to link on a DocumentSet (SA4). Refuses cycles, profile/protected violations, and copy without a hash.
 * Undo belongs to the owner document (never crosses documents).
 */
export function applySendToDocument(set: DocumentSet, req: SendToDocRequest): SendToDocResult {
  const mode = linkModeForTransfer(req.mode)
  if (mode === 'frozen' && !req.frozenHash) {
    return { ok: false, reason: 'A copy send needs a content hash for the frozen asset.' }
  }
  const link: AssetLink = {
    id: req.linkId,
    from: req.from,
    to: req.to,
    mode,
    ...(mode === 'frozen' ? { frozenHash: req.frozenHash } : {})
  }
  const added = addLink(set, link)
  if ('refused' in added) {
    return { ok: false, reason: `Send refused: ${added.refused}.` }
  }
  return {
    ok: true,
    set: added.set,
    link,
    badge: sendTransferBadge(req.mode),
    undoDocumentId: undoOwner({ kind: 'link-add', owner: req.from }),
    label: req.mode === 'live' ? 'Send (live link)' : 'Send (copy)'
  }
}

export type SendToProjectOk = {
  ok: true
  project: Project
  label: string
  mode: SendTransferMode
  badge: 'Live link' | 'Copy'
  changed: boolean
  /** Pre-edit snapshot for tests / callers that record undo themselves. */
  before: Project
}
export type SendToProjectFail = { ok: false; reason: string }
export type SendToProjectResult = SendToProjectOk | SendToProjectFail

const no = (reason: string): SendToProjectFail => ({ ok: false, reason })

function snapshot(p: Project): Project {
  return structuredClone(p) as Project
}

/**
 * Send song → Video. Live: marks the song for Montage use (same as combined.useSongInMontage) and keeps a live bridge.
 * Copy: same readiness mark plus an explicit copy badge record under music.combined.sendTo (no second project file).
 */
export function sendSongToVideo(project: Project, mode: SendTransferMode = 'live'): SendToProjectResult {
  const before = snapshot(project)
  if (!hasMusicData(project)) return no('This project has no song to send to Video yet.')
  const base = useSongInMontage(project)
  if (!base.ok) return no(base.reason)
  if (mode === 'live') {
    return {
      ok: true,
      project: base.project,
      label: 'Send song to Video (live link)',
      mode,
      badge: 'Live link',
      changed: base.changed,
      before
    }
  }
  // Copy: ensure bridge + record transfer mode without deleting music.
  const music = base.project.music
  if (!music || typeof music !== 'object' || Array.isArray(music)) {
    return no('The music part of this project cannot be edited here; it is kept unchanged.')
  }
  const section = { ...(music as Record<string, unknown>) }
  const prevCombined =
    section.combined && typeof section.combined === 'object' && !Array.isArray(section.combined)
      ? { ...(section.combined as Record<string, unknown>) }
      : {}
  const prevSend =
    prevCombined.sendTo && typeof prevCombined.sendTo === 'object' && !Array.isArray(prevCombined.sendTo)
      ? { ...(prevCombined.sendTo as Record<string, unknown>) }
      : {}
  if (prevSend.songToVideo === 'copy' && !base.changed) {
    return {
      ok: true,
      project: base.project,
      label: 'Send song to Video (copy)',
      mode,
      badge: 'Copy',
      changed: false,
      before
    }
  }
  section.combined = { ...prevCombined, sendTo: { ...prevSend, songToVideo: 'copy' } }
  const next = snapshot(base.project)
  next.music = section
  return {
    ok: true,
    project: next,
    label: 'Send song to Video (copy)',
    mode,
    badge: 'Copy',
    changed: true,
    before
  }
}

/**
 * Send soundtrack clip audio → Music Studio.
 * Live: existing hand-off link (piece.link); original audio kept.
 * Copy: adds an independent music track/clip from the same file without linking the piece (no live follow).
 */
export function sendClipAudioToMusic(
  project: Project,
  pieceId: string,
  ids: HandoffIds,
  mode: SendTransferMode = 'live'
): SendToProjectResult {
  const before = snapshot(project)
  if (mode === 'live') {
    const r = startHandoff(project, pieceId, ids)
    if (!r.ok) return no(r.reason)
    const changed = r.project !== project && JSON.stringify(r.project) !== JSON.stringify(project)
    return {
      ok: true,
      project: r.project,
      label: 'Send clip audio to Music (live link)',
      mode,
      badge: 'Live link',
      changed,
      before
    }
  }
  // Copy: same media into Music without setting piece.link.
  const piece = project.arrangement.music?.find((m) => m.id === pieceId)
  if (!piece) return no('That piece is not on the edited soundtrack.')
  if (piece.link) {
    return {
      ok: true,
      project,
      label: 'Send clip audio to Music (copy)',
      mode,
      badge: 'Copy',
      changed: false,
      before
    }
  }
  const audio = project.audio.find((a) => a.id === piece.sourceId)
  if (!audio || audio.missing) return no('The audio file of this piece is missing, so it cannot be sent to Music Studio.')
  const read = readMusic(project.music)
  if (read.status === 'corrupt' || read.status === 'newer') {
    return no('The music part of this project cannot be edited here; it is kept unchanged.')
  }
  const rate = read.status === 'ok' ? read.section.sampleRate : 48000
  const batch = applyMusicCommand(project.music, {
    op: 'batch',
    label: 'Send clip audio to Music (copy)',
    commands: [
      { op: 'addTrack', id: ids.trackId, name: `${audio.title ?? audio.name} (copy)`, type: 'audio' },
      {
        op: 'addClip',
        trackId: ids.trackId,
        clip: {
          id: ids.clipId,
          media: { kind: 'music', id: ids.sourceId },
          sourceStart: Math.round(piece.in * rate),
          length: Math.max(1, Math.round(piece.duration * rate)),
          start: 0
        },
        source: {
          id: ids.sourceId,
          ref: audio.path,
          name: audio.name,
          duration: audio.duration,
          channels: 2,
          sampleRate: rate
        }
      }
    ]
  })
  if (!batch.ok) return no(batch.reason)
  const next = snapshot(project)
  next.music = batch.section as unknown as Record<string, unknown>
  // Intentionally no piece.link — copy does not follow Music edits.
  return {
    ok: true,
    project: next,
    label: 'Send clip audio to Music (copy)',
    mode,
    badge: 'Copy',
    changed: true,
    before
  }
}

/** Refuse unavailable extension targets with a stable reason (never mock as done). */
export function refuseUnavailableSend(kind: SendKind): SendToProjectFail {
  const t = SEND_TO_TARGETS.find((x) => x.kind === kind && !x.available)
  return no(t?.reasonUnavailable ?? 'That Send-to target is not available in this build yet.')
}

/** Command ids registered for Ctrl K (SU-4). */
export const SEND_TO_COMMAND_IDS = [
  'sendTo.songToVideoLive',
  'sendTo.songToVideoCopy',
  'sendTo.clipAudioToMusicLive',
  'sendTo.clipAudioToMusicCopy',
  'sendTo.imageToLive',
  'sendTo.scriptToTeleprompter'
] as const

export type SendToCommandId = (typeof SEND_TO_COMMAND_IDS)[number]
