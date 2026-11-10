/**
 * UX-cross-app-handoff: renderer side of "Edit audio in Music Studio". The pure rules are in shared/handoff.ts; this applies them
 * as ONE undo step each (store.edit) and asks main to render the linked music track (audio:derive:clips, op 'bounce').
 * Returns an error text (or '' when it worked) so the caller can show it; nothing is applied on failure.
 */
import { completeHandoff, linkStatus, revertHandoff, startHandoff, unlinkHandoff, type LinkStatus } from '../../../shared/handoff'
import { sectionRefs } from '../../../shared/audioPlayback'
import { planDerived } from '../../../shared/music/derivedAudio'
import { readMusic } from '../../../shared/music/model'
import type { MusicSource } from '../../../shared/music/sources'
import type { AudioTrack, Project } from '../../../shared/types'
import * as store from './project'

const newId = (p: string): string => `${p}-${crypto.randomUUID()}`
let busy = false

/** Replaces the parts a hand-off step changes (music section, audio list, soundtrack pieces) in one edit. */
function apply(label: string, next: Project): void {
  store.edit(label, (d) => {
    d.music = next.music as typeof d.music
    d.audio = next.audio as typeof d.audio
    if (next.arrangement.music) d.arrangement.music = next.arrangement.music as typeof d.arrangement.music
    d.arrangement.edited = true
  })
}

export function pieceLinkStatus(pieceId: string): LinkStatus {
  return linkStatus(store.getState().project, pieceId)
}

/** Sends the piece to the Music Studio (adds a linked audio track there). The audio file and the piece are untouched until a bounce. */
export function sendToMusicStudio(pieceId: string): string {
  const r = startHandoff(store.getState().project, pieceId, { trackId: newId('ho-track'), clipId: newId('ho-clip'), sourceId: newId('ho-src') })
  if (!r.ok) return r.reason
  apply('Edit audio in Music Studio', r.project)
  // App listens for this and opens the Music Studio (the project stays the same; only the studio view changes).
  window.dispatchEvent(new CustomEvent('mm:open-studio', { detail: 'music' }))
  return ''
}

/** Renders the linked music track to a NEW file and makes the piece play it. The original audio stays; undo brings it back. */
export async function bounceBack(pieceId: string): Promise<string> {
  if (busy) return 'Another hand-off is being made.'
  busy = true
  try {
    const before = store.getState().project
    const link = before.arrangement.music?.find((m) => m.id === pieceId)?.link
    const music = readMusic(before.music)
    if (!link || music.status !== 'ok') return 'This piece is not linked to the Music Studio.'
    const planned = planDerived(music.section, 'bounce', [link.clipId])
    if (!planned.ok) return planned.reason
    const serial = store.getDocumentSerial()
    const reply = (await window.api.audio.derive.clips(music.section, 'bounce', [link.clipId], sectionRefs(planned.plan.renderSection))) as { ok?: boolean; error?: string; made?: { source: MusicSource } } | undefined
    if (!reply?.ok || !reply.made) return reply?.error ?? 'The audio could not be made.'
    if (serial !== store.getDocumentSerial()) return 'The project changed while the audio was being made. Nothing was changed.'
    const s = reply.made.source
    const bounce: AudioTrack = { id: newId('ho-audio'), path: s.ref, name: s.name, title: `${planned.plan.name}`, duration: s.duration }
    const r = completeHandoff(store.getState().project, pieceId, bounce)
    if (!r.ok) return r.reason
    apply('Use edited audio from Music Studio', r.project)
    return ''
  } catch (e) {
    return e instanceof Error ? e.message : 'The audio could not be made.'
  } finally {
    busy = false
  }
}

export function revertToOriginal(pieceId: string): string {
  const r = revertHandoff(store.getState().project, pieceId)
  if (!r.ok) return r.reason
  apply('Back to the original audio', r.project)
  return ''
}

export function unlinkPiece(pieceId: string): void {
  apply('Unlink from Music Studio', unlinkHandoff(store.getState().project, pieceId))
}
