/**
 * R13-send-to: apply Send-to commands as one undo step each (store.edit), or refuse.
 * Pure transforms live in shared/sendTo.ts. Mount registerSendTo from App when wiring.
 */
import type { Project } from '../../../shared/types'
import {
  refuseUnavailableSend,
  sendClipAudioToMusic,
  sendSongToVideo,
  type SendToCommandId,
  type SendToProjectResult
} from '../../../shared/sendTo'
import * as store from './project'

export type SendToSelection = {
  /** Soundtrack piece id for clip→Music sends. */
  pieceId?: string
}

export type SendToApplyHost = {
  /** Mint stable ids for a new Music hand-off / copy track. */
  newIds?: () => { trackId: string; clipId: string; sourceId: string }
  selection?: () => SendToSelection
}

function applyProject(r: SendToProjectResult): string | null {
  if (!r.ok) return r.reason
  if (!r.changed) return null
  store.edit(r.label, (d) => {
    d.music = r.project.music as typeof d.music
    d.audio = r.project.audio as typeof d.audio
    if (r.project.arrangement.music) d.arrangement.music = r.project.arrangement.music as typeof d.arrangement.music
    d.arrangement.edited = true
  })
  return null
}

const defaultIds = (): { trackId: string; clipId: string; sourceId: string } => ({
  trackId: `ho-track-${crypto.randomUUID()}`,
  clipId: `ho-clip-${crypto.randomUUID()}`,
  sourceId: `ho-src-${crypto.randomUUID()}`
})

/**
 * Run a Send-to command. Mutations use one `store.edit`. Unavailable targets refuse without writing.
 */
export function applySendTo(
  id: SendToCommandId,
  project: Project = store.getState().project,
  host: SendToApplyHost = {}
): { reason: string | null; badge?: 'Live link' | 'Copy' } {
  switch (id) {
    case 'sendTo.songToVideoLive': {
      const r = sendSongToVideo(project, 'live')
      return { reason: applyProject(r), badge: r.ok ? r.badge : undefined }
    }
    case 'sendTo.songToVideoCopy': {
      const r = sendSongToVideo(project, 'copy')
      return { reason: applyProject(r), badge: r.ok ? r.badge : undefined }
    }
    case 'sendTo.clipAudioToMusicLive':
    case 'sendTo.clipAudioToMusicCopy': {
      const pieceId = host.selection?.().pieceId
      if (!pieceId) return { reason: 'Select a soundtrack piece first.' }
      const mode = id === 'sendTo.clipAudioToMusicLive' ? 'live' : 'copy'
      const r = sendClipAudioToMusic(project, pieceId, (host.newIds ?? defaultIds)(), mode)
      return { reason: applyProject(r), badge: r.ok ? r.badge : undefined }
    }
    case 'sendTo.imageToLive':
      return { reason: refuseUnavailableSend('image-to-live').reason }
    case 'sendTo.scriptToTeleprompter':
      return { reason: refuseUnavailableSend('script-to-teleprompter').reason }
  }
}
