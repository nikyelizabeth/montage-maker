import { useEffect } from 'react'
import type { CommandContext } from '../../../shared/commands'
import { setCommandContext } from '../store/commandContext'

/** Publishes App's CommandContext to `store/commandContext` (a component, because App returns early before its context exists). */
export function CommandContextMirror({ ctx }: { ctx: CommandContext }): null {
  useEffect(() => { setCommandContext(ctx) })
  useEffect(() => () => setCommandContext(null), [])
  return null
}
