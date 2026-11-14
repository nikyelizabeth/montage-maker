/**
 * R13-combined-actions: apply Combined lifecycle commands as one undo step each (or navigate only).
 * Pure transforms live in shared/commandsCombinedActions.ts. Mount registerCombinedActions from App when wiring.
 */
import type { Project } from '../../../../shared/types'
import {
  addVideoToMusicProject,
  attachMusicSession,
  createSyncedMusicVideo,
  openAssociatedMusicArrangement,
  useSongInMontage,
  type CombinedActionCommandId,
  type CombinedActionResult
} from '../../../../shared/commandsCombinedActions'
import * as store from '../project'

export type CombinedNavigate = { kind: 'navigate'; studio: 'music' }
export type CombinedApplyOutcome = { kind: 'edit'; reason: string | null } | CombinedNavigate

function applyMusicOnly(r: CombinedActionResult): string | null {
  if (!r.ok) return r.reason
  if (!r.changed) return null
  const music = r.project.music
  store.edit(r.label, (d) => {
    d.music = music
  })
  return null
}

/**
 * Run a Combined action. Mutations use one `store.edit`. `openMusicArrangement` returns a navigate intent
 * for the host (App.switchStudio('music') + music.viewArrange); it does not mutate.
 */
export function applyCombinedAction(id: CombinedActionCommandId, project: Project = store.getState().project): CombinedApplyOutcome {
  switch (id) {
    case 'combined.addVideo':
      return { kind: 'edit', reason: applyMusicOnly(addVideoToMusicProject(project)) }
    case 'combined.createSynced':
      return { kind: 'edit', reason: applyMusicOnly(createSyncedMusicVideo(project)) }
    case 'combined.attachMusic':
      return { kind: 'edit', reason: applyMusicOnly(attachMusicSession(project)) }
    case 'combined.useSongInMontage':
      return { kind: 'edit', reason: applyMusicOnly(useSongInMontage(project)) }
    case 'combined.openMusicArrangement': {
      const r = openAssociatedMusicArrangement(project)
      if (!r.ok) return { kind: 'edit', reason: r.reason }
      return { kind: 'navigate', studio: 'music' }
    }
  }
}
