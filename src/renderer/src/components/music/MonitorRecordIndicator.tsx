import { Badge } from '../../ui'
import { recordIndicatorText, useRecordMonitor } from '../../store/monitorRecord'

/**
 * Compact recording indicator for the header (workspace-lifecycle spec: a recording's state stays visible from every
 * workspace). Shown only while a take records; read-only (stop and arm stay in the recorder panel). Text, not only colour.
 */
export function MonitorRecordIndicator(): React.JSX.Element | null {
  const rec = useRecordMonitor()
  if (!rec.recording) return null
  const text = recordIndicatorText(rec.elapsedSec)
  return (
    <span
      data-testid="header-rec"
      role="status"
      aria-live="off"
      aria-label={`Recording, ${text.slice(4)} elapsed`}
      title={`Recording ${rec.armed} armed ${rec.armed === 1 ? 'input' : 'inputs'}. Switching workspaces does not stop it; stop it in the Music Studio recorder.`}
    >
      <Badge tone="error">● {text}</Badge>
    </span>
  )
}
