import { parseKey, PANEL_TITLES, type WindowKey } from '../../../shared/workspace'

interface Props {
  id: WindowKey
  /** The name shown on the rail. */
  title: string
  /** `vertical`: a rail in a side column (rotated label). `horizontal`: a strip in a row. */
  direction: 'vertical' | 'horizontal'
  /** A section row (header only) instead of a region rail. */
  row?: boolean
  /** A whole-page view (Jobs, Browser): a one-line banner at the top of the page, not a centred block. */
  banner?: boolean
}

/**
 * What a region or section shows while its content is in a window of its own: one 24 px control row with the name and
 * two real buttons, Focus window and Dock (plan 7.2). It replaces the old full-height "shown in a separate window" block.
 */
export function DetachedRail({ id, title, direction, row, banner }: Props): React.JSX.Element | null {
  const k = parseKey(id)
  if (!k) return null
  const name = title || (k.section ?? PANEL_TITLES[k.panel])
  return (
    <div className={`detached-rail ${row || banner ? 'row' : direction}${banner ? ' banner' : ''}`} role="group" aria-label={`${name} is in a separate window`}>
      <span className="detached-rail-label" title={`${name} is in a separate window`}>
        {name}
        {row && !banner ? '' : ' (window)'}
      </span>
      <button className="icon-btn" aria-label={`Focus the ${name} window`} title={`Bring the ${name} window to the front`} onClick={() => void window.api.workspace.focus(id)}>
        ⧉
      </button>
      <button className="icon-btn" aria-label={`Dock ${name} back`} title={`Dock ${name} back into this window`} onClick={() => void window.api.workspace.dock(id)}>
        ⤒
      </button>
    </div>
  )
}
