/**
 * Registers Send-to command handlers (SU-4 Ctrl K). Call once from the editor host (App) when ready.
 * Returns an unregister function. Selection for clip→Music is supplied by the host.
 */
import { registerCommands } from './commands'
import { applySendTo, type SendToApplyHost } from './sendToApply'
import type { SendToCommandId } from '../../../shared/sendTo'

export type SendToHost = SendToApplyHost & {
  /** Surface a refusal reason (toast / notice). */
  onRefuse?: (reason: string) => void
  /** Optional: show the live/copy badge after a successful send. */
  onBadge?: (badge: 'Live link' | 'Copy') => void
}

export function registerSendTo(host: SendToHost = {}): () => void {
  const run = (id: SendToCommandId) => () => {
    const out = applySendTo(id, undefined, host)
    if (out.reason) host.onRefuse?.(out.reason)
    else if (out.badge) host.onBadge?.(out.badge)
  }
  return registerCommands({
    'sendTo.songToVideoLive': { run: run('sendTo.songToVideoLive') },
    'sendTo.songToVideoCopy': { run: run('sendTo.songToVideoCopy') },
    'sendTo.clipAudioToMusicLive': { run: run('sendTo.clipAudioToMusicLive') },
    'sendTo.clipAudioToMusicCopy': { run: run('sendTo.clipAudioToMusicCopy') },
    'sendTo.imageToLive': { run: run('sendTo.imageToLive') },
    'sendTo.scriptToTeleprompter': { run: run('sendTo.scriptToTeleprompter') }
  })
}
