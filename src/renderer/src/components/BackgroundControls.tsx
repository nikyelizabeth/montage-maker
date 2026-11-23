import { useEffect, useState } from 'react'
import type { BackgroundState } from '../../../shared/background'
import { activeCount } from '../../../shared/background'
import type { JobSummary } from '../../../shared/jobs'

type State = BackgroundState & { tray: boolean }

/** Hide the app while jobs run, and the one-time "when everything finishes" choice. Shown only in the main window. */
export function BackgroundControls({ jobs, compact }: { jobs: JobSummary[]; compact?: boolean }): React.JSX.Element | null {
  const [st, setSt] = useState<State | null>(null)
  const [canLock, setCanLock] = useState(false)
  const [note, setNote] = useState('')
  const [left, setLeft] = useState(0)

  useEffect(() => {
    let live = true
    window.api.background.state().then((s) => live && setSt(s)).catch(() => {})
    window.api.security.get().then((s) => live && setCanLock(s.mode !== 'off')).catch(() => {})
    const off = window.api.background.onChanged((s) => setSt((p) => (p ? { ...p, ...s } : p)))
    return () => {
      live = false
      off()
    }
  }, [])

  const endsAt = st?.countdown?.endsAt
  useEffect(() => {
    if (!endsAt) return
    const tick = (): void => setLeft(Math.max(0, Math.round((endsAt - Date.now()) / 1000)))
    tick()
    const t = setInterval(tick, 500)
    return () => clearInterval(t)
  }, [endsAt])

  if (!st) return null
  const active = activeCount(jobs) > 0
  const hide = async (alsoLock: boolean): Promise<void> => {
    const r = await window.api.background.hide(alsoLock).catch((e: Error) => ({ ok: false, reason: e.message }))
    setNote(r.reason ?? '')
  }
  return (
    <span className="bg-controls">
      <span
        className="bg-controls-tip"
        title={
          active
            ? 'Hides the app to the system tray while the jobs keep running. Click the tray icon to bring it back; it also comes back by itself when the work ends. Hiding does not lock the app.'
            : 'Available while a job is running.'
        }>
        <button disabled={!active} onClick={() => void hide(false)}>
          Hide app
        </button>
      </span>
      {canLock && !compact && (
        <span
          className="bg-controls-tip"
          title={active ? 'Hides the app and locks it. Jobs that use protected files pause when the app locks.' : 'Available while a job is running.'}>
          <button disabled={!active} onClick={() => void hide(true)}>
            Hide and lock
          </button>
        </span>
      )}
      {!compact && (
        <label title="Once, after everything running or waiting has finished successfully. A countdown with a Cancel button always comes first. It is not kept for next time; the defaults per job type are in Preferences.">
          When all jobs finish
          <select value={st.armed} onChange={(e) => void window.api.background.arm(e.target.value as 'nothing' | 'quit' | 'sleep')}>
            <option value="nothing">Do nothing</option>
            <option value="quit">Quit Montage Mirage</option>
            <option value="sleep">Put the computer to sleep</option>
          </select>
        </label>
      )}
      {st.countdown && <span className="warn-text small">{st.countdown.action === 'sleep' ? 'Sleeping' : 'Quitting'} in {left}s (use Cancel in the countdown window)</span>}
      {note && <span className="muted small">{note}</span>}
    </span>
  )
}
