import { useEffect, useState } from 'react'
import { ProfileManagerDialog } from './ProfileManagerDialog'
import { BRAND_NAME } from '../../../shared/brand'
import { avatarHue, DISPLAY_NAME_MAX, displayNameProblem, initials, type Profile } from '../../../shared/profile'

/** The user's initials on a colour taken from the name. */
export function ProfileAvatar({ name, size = 'normal' }: { name: string; size?: 'normal' | 'large' }): React.JSX.Element {
  const hue = avatarHue(name)
  return (
    <span className={`profile-avatar ${size}`} aria-hidden="true" /* design-check-allow: per-profile generated hue */ style={{ background: `hsl(${hue} 55% 42%)` }}>
      {initials(name)}
    </span>
  )
}

interface HomeProps {
  name: string
  hasLock: boolean
  autoOpen: boolean
  onOpen: () => void
  onAutoOpen: (on: boolean) => void
  /** What "Add account" does here (null/'none' hides it: a guest session, or nothing to add to). */
  addMode?: string | null
  /** Continues to the app (after the unlock, when there is a lock) and then opens the Add account dialog. */
  onAddAccount?: () => void
}

/** Shown at start (and from the unlock screen's "Switch user / home"): the app's title and the user tile(s). */
export function HomePage({ name, hasLock, autoOpen, onOpen, onAutoOpen, addMode, onAddAccount }: HomeProps): React.JSX.Element {
  return (
    <div className="lock-screen home-page">
      <div className="home-box">
        <div className="home-title">
          <div className="brand">{BRAND_NAME}</div>
          <p className="muted">Choose who's using {BRAND_NAME}</p>
        </div>
        <ul className="home-tiles" aria-label="Users">
          <li>
            <button
              className="home-tile"
              autoFocus
              data-tile="me"
              title={hasLock ? `Unlock as ${name}` : `Open ${BRAND_NAME} as ${name}`}
              onClick={onOpen}
            >
              <ProfileAvatar name={name} size="large" />
              <span className="home-name">{name}</span>
              <span className="muted small">{hasLock ? '🔒 Locked' : 'Open'}</span>
            </button>
          </li>
          {addMode && addMode !== 'none' && onAddAccount && (
            <li>
              <button className="home-tile home-add" data-tile="add-account" title="Add another account on this computer" onClick={onAddAccount}>
                <span className="profile-avatar large home-plus" aria-hidden="true">
                  +
                </span>
                <span className="home-name">Add account</span>
                <span className="muted small">{addMode === 'setup' ? 'Set up profiles' : addMode === 'refused' ? 'Needs an administrator' : 'New profile'}</span>
              </button>
            </li>
          )}
        </ul>
        {hasLock ? (
          <p className="muted small">Your PIN or password is asked next.</p>
        ) : (
          <label className="check home-auto" title="Next time the app opens straight away, without this page. Change it in Settings → Profile….">
            <input type="checkbox" checked={autoOpen} onChange={(e) => onAutoOpen(e.target.checked)} />
            Open automatically next time
          </label>
        )}
      </div>
    </div>
  )
}

/** A display-name text box with its rule and problem shown under it. */
export function DisplayNameInput({
  value,
  onChange,
  autoFocus,
  showProblem
}: {
  value: string
  onChange: (v: string) => void
  autoFocus?: boolean
  showProblem: boolean
}): React.JSX.Element {
  const problem = displayNameProblem(value)
  return (
    <label className="field display-name-field">
      <span>Your name</span>
      <input
        autoFocus={autoFocus}
        value={value}
        maxLength={DISPLAY_NAME_MAX + 20}
        placeholder="For example Sam"
        aria-label="Your name"
        aria-invalid={showProblem && !!problem}
        title={`Shown on the home page and the unlock screen, 1 to ${DISPLAY_NAME_MAX} characters. It stays on this computer and is never put into exports.`}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className={`hint ${showProblem && problem ? 'error' : ''}`}>{showProblem && problem ? problem : `Up to ${DISPLAY_NAME_MAX} characters. You can change it later in Settings → Profile….`}</span>
    </label>
  )
}

