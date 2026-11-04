import { hasBinding, runCommand } from './commands'
import { EMPTY_STATE_COMMANDS, type EmptyAction } from '../../../shared/emptyStates'

/**
 * Run an empty-state action that names a command. In the editor window the command registry runs the very command the menu
 * runs; in a pop-out (no handlers bound there) the editor is asked to run it. Returns where it went, or null if the action has no
 * command or the command is not one the empty states may use.
 */
export async function runEmptyCommand(action: EmptyAction, remote: (name: string, args: unknown, focus: boolean) => void): Promise<'local' | 'editor' | null> {
  const id = action.command
  if (!id || !EMPTY_STATE_COMMANDS.includes(id)) return null
  if (hasBinding(id)) {
    await runCommand(id)
    return 'local'
  }
  remote('command', id, true)
  return 'editor'
}
