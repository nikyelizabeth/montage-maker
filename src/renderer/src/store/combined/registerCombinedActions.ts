/**
 * Registers Combined lifecycle command handlers. Call once from the editor host (App) when Music Studio is available.
 * Returns an unregister function. Navigation for openMusicArrangement is supplied by the host.
 */
import { registerCommands } from '../commands'
import { applyCombinedAction, type CombinedNavigate } from './applyCombinedActions'
import type { CombinedActionCommandId } from '../../../../shared/commandsCombinedActions'

export type CombinedActionsHost = {
  /** Switch studio after Open associated music arrangement (and optionally open Arrange view). */
  onNavigateMusic?: (nav: CombinedNavigate) => void
  /** Surface a refusal reason (toast / notice). */
  onRefuse?: (reason: string) => void
}

export function registerCombinedActions(host: CombinedActionsHost = {}): () => void {
  const run = (id: CombinedActionCommandId) => () => {
    const out = applyCombinedAction(id)
    if (out.kind === 'navigate') {
      host.onNavigateMusic?.(out)
      return
    }
    if (out.reason) host.onRefuse?.(out.reason)
  }
  return registerCommands({
    'combined.addVideo': { run: run('combined.addVideo') },
    'combined.createSynced': { run: run('combined.createSynced') },
    'combined.attachMusic': { run: run('combined.attachMusic') },
    'combined.useSongInMontage': { run: run('combined.useSongInMontage') },
    'combined.openMusicArrangement': { run: run('combined.openMusicArrangement') }
  })
}
