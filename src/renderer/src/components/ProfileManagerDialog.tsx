import { useCallback, useEffect, useRef, useState } from 'react'
import { Dialog } from '../ui/Dialog'
import { Button } from '../ui/Button'
import { colourAvatar, loadProjectFrames, saveAvatar } from '../avatarEncode'
import { AvatarCropper } from './AvatarCropper'
import { ACCOUNT_SETTINGS_CHANGED, defaultAccountSettings, type AccountSettings } from '../../../shared/accounts'
import { removalSummary, type ProfileRow } from '../../../shared/profileAdmin'
import { PRIVACY_KEYS, PRIVACY_LABELS, shownOption, type PrivacyKey, type ProfilePrivacyInfo } from '../../../shared/privacy'

type Mode =
  | { k: 'list' }
  | { k: 'add' }
  | { k: 'accounts' }
  | { k: 'rename'; row: ProfileRow }
  | { k: 'picture'; row: ProfileRow }
  | { k: 'username' }
  | { k: 'remove'; row: ProfileRow }
  | { k: 'delete-self'; row: ProfileRow }
  | { k: 'admin'; row: ProfileRow; on: boolean }
  | { k: 'privacy' }
  | { k: 'hide' }
  | { k: 'add-hidden' }
  | { k: 'unhide' }
  | { k: 'delete-hidden' }

const HIDDEN_NOTE =
  'A hidden profile is not in the list and has no name on disk. It is found only by typing its username and password in the profile picker. This keeps it from a casual look; it does not stop someone who uses this Windows account while it is open, a Windows administrator, or someone who examines the computer closely (the profile’s folder, and the fact that Montage Mirage runs, can still be noticed). Different Windows logins are the real separation.'

const SWATCHES = [210, 160, 30, 340, 270, 0].map((h) => `hsl(${h} 55% 42%)`) /* design-check-allow: avatar colour choices */

/** Colour / PC file / project frame chooser with circle crop. Empty sources (no project frames) are hidden. onPick gets the encoded picture. */
function PictureChoice({ covers, busy, onPick, onError }: { covers: string[]; busy: boolean; onPick: (b64: string) => void; onError: (t: string) => void }): React.JSX.Element {
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  return (
    <>
      <div className="field">
        <span>Colour</span>
        <div className="avatar-swatches">
          {SWATCHES.map((c) => (
            <Button key={c} kind="ghost" className="avatar-swatch" aria-label={`Use colour ${c}`} style={{ background: c, width: 28, height: 28, borderRadius: '50%', border: '2px solid var(--border)', marginRight: 6 }} disabled={busy} onClick={() => onPick(colourAvatar(c))} />
          ))}
        </div>
      </div>
      <label className="field">
        <span>A picture from this computer</span>
        <input /* qa-ui-allow: native file picker, no shared file control exists */
          type="file"
          accept="image/png,image/jpeg"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            const rd = new FileReader()
            rd.onload = () => setCropSrc(String(rd.result))
            rd.onerror = () => onError('That file is not a picture Montage Mirage can read.')
            rd.readAsDataURL(f)
          }}
        />
      </label>
      {covers.length > 0 && (
        <div className="field">
          <span>A frame from one of your projects</span>
          <div>
            {covers.map((c, i) => (
              <Button key={i} kind="ghost" aria-label={`Use project picture ${i + 1}`} disabled={busy} onClick={() => setCropSrc(c)} style={{ padding: 0, marginRight: 6, border: '2px solid var(--border)', background: 'none' }}>
                <img src={c} alt="" width={48} height={48} style={{ objectFit: 'cover', display: 'block' }} />
              </Button>
            ))}
          </div>
        </div>
      )}
      {cropSrc && <AvatarCropper src={cropSrc} busy={busy} onError={onError} onCancel={() => setCropSrc(null)} onUse={(b64) => { onPick(b64); setCropSrc(null) }} />}
    </>
  )
}

