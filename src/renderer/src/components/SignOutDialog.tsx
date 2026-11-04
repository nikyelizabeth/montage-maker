import { useEffect, useState } from 'react'
import { KEEP_PROTECTED_WARNING, signOutOffer, type RunningWork, type SignOutChoice } from '../../../shared/signOut'

/** Sign out of this profile (plan 4.1): with work running, keep it going without a window, or pause it and lock. */
export function SignOutDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [work, setWork] = useState<RunningWork | null>(null)
  const [guest, setGuest] = useState(false)
  const [choice, setChoice] = useState<SignOutChoice>('pause')
  const [warned, setWarned] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    void window.api.profile.signOutInfo().then((i) => {
      if (!i.available) return onClose()
      setWork(i.work)
      setGuest(i.guest)
      setChoice(signOutOffer(i.work).defaultChoice)
    })
  }, [onClose])
  const offer = work ? signOutOffer(work) : null
  const needsWarning = !guest && !!offer?.warnKeep && choice === 'keep'
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="signout-title"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!work || busy || (needsWarning && !warned)) return
          setBusy(true)
          const r = await window.api.profile.signOut(offer!.ask && !guest ? choice : 'pause', warned)
          if (!r.ok) {
            setBusy(false)
            setError(r.error)
          }
        }}
      >
        <h2 id="signout-title">Sign out</h2>
        {!work ? (
          <p className="muted">Checking…</p>
        ) : guest ? (
          <>
            <p>
              Signing out ends the guest session. Everything in it is deleted for good: projects, Library copies, settings and Browser data.
              {work !== 'none' ? ' Jobs that are still running will be cancelled.' : ''}
            </p>
            <p className="hint">Files you saved to a folder outside Montage Mirage (for example Videos or a USB drive) stay where they are.</p>
          </>
        ) : !offer!.ask ? (
          <p>Your work is saved. The window closes and you return to the profile list.</p>
        ) : (
          <>
            <p>Something is still running. What should happen to it?</p>
            <label className="check">
              <input type="radio" name="so" checked={choice === 'keep'} onChange={() => setChoice('keep')} />
              Keep it running without a window
            </label>
            <label className="check">
              <input type="radio" name="so" checked={choice === 'pause'} onChange={() => setChoice('pause')} />
              Pause it and lock (it carries on after you sign in again)
            </label>
            {needsWarning && (
              <div className="hint">
                <p>{KEEP_PROTECTED_WARNING}</p>
                <label className="check">
                  <input type="checkbox" checked={warned} onChange={(e) => setWarned(e.target.checked)} />I understand, keep it running
                </label>
              </div>
            )}
          </>
        )}
        {error && <div className="lock-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!work || busy || (needsWarning && !warned)} autoFocus>
            {guest ? 'Delete everything and sign out' : 'Sign out'}
          </button>
        </div>
      </form>
    </div>
  )
}
