import { Popover } from '../../ui'
import type { MusicUxLevel } from './musicUxLevels'
import { showModifiedIndicator } from './musicUxLevels'

/**
 * UX-3: when Quick/Standard would hide Pro chrome, still show that custom settings exist. One line inside the open editor
 * (owner help-text rule: explanations go behind "?"); the "?" says how to find the editor again. Never rewrites project data.
 */
export function ProModifiedHint({
  level,
  modified,
  effectName
}: {
  level: MusicUxLevel
  modified: boolean
  effectName: string
}): React.JSX.Element | null {
  if (!showModifiedIndicator(level, modified)) return null
  return (
    <div className="fx-pro-modified" data-testid="fx-pro-modified">
      <span className="fx-pro-modified-text">● Custom settings</span>
      <Popover label={`About custom settings on ${effectName}`} trigger="?" testId="fx-pro-modified-help">
        <p className="fx-pro-modified-tip">
          {effectName} uses settings beyond this view. Values stay as saved. Search Ctrl K (Effects and sends, Open effect editor) to
          come back to them.
        </p>
      </Popover>
    </div>
  )
}