/** Profile Manager (plan 3.4): add, rename, administrators, remove. Operations that need approval ask for the PIN or password. */
export function ProfileManagerDialog({ onClose, startAdd }: { onClose: () => void; startAdd?: boolean }): React.JSX.Element {
  const [rows, setRows] = useState<ProfileRow[] | null>(null)
  const [accounts, setAccounts] = useState<AccountSettings | null>(null)
  const [draft, setDraft] = useState<AccountSettings>(defaultAccountSettings())
  const startedAdd = useRef(false)
  const [hasLock, setHasLock] = useState(false)
  const [isHidden, setIsHidden] = useState(false)
  const [pv, setPv] = useState<ProfilePrivacyInfo | null>(null)
  const [password, setPassword] = useState('')
  const [days, setDays] = useState(7)
  const [mode, setMode] = useState<Mode>({ k: 'list' })
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [parent, setParent] = useState('')
  const [typed, setTyped] = useState('')
  const [auth, setAuth] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [newAvatar, setNewAvatar] = useState<string | null>(null)
  const [covers, setCovers] = useState<string[]>([])
  const onCropError = useCallback((t: string) => setError(t), [])
  const inPicture = mode.k === 'picture' || mode.k === 'add'
  useEffect(() => {
    if (!inPicture) return
    // Project frames: saved covers of recent projects. Sources with nothing to show are hidden.
    let alive = true
    void loadProjectFrames().then((c) => {
      if (alive) setCovers(c)
    })
    return () => {
      alive = false
    }
  }, [inPicture])

  const reload = useCallback(async () => {
    const r = await window.api.profiles.list()
    if (!r.available) return onClose()
    setRows(r.rows)
    setAccounts(r.accounts)
    setHasLock(r.hasLock)
    setIsHidden(r.hidden === true)
    const p = await window.api.profiles.privacyGet()
    setPv(p)
    if (p.available && p.visibleDays) setDays(p.visibleDays)
  }, [onClose])
  useEffect(() => {
    void reload()
  }, [reload])

  // Opened from "Add account": go straight to Add a profile (administrators only; others see the list).
  useEffect(() => {
    if (!startAdd || startedAdd.current || !rows) return
    startedAdd.current = true
    if (rows.find((r) => r.isSelf)?.isAdmin) setMode({ k: 'add' })
  }, [startAdd, rows])

  const go = (m: Mode, n = '', u = ''): void => {
    if (m.k === 'accounts' && accounts) setDraft(accounts)
    setMode(m)
    setName(n)
    setUsername(u)
    setParent('')
    setNewAvatar(null)
    setTyped('')
    setAuth('')
    setPassword('')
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
    submit = () => run(() => window.api.profiles.create({ displayName: name, username: username || undefined, parent: parent || undefined, avatar: newAvatar || undefined }, auth), 'Profile added. It appears in the profile list at the next start.')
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
          <div>{parent || 'Inside Montage Mirage’s own data folder (default)'}</div>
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
        <fieldset className="field">
          <legend>Profile picture (optional)</legend>
          <PictureChoice covers={covers} busy={busy} onPick={(b64) => setNewAvatar(b64)} onError={onCropError} />
          <p className="muted">{newAvatar ? 'Picture chosen.' : 'No picture: the profile shows its initials. You can add one later with Picture…'}</p>
          {newAvatar && (
            <Button disabled={busy} onClick={() => setNewAvatar(null)}>
              Skip for now
            </Button>
          )}
        </fieldset>
        {authField}
      </>
    )
  } else if (mode.k === 'accounts') {
    submitLabel = 'Save'
    submit = () => run(async () => {
      const r = await window.api.profiles.setAccountSettings(draft, auth)
      if (r.ok) window.dispatchEvent(new Event(ACCOUNT_SETTINGS_CHANGED))
      return r
    }, 'Saved. The profile picker shows the change the next time it opens.')
    body = (
      <>
        <h3>New accounts and Guest</h3>
        <fieldset className="field">
          <legend>New accounts</legend>
          <label style={{ display: 'block' }}>
            <input type="radio" name="acc" checked={!draft.selfSignup} onChange={() => setDraft({ ...draft, selfSignup: false })} /> Only administrators can add accounts
          </label>
          <label style={{ display: 'block' }}>
            <input type="radio" name="acc" checked={draft.selfSignup} onChange={() => setDraft({ ...draft, selfSignup: true })} /> Anyone can create an account from the profile picker or Home page
          </label>
          <p className="hint">An account created this way is a normal one, without administrator rights. Hidden profiles are not affected and are never listed.</p>
        </fieldset>
        <fieldset className="field">
          <legend>Guest account</legend>
          <label style={{ display: 'block' }}>
            <input type="checkbox" checked={draft.guest} onChange={(e) => setDraft({ ...draft, guest: e.target.checked })} /> Offer a Guest card in the profile picker
          </label>
          <p className="hint">
            A guest opens without a PIN in an empty temporary space: no Library, projects, Browser sessions or settings of anyone else, no app lock, no administrator rights, and no
            view of other profiles. When the guest signs out or the app closes, everything in that space is deleted. Files a guest saved to a folder outside Montage Mirage stay there.
          </p>
        </fieldset>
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
  } else if (mode.k === 'picture') {
    const row = mode.row
    const save = (b64: string | null): Promise<void> => run(() => saveAvatar(row.id, b64), b64 ? 'Picture saved.' : 'Picture removed. Initials are shown again.')
    body = (
      <>
        <h3>Profile picture</h3>
        {error && <p className="lock-error">{error}</p>}
        <PictureChoice covers={covers} busy={busy} onPick={(b64) => void save(b64)} onError={onCropError} />
        <p className="muted">The picture is cropped to a square and made small. It stays on this computer.</p>
        <Button disabled={busy || !row.avatar} onClick={() => void save(null)}>
          Remove picture
        </Button>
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
        <p>Montage Mirage closes and returns to the profile list.</p>
        {hasLock && authField}
      </>
    )
  } else if (mode.k === 'privacy') {
    const info = pv && pv.available ? pv : null
    const hiddenNow = info?.options.hidden === true
    const setOpt = async (key: PrivacyKey, on: boolean): Promise<void> => {
      setError(null)
      const r = await window.api.profiles.privacySet(key, on)
      if (!r.ok) setError(r.error)
      await reload()
    }
    body = (
      <>
        <h3>Visibility and privacy</h3>
        {!hiddenNow && info && (
          <fieldset className="field">
            <legend>In the profile list</legend>
            {(['always', 'for-a-while', 'unlisted'] as const).map((v) => (
              <label key={v} style={{ display: 'block' }}>
                <input
                  type="radio"
                  name="vis"
                  checked={(info.visibility ?? 'always') === v}
                  onChange={async () => {
                    setError(null)
                    const r = await window.api.profiles.setVisibility(v, days)
                    if (!r.ok) setError(r.error)
                    await reload()
                  }}
                />{' '}
                {v === 'always' ? 'Always shown' : v === 'for-a-while' ? `Shown for ${days} days after I last use it` : info.isAdopted ? 'Hidden from the list (reached by typing my username)' : 'Not shown in the list (reached by typing my username)'}
              </label>
            ))}
            {info.visibility === 'for-a-while' && (
              <label className="field">
                <span>Days</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={days}
                  onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 7)))}
                  onBlur={async () => {
                    const r = await window.api.profiles.setVisibility('for-a-while', days)
                    if (!r.ok) setError(r.error)
                  }}
                />
              </label>
            )}
            {!info.hasUsername && <p className="hint">Set a sign-in name first (Sign-in name…): without one, a profile off the list could not be reached, so it stays listed.</p>}
          </fieldset>
        )}
        <fieldset className="field">
          <legend>Privacy options{hiddenNow ? ' (a hidden profile keeps all of them on)' : ''}</legend>
          {PRIVACY_KEYS.map((k) => (
            <label key={k} style={{ display: 'block' }} title={PRIVACY_LABELS[k].note}>
              <input type="checkbox" checked={!!info && shownOption(info.options, k, info)} disabled={!info || hiddenNow} onChange={(e) => void setOpt(k, e.target.checked)} /> {PRIVACY_LABELS[k].title}
              <span className="hint"> — {PRIVACY_LABELS[k].note}</span>
            </label>
          ))}
        </fieldset>
        {hiddenNow ? (
          <button type="button" onClick={() => go({ k: 'unhide' })}>
            Show this profile in the list again…
          </button>
        ) : info?.isAdopted ? (
          <p className="hint">This profile uses the original data folder, so it cannot be truly hidden; “Hidden from the list” is the strongest option for it.</p>
        ) : (
          <button type="button" onClick={() => go({ k: 'hide' })}>
            Make this profile hidden…
          </button>
        )}
      </>
    )
  } else if (mode.k === 'hide') {
    submitLabel = 'Make hidden'
    submit = () => run(() => window.api.profiles.makeHidden(username, password, auth), 'This profile is now hidden. It stays open until you sign out; then it is found only by its username and password.')
    body = (
      <>
        <h3>Make this profile hidden</h3>
        <p>{HIDDEN_NOTE}</p>
        <p className="hint">Needs a password as your app lock, “Encrypt app files” turned on, and a Library and exports that do not sit in a folder with your name. Nothing is moved for you.</p>
        <label className="field">
          <span>Username (3–32 characters)</span>
          <input value={username} maxLength={32} autoFocus autoComplete="off" onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          <span>Password for finding it (at least 8 characters; there is no way to recover it)</span>
          <input type="password" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
        </label>
        {authField}
      </>
    )
  } else if (mode.k === 'add-hidden') {
    submitLabel = 'Add hidden profile'
    submit = () => run(() => window.api.profiles.createHidden({ displayName: name, username, password }, auth), 'Hidden profile added. It is not in the list; sign in to it with its username and password in the picker.')
    body = (
      <>
        <h3>Add a hidden profile</h3>
        <p>{HIDDEN_NOTE}</p>
        {!hasLock && <p className="lock-error">Set a PIN or password for your own profile first (Security). Adding a profile needs something to approve it with.</p>}
        <label className="field">
          <span>Name (only shown to the profile itself)</span>
          <input value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Username (3–32 characters)</span>
          <input value={username} maxLength={32} autoComplete="off" onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          <span>Password (at least 8 characters; there is no way to recover it)</span>
          <input type="password" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
        </label>
        {authField}
      </>
    )
  } else if (mode.k === 'unhide') {
    submitLabel = 'Show in the list'
    submit = () => run(() => window.api.profiles.makeVisible(username, password), 'This profile is listed again.')
    body = (
      <>
        <h3>Show this profile in the list again</h3>
        <p>Confirm with the username and password that find this profile.</p>
        <label className="field">
          <span>Username</span>
          <input value={username} autoFocus autoComplete="off" onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
        </label>
      </>
    )
  } else if (mode.k === 'delete-hidden') {
    submitLabel = 'Delete this profile'
    submit = async () => {
      if (busy) return
      setBusy(true)
      setError(null)
      const r = await window.api.profiles.deleteHiddenSelf(username, password)
      if (!r.ok) {
        setBusy(false)
        setError(r.error)
      }
    }
    body = (
      <>
        <h3>Delete this hidden profile?</h3>
        <p>Its projects, Library and settings are deleted from this computer. Confirm with its username and password. Montage Mirage closes afterwards.</p>
        <label className="field">
          <span>Username</span>
          <input value={username} autoFocus autoComplete="off" onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
        </label>
      </>
    )
  } else {
    body = <></>
  }

  const credsMode = mode.k === 'unhide' || mode.k === 'delete-hidden'
  const canSubmit =
    !busy && (credsMode ? username !== '' && password !== '' : mode.k === 'rename' || mode.k === 'username' || mode.k === 'delete-self' || !needAuth || auth !== '')
  return (
    <Dialog
      title="Profiles"
      size="L"
      dismissible={!busy}
      onClose={onClose}
      actions={
        <>
          <button type="button" disabled={busy} onClick={() => (mode.k === 'list' ? onClose() : go({ k: 'list' }))}>
            {mode.k === 'list' ? 'Close' : 'Cancel'}
          </button>
          {mode.k !== 'list' && mode.k !== 'privacy' && (
            <button type="submit" form="pm-form" className="primary" disabled={!canSubmit}>
              {submitLabel}
            </button>
          )}
        </>
      }
    >
      <form
        id="pm-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (submit && canSubmit) void submit()
        }}
      >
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
                  {(r.isSelf || r.can.rename) && (
                    <Button onClick={() => go({ k: 'picture', row: r })}>
                      Picture…
                    </Button>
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
              <>
                <button type="button" onClick={() => go({ k: 'add' })}>
                  Add a profile…
                </button>{' '}
                <button type="button" onClick={() => go({ k: 'add-hidden' })}>
                  Add a hidden profile…
                </button>{' '}
                <button type="button" onClick={() => go({ k: 'accounts' })}>
                  New accounts and Guest…
                </button>
              </>
            )}{' '}
            <button type="button" onClick={() => go({ k: 'privacy' })}>
              Visibility and privacy…
            </button>
            {isHidden && (
              <>
                {' '}
                <button type="button" onClick={() => go({ k: 'delete-hidden' })}>
                  Delete this profile…
                </button>
              </>
            )}
            {note && <p>{note}</p>}
          </>
        )}
        {mode.k !== 'list' && body}
        {mode.k === 'list' && !rows && body}
        {error && <div className="lock-error">{error}</div>}
      </form>
    </Dialog>
  )
}
