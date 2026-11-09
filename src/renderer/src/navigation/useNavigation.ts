import { useCallback, useMemo, useReducer } from 'react'
import type { WorkspaceMode } from '../../../shared/workspaceMode'
import { initialNav, launchStudio, navReduce, studioSwitch, type Flags, type NavState, type View } from './navState'

export interface Navigation {
  state: NavState
  /** Show a page, or the editor with 'montage'. The studio is unchanged. */
  openPage: (page: View) => void
  /** Show a studio's editor. remember = persist it with its layouts (false for a studio behind a feature flag). */
  openStudio: (studio: WorkspaceMode) => { remember: boolean }
  /** A project was opened or created: leave Home for the editor; any other page stays. */
  enterEditor: () => void
  /** Startup page from the launch preference; returns the studio to remember, if any. */
  launch: (hub: boolean, view: View | 'music') => WorkspaceMode | null
  back: () => void
}

/**
 * The navigation store for App (see navState.ts for the contract). Actions are stable across renders, so they are safe
 * in useCallback/useMemo deps. Persisting a remembered studio (settings.ui.workspaceMode + layouts + windows) stays with
 * the caller, which owns settings; this hook only decides whether to.
 */
export function useNavigation(flags: Flags): Navigation {
  const [state, dispatch] = useReducer(navReduce, initialNav)
  const musicStudio = flags.musicStudio
  const openPage = useCallback((page: View) => dispatch({ type: 'openPage', page }), [])
  const openStudio = useCallback(
    (studio: WorkspaceMode) => {
      dispatch({ type: 'openStudio', studio })
      return studioSwitch(studio, { musicStudio })
    },
    [musicStudio]
  )
  const enterEditor = useCallback(() => dispatch({ type: 'enterEditor' }), [])
  const launch = useCallback((hub: boolean, view: View | 'music') => {
    dispatch({ type: 'launch', hub, view })
    return launchStudio(hub, view)
  }, [])
  const back = useCallback(() => dispatch({ type: 'back' }), [])
  return useMemo(() => ({ state, openPage, openStudio, enterEditor, launch, back }), [state, openPage, openStudio, enterEditor, launch, back])
}
