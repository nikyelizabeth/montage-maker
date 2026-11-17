import { useSyncExternalStore } from 'react'
import type { BarMenu } from './MenuBar'
import { getBindingsVersion, subscribeBindings } from '../store/commands'

interface Props {
  /** Builds the menu rows from the current bindings (resolveMenu omits unbound rows); called on every render of this component. */
  resolve: () => BarMenu[]
  children: (menus: BarMenu[]) => React.ReactNode
}

/**
 * Owns the command-bindings subscription for the menu row. Late mounts (e.g. MediaPlayer registering player.*) must make their
 * rows appear, but a binding change may only re-render the menus: if App subscribed, every register/unregister re-rendered the
 * studios, whose effect cleanups re-register commands during the commit and React gave up with "Maximum update depth" (issue 185).
 */
export function MenuBarBindings({ resolve, children }: Props): React.JSX.Element {
  useSyncExternalStore(subscribeBindings, getBindingsVersion)
  return <>{children(resolve())}</>
}
