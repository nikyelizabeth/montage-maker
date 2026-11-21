import { useEffect } from 'react'
import { Badge, Button } from '../ui'
import { registerCommands, runCommand } from '../store/commands'
import { queuePrefsJump } from './prefsSectionMemory'
import {
  refreshCaptureUiSession,
  startCaptureUiSession,
  stopCaptureUiSession,
  toggleCaptureUiPause,
  useCaptureUiSession
} from '../store/captureUiSession'

/**
 * App-wide screen-recording indicator (FIX-UIREVIEW-CAP-record-core).
 * Visible from every screen while a capture session is live — unmistakable label + one-click Stop
 * (and Pause). Non-dismissible; closing Preferences must not hide or stop the take.
 * Also binds held capture.record / stop / pause so Ctrl K works from Home and every studio.
 */
export function CaptureRecordIndicator(): React.JSX.Element | null {
  const rec = useCaptureUiSession()

  useEffect(() => {
    void refreshCaptureUiSession()
    return registerCommands({
      'capture.record': {
        run: () => {
          void startCaptureUiSession().then((ok) => {
            if (ok) return
            queuePrefsJump('cameras')
            void runCommand('prefs.open')
          })
        }
      },
      'capture.stop': { run: () => stopCaptureUiSession() },
      'capture.pause': { run: () => void toggleCaptureUiPause() }
    })
  }, [])

  if (!rec.recording) return null
  return (
    <span
      className="row"
      data-testid="header-capture-rec"
      role="status"
      aria-live="polite"
      aria-label={rec.paused ? 'Screen recording paused' : 'Recording your screen'}
      title="Screen recording is active. Stop is always available here (Ctrl+Shift+Esc)."
      style={{ gap: 6, alignItems: 'center' }}
    >
      <Badge tone="error">● {rec.paused ? 'Recording paused' : 'Recording your screen'}</Badge>
      <Button
        type="button"
        data-testid="header-capture-pause"
        title="Pause or resume screen recording"
        onClick={() => void toggleCaptureUiPause()}
      >
        {rec.paused ? 'Resume' : 'Pause'}
      </Button>
      <Button
        type="button"
        kind="primary"
        data-testid="header-capture-stop"
        title="Stop screen recording (Ctrl+Shift+Esc)"
        shortcut="Mod+Shift+Escape"
        onClick={() => stopCaptureUiSession()}
      >
        Stop
      </Button>
    </span>
  )
}
