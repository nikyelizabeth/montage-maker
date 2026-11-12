import { useSyncExternalStore } from 'react'
import type { CommandContext } from '../../../shared/commands'

/**
 * Read-only mirror of the CommandContext App.tsx builds each render (UX audit F15), so components deep in the tree
 * (the Music transport, also mounted in the pop-out) can ask `commandState` without prop drilling. App.tsx is the only writer;
 * a window without App (the music pop-out) leaves it null and the reader supplies a minimal context.
 */
let current: CommandContext | null = null
const listeners = new Set<() => void>()

export function setCommandContext(ctx: CommandContext | null): void {
  if (current && ctx && sameContext(current, ctx)) return
  current = ctx
  for (const l of listeners) l()
}

export function getCommandContext(): CommandContext | null {
  return current
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useCommandContext(): CommandContext | null {
  return useSyncExternalStore(subscribe, getCommandContext)
}

function sameContext(a: CommandContext, b: CommandContext): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
