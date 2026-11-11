import { useId } from 'react'
import { Button } from '../ui/Button'

/**
 * Collapsible section / purpose-group header for timeline track lists.
 * Matches Preferences category toggles (chevron + title + optional count; aria-expanded).
 * Alt+click on a section header expands or collapses all of its groups.
 */
export function TrackGroupHeader({
  title,
  count,
  expanded,
  onToggle,
  onAltToggleGroups,
  level = 'group',
  controlsId
}: {
  title: string
  count: number
  expanded: boolean
  onToggle: () => void
  /** Section headers only: Alt+click expands/collapses every group under the section. */
  onAltToggleGroups?: () => void
  level?: 'section' | 'group'
  controlsId?: string
}): React.JSX.Element {
  const autoId = useId()
  const id = controlsId ?? autoId
  const label = count > 0 ? `${title} · ${count}` : title
  return (
    <div className={`track-group-head track-group-head-${level}`} data-testid={`track-group-head-${level}`} data-group-title={title}>
      <Button
        kind="ghost"
        className="prefs-group-toggle track-group-toggle"
        data-testid="track-group-toggle"
        aria-expanded={expanded}
        aria-controls={id}
        title={
          level === 'section' && onAltToggleGroups
            ? `${expanded ? 'Collapse' : 'Expand'} ${title} (Alt+click: all groups)`
            : `${expanded ? 'Collapse' : 'Expand'} ${title}`
        }
        onClick={(e) => {
          if (e.altKey && onAltToggleGroups) {
            e.preventDefault()
            onAltToggleGroups()
            return
          }
          onToggle()
        }}
      >
        <span className="prefs-group-chevron" aria-hidden="true">
          {expanded ? '▾' : '▸'}
        </span>
        <span className="prefs-group-titles">
          <span className="prefs-group-title track-group-title">{label}</span>
        </span>
      </Button>
      {/* Region id target for aria-controls; content is rendered by the caller when expanded. */}
      <span id={id} hidden />
    </div>
  )
}
