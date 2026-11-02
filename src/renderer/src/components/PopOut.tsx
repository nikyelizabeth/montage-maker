import { PANEL_TITLES, parseKey, type WindowKey } from '../../../shared/workspace'

/** Shows a panel (`properties`) or one section of it (`properties:sound`) in a window of its own (D3.6). Editor only. */
export function PopOutButton({ id, label }: { id: WindowKey; label?: string }): React.JSX.Element | null {
  const k = parseKey(id)
  if (!k || window.location.search.includes('view=')) return null
  const name = label ?? (k.section ?? PANEL_TITLES[k.panel])
  return (
    <button className="icon-btn" aria-label={`Show ${name} in its own window`} title={`Show ${name} in a window of its own (for a second monitor)`} onClick={() => void window.api.workspace.popOut(id)}>
      ⧉
    </button>
  )
}

/** What the docked slot shows while its content is in a window of its own. */
export function Detached({ id, what }: { id: WindowKey; what: string }): React.JSX.Element {
  return (
    <div className="panel-detached">
      <span>{what} is shown in a separate window.</span>
      <button onClick={() => void window.api.workspace.dock(id)}>Dock back</button>
    </div>
  )
}
