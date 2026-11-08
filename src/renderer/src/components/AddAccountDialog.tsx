import { useEffect, useState } from 'react'
import type { AddAccountMode } from '../../../shared/accounts'
import { Button, Dialog } from '../ui'
import { ProfileManagerDialog } from './ProfileManagerDialog'

/**
 * The Home page's "Add account" (and the picker's administrator route). One entry, four outcomes by situation:
 * single-user mode runs the existing "Set up profiles" first; an administrator gets the Profile Manager's Add profile;
 * anyone else can create a normal account when an administrator allowed it, and is told to ask otherwise.
 */
export function AddAccountDialog({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const [mode, setMode] = useState<AddAccountMode | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [asAdmin, setAsAdmin] = useState(false)
  useEffect(() => {
    void window.api.profiles.accountInfo().then((i) => {
      setMode(i.mode)
      setIsAdmin(i.isAdmin)
    })
  }, [])
  if (mode === 'manager' || (mode === 'signup' && asAdmin)) return <ProfileManagerDialog startAdd onClose={onClose} />
  const close = (
    <Button onClick={onClose} disabled={busy}>
      Close
    </Button>
  )
  let body: React.JSX.Element
  if (mode === null) body = <p className="muted">Checking…</p>
  else if (mode === 'setup') {
    body = (
      <>
        <p>To have several accounts, Montage Mirage first sets up profiles. Nothing is moved; a safety copy of the small settings files is made first, and you are shown where it is.</p>
        {note ? <p>{note}</p> : null}
        {error && <div className="lock-error">{error}</div>}
        {!note && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setError(null)
              const r = await window.api.profile.setup()
              setBusy(false)
              if (r.ok) setNote(`Profiles are set up. A safety copy is in ${r.backupDir}. Restart Montage Mirage, choose your profile, then choose Add account again.`)
              else setError(r.error)
            }}
          >
            Set up profiles…
          </button>
        )}
      </>
    )
  } else if (mode === 'signup') {
    body = (
      <>
        <p>Create an ordinary account: its own projects and settings, no administrator rights.</p>
        {note ? (
          <p>{note}</p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (busy || !name.trim()) return
              setBusy(true)
              setError(null)
              const r = await window.api.profiles.selfSignup(name)
              setBusy(false)
              if (r.ok) setNote('Account created. It appears in the profile list when you sign out.')
              else setError(r.error)
            }}
          >
            <label className="field">
              <span>Name</span>
              <input value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
            </label>
            {error && <div className="lock-error">{error}</div>}
            <button type="submit" className="primary" disabled={busy || !name.trim()}>
              Create account
            </button>
            {isAdmin && (
              <p>
                <Button kind="ghost" disabled={busy} onClick={() => setAsAdmin(true)}>
                  Add as administrator…
                </Button>
              </p>
            )}
          </form>
        )}
      </>
    )
  } else {
    body = <p>Only an administrator can add accounts. Ask one to add yours, or to allow anyone to create an account (Settings → Profile… → Manage profiles…).</p>
  }
  return (
    <Dialog title="Add account" dismissible={!busy} onClose={onClose} actions={close}>
      {body}
    </Dialog>
  )
}
