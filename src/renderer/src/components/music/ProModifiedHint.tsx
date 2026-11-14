import { Notice } from '../../ui'
import type { MusicUxLevel } from './musicUxLevels'
import { showModifiedIndicator } from './musicUxLevels'

/**
 * UX-3: when Quick/Standard would hide Pro chrome, still show that custom settings exist and
 * how to inspect them (open editor / Ctrl K). Never rewrites project data.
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
    <Notice tone="accent" testId="fx-pro-modified">
      ● Custom settings on {effectName}. Values stay as saved — open this editor or search Ctrl K
      (Effects and sends, Open effect editor) to inspect or change them.
    </Notice>
  )
}
