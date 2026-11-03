import { useCallback, useEffect, useState } from 'react'
import { removalSummary, type ProfileRow } from '../../../shared/profileAdmin'

type Mode =
  | { k: 'list' }
  | { k: 'add' }
  | { k: 'rename'; row: ProfileRow }
  | { k: 'username' }
  | { k: 'remove'; row: ProfileRow }
  | { k: 'delete-self'; row: ProfileRow }
  | { k: 'admin'; row: ProfileRow; on: boolean }

/** Profile Manager (plan 3.4): add, rename, administrators, remove. Operations that need approval ask for the PIN or password. */
export function ProfileManagerDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [rows, setRows] = useState<ProfileRow[] | null>(null)
  const [hasLock, setHasLock] = useState(false)
  const [mode, setMode] = useState<Mode>({ k: 'list' })
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [parent, setParent] = useState('')
  const [typed, setTyped] = useState('')
  const [auth, setAuth] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const r = await window.api.profiles.list()
    if (!r.available) return onClose()
    setRows(r.rows)
    setHasLock(r.hasLock)
  }, [onClose])
  useEffect(() => {
    void reload()
  }, [reload])

  const go = (m: Mode, n = '', u = ''): void => {
    setMode(m)
    setName(n)
    setUsername(u)
    setParent('')
    setTyped('')
    setAuth('')
    setError(null)
  }
  const done = async (message?: string): Promise<void> => {
    setBusy(false)
    if (message) setNote(message)
    go({ k: 'list' })
    await reload()
  }
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, message?: string): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(null)
    const r = await fn()
    if (!r.ok) {
      setBusy(false)
      setError(r.error ?? 'That did not work.')
      return
    }
    await done(message)
  }

  const needAuth = hasLock
  const authField = (
    <label className="field">
      <span>{hasLock ? 'Your PIN or password, to approve' : 'No PIN or password is set'}</span>
      <input type="password" value={auth} disabled={!hasLock} onChange={(e) => setAuth(e.target.value)} autoComplete="off" />
    </label>
  )

  let body: React.JSX.Element
  let submit: (() => Promise<void>) | null = null
  let submitLabel = 'OK'
  if (!rows) {
    body = <p className="muted">Loading…</p>
  } else if (mode.k === 'add') {
    submitLabel = 'Add profile'
    submit = () => run(() => window.api.profiles.create({ displayName: name, username: username || undefined, parent: parent || undefined }, auth), 'Profile added. It appears in the profile list at the next start.')
    body = (
      <>
        <h3>Add a profile</h3>
        {!hasLock && <p className="lock-error">Set a PIN or password for your own profile first (Security). Adding a profile needs something to approve it with.</p>}
        <label className="field">
          <span>Name</span>
          <input value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Sign-in name (optional)</span>
          <input value={username} maxLength={32} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <div className="field">
          <span>Where its data goes</span>
          <div>{parent || 'Inside Montage Maker’s own data folder (default)'}</div>
          <button
            type="button"
            onClick={async () => {
              const p = await window.api.profiles.pickFolder('Folder for the new profile’s data')
              if (p) setParent(p)
            }}
          >
            Choose another folder…
          </button>
          {parent && (
            <button type="button" onClick={() => setParent('')}>
              Use the default
            </button>
          )}
          <p className="hint">On a removable drive the profile is only available while the drive is plugged in. The profile’s encrypted keys are protected by Windows for this Windows account, so a copied folder cannot be opened elsewhere.</p>
        </div>
        {authField}
      </>
    )
  } else if (mode.k === 'rename') {
    submitLabel = 'Save'
    const row = mode.row
    submit = () => run(() => window.api.profiles.rename(row.id, name))
    body = (
      <>
        <h3>Rename</h3>
        <label className="field">
          <span>Name</span>
          <input value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
      </>
    )
  } else if (mode.k === 'username') {
    submitLabel = 'Save'
    submit = () => run(() => window.api.profiles.setUsername(username.trim() === '' ? null : username))
    body = (
      <>
        <h3>Your sign-in name</h3>
        <label className="field">
          <span>Sign-in name (leave empty to remove)</span>
          <input value={username} maxLength={32} autoFocus onChange={(e) => setUsername(e.target.value)} />
        </label>
      </>
    )
  } else if (mode.k === 'admin') {
    const { row, on } = mode
    submitLabel = on ? 'Make administrator' : 'Remove administrator rights'
    submit = () => run(() => window.api.profiles.setAdmin(row.id, on, auth))
    body = (
      <>
        <h3>{on ? `Make ${row.displayName} an administrator?` : `Take administrator rights from ${row.displayName}?`}</h3>
        <p>Administrators can add, rename and remove profiles. They can never open another profile’s protected data.</p>
        {authField}
      </>
    )
  } else if (mode.k === 'remove') {
    const row = mode.row
    const s = removalSummary(row.folderDeletable)
    submitLabel = 'Remove profile'
    submit = () => run(() => window.api.profiles.remove(row.id, typed, auth), `${row.displayName} was removed.`)
    body = (
      <>
        <h3>Remove {row.displayName}?</h3>
        <p>This deletes:</p>
        <ul>{s.deletes.map((t) => <li key={t}>{t}</li>)}</ul>
        <p>This is kept:</p>
        <ul>{s.keeps.map((t) => <li key={t}>{t}</li>)}</ul>
        <label className="field">
          <span>Type “{row.displayName}” to confirm</span>
          <input value={typed} autoFocus onChange={(e) => setTyped(e.target.value)} />
        </label>
        {authField}
      </>
    )
  } else if (mode.k === 'delete-self') {
    const row = mode.row
    const s = removalSummary(row.folderDeletable)
    submitLabel = 'Delete my profile'
    submit = async () => {
      if (busy) return
      setBusy(true)
      setError(null)
      const r = await window.api.profiles.deleteSelf(auth)
      if (!r.ok) {
        setBusy(false)
        setError(r.error)
      }
    }
    body = (
      <>
        <h3>Delete your profile?</h3>
        <p>This deletes:</p>
        <ul>{s.deletes.map((t) => <li key={t}>{t}</li>)}</ul>
        <p>This is kept:</p>
        <ul>{s.keeps.map((t) => <li key={t}>{t}</li>)}</ul>
        <p>Montage Maker closes and returns to the profile list.</p>
        {hasLock && authField}
      </>
    )
  } else {
    body = <></>
  }

  const canSubmit = !busy && (mode.k === 'rename' || mode.k === 'username' || mode.k === 'delete-self' || !needAuth || auth !== '')
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pm-title"
        onSubmit={(e) => {
          e.preventDefault()
          if (submit && canSubmit) void submit()
        }}
      >
        <h2 id="pm-title">Profiles</h2>
        {mode.k === 'list' && rows && (
          <>
            <ul className="profile-list">
              {rows.map((r) => (
                <li key={r.id}>
                  <strong>{r.displayName}</strong>
                  {r.isSelf ? ' (you)' : ''}
                  {r.isAdmin ? ' · administrator' : ''}{' '}
                  {r.can.rename && (
                    <button type="button" onClick={() => go({ k: 'rename', row: r }, r.displayName)}>
                      Rename
                    </button>
                  )}
                  {r.can.grant && (
                    <button type="button" onClick={() => go({ k: 'admin', row: r, on: true })}>
                      Make administrator
                    </button>
                  )}
                  {r.can.revoke && (
                    <button type="button" onClick={() => go({ k: 'admin', row: r, on: false })}>
                      Remove administrator
                    </button>
                  )}
                  {r.isSelf && (
                    <button type="button" onClick={() => go({ k: 'username' })}>
                      Sign-in name…
                    </button>
                  )}
                  {r.can.remove && (
                    <button type="button" onClick={() => go(r.isSelf ? { k: 'delete-self', row: r } : { k: 'remove', row: r })}>
                      {r.isSelf ? 'Delete my profile…' : 'Remove…'}
                    </button>
                  )}
                  {r.isSelf && !r.can.remove && <span className="hint"> You are the only administrator: make someone else one before you leave.</span>}
                </li>
              ))}
            </ul>
            {rows.find((r) => r.isSelf)?.isAdmin && (
              <button type="button" onClick={() => go({ k: 'add' })}>
                Add a profile…
              </button>
            )}
            {note && <p>{note}</p>}
          </>
        )}
        {mode.k !== 'list' && body}
        {mode.k === 'list' && !rows && body}
        {error && <div className="lock-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" disabled={busy} onClick={() => (mode.k === 'list' ? onClose() : go({ k: 'list' }))}>
            {mode.k === 'list' ? 'Close' : 'Cancel'}
          </button>
          {mode.k !== 'list' && (
            <button type="submit" className="primary" disabled={!canSubmit}>
              {submitLabel}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