/** Asked once, before anything else, when no name has been chosen yet (installs from before 1.3.0). */
export function NamePrompt({ onSave }: { onSave: (name: string) => Promise<string | null> }): React.JSX.Element {
  const [value, setValue] = useState('')
  const [tried, setTried] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (): Promise<void> => {
    setTried(true)
    if (displayNameProblem(value) || busy) return
    setBusy(true)
    setError(await onSave(value))
    setBusy(false)
  }
  return (
    <div className="modal-backdrop name-prompt">
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="name-title"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <h2 id="name-title">What should we call you?</h2>
        <p className="muted">{BRAND_NAME} now opens on a home page with your name. It stays on this computer.</p>
        <DisplayNameInput value={value} onChange={setValue} autoFocus showProblem={tried} />
        {error && <div className="lock-error">{error}</div>}
        <div className="modal-actions">
          <button type="submit" className="primary" disabled={busy} title="Saves the name and continues">
            Continue
          </button>
        </div>
      </form>
    </div>
  )
}

/** Settings → Profile…: the display name and whether the app opens without the home page. */
export function ProfileDialog({
  profile,
  hasLock,
  onSave,
  onClose,
  onSignOut
}: {
  profile: Profile
  hasLock: boolean
  onSave: (patch: Partial<Profile>) => Promise<string | null>
  onClose: () => void
  /** Starts sign-out (after the unsaved-changes question). */
  onSignOut: () => void
}): React.JSX.Element {
  const [canSignOut, setCanSignOut] = useState(false)
  const [isGuest, setIsGuest] = useState(false)
  useEffect(() => {
    void window.api.profile.signOutInfo().then((i) => {
      setCanSignOut(i.available)
      setIsGuest(i.guest)
    })
  }, [])
  const [name, setName] = useState(profile.displayName ?? '')
  const [autoOpen, setAutoOpen] = useState(profile.autoOpen)
  const [error, setError] = useState<string | null>(null)
  const [setupBusy, setSetupBusy] = useState(false)
  const [setupNote, setSetupNote] = useState<string | null>(null)
  const [showManager, setShowManager] = useState(false)
  const problem = displayNameProblem(name)
  if (showManager) return <ProfileManagerDialog onClose={() => setShowManager(false)} />
  if (isGuest) {
    // A guest cannot change profile settings or reach other profiles; it can only end the session.
    return (
      <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
          <h2 id="profile-title">Guest</h2>
          <p>You are using a guest session. Nothing in it is kept: signing out or closing {BRAND_NAME} deletes it.</p>
          <div className="modal-actions">
            <button type="button" onClick={onClose}>
              Close
            </button>
            <button type="button" className="primary" onClick={onSignOut}>
              Sign out…
            </button>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        onSubmit={async (e) => {
          e.preventDefault()
          if (problem) return
          const err = await onSave({ displayName: name, autoOpen })
          if (err) setError(err)
          else onClose()
        }}
      >
        <h2 id="profile-title">Profile</h2>
        <DisplayNameInput value={name} onChange={setName} autoFocus showProblem />
        <label className="check" title={hasLock ? 'With an app lock the home page always asks for your PIN or password' : 'Opens the app straight away, without the home page'}>
          <input type="checkbox" checked={autoOpen && !hasLock} disabled={hasLock} onChange={(e) => setAutoOpen(e.target.checked)} />
          Open automatically (skip the home page)
        </label>
        {hasLock && <p className="hint">Not used while an app lock is set: the home page leads to the unlock screen.</p>}
        {error && <div className="lock-error">{error}</div>}
        <div className="hint">
          <button
            type="button"
            disabled={setupBusy}
            title="Lets several people use this computer, each with their own projects. Nothing is moved; a safety copy of the small settings files is made first."
            onClick={async () => {
              setSetupBusy(true)
              const r = await window.api.profile.setup()
              setSetupBusy(false)
              setSetupNote(r.ok ? `Profiles are set up. A safety copy is in ${r.backupDir}. Restart ${BRAND_NAME} to use them.` : r.error)
            }}
          >
            Set up profiles…
          </button>
          {setupNote && <p>{setupNote}</p>}
          {canSignOut && (
            <button type="button" title="Add, rename or remove profiles on this computer" onClick={() => setShowManager(true)}>
              Manage profiles…
            </button>
          )}
          {canSignOut && (
            <button type="button" title="Closes this profile's windows and returns to the profile list" onClick={onSignOut}>
              Sign out…
            </button>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!!problem} title={problem ?? 'Saves your name and choice'}>
            Save
          </button>
        </div>
      </form>
    </div>
  )
}
