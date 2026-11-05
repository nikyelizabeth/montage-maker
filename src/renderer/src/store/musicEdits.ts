import { current, castDraft } from 'immer'
import { applyMusicCommand, commandLabel, type MusicCommand } from '../../../shared/music/model'
import type { Project } from '../../../shared/types'
import * as store from './project'

/**
 * Runs one music command as one step of the single project history, scope `music` (workspace-lifecycle rules 1-4).
 * Only `Project.music` is written, so video data and video steps are never touched. Returns null on success or the
 * reason it was refused (unsupported track, newer/corrupt section, bad value); a refusal changes nothing.
 */
export function musicCommand(cmd: MusicCommand, opts: { coalesce?: string } = {}): string | null {
  let refused: string | null = null
  store.edit(
    commandLabel(cmd),
    (d) => {
      const r = applyMusicCommand((current(d) as Project).music, cmd)
      if (!r.ok) {
        refused = r.reason
        return
      }
      d.music = castDraft(r.section)
    },
    { scope: 'music', ...(opts.coalesce ? { coalesce: opts.coalesce, sticky: true } : {}) }
  )
  return refused
}
