import { useEffect, useState } from 'react'
import { ProfileManagerDialog } from './ProfileManagerDialog'
import { Dialog } from '../ui/Dialog'
import { Popover } from '../ui/Popup'
import { BRAND_NAME } from '../../../shared/brand'
import { showsAddProfile } from '../../../shared/accounts'
import { GuestTile } from './LoginTiles'
import { BrandLockup } from './BrandMark'
import { LoginFooter, LoginWatermark } from './LoginParts'
import { avatarHue, DISPLAY_NAME_MAX, displayNameProblem, initials, type Profile } from '../../../shared/profile'

/** The user's initials on a colour taken from the name. `gradient` builds a diagonal two-tone fill from the same colour (login tiles). */
export function ProfileAvatar({ name, size = 'normal', gradient = false }: { name: string; size?: 'normal' | 'large'; gradient?: boolean }): React.JSX.Element {
  const hue = avatarHue(name)
  const colour = `hsl(${hue} 55% 42%)` /* design-check-allow: per-profile generated hue */
  const style = gradient ? { '--avatar-color': colour } as React.CSSProperties : { background: colour }
  return (
    <span className={`profile-avatar ${size}${gradient ? ' gradient' : ''}`} aria-hidden="true" style={style}>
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
  /** Guests enabled: draws the Guest tile; resolves to an error message, or null when the session is ending. */
  onGuest?: () => Promise<string | null>
}

/** Shown at start (and from the unlock screen's "Switch user / home"): the app's title and the user tile(s). */
export function HomePage({ name, hasLock, autoOpen, onOpen, onAutoOpen, addMode, onAddAccount, onGuest }: HomeProps): React.JSX.Element {
  const [guestNote, setGuestNote] = useState<string | null>(null)
  const [guestBusy, setGuestBusy] = useState(false)
  return (
    <div className="lock-screen home-page login-screen">
      <LoginWatermark />
      <div className="login-top">
        <div className="login-brand" role="img" aria-label="Montage Mirage">
          <BrandLockup size={72} variant="stacked" />
        </div>
        <p className="login-choose">Choose a profile</p>
        <ul className="login-profiles" aria-label="Users">
          <li>
            <button
              className="login-profile selected"
              aria-current="true"
              autoFocus
              data-tile="me"
              title={hasLock ? `Unlock as ${name}` : `Open ${BRAND_NAME} as ${name}`}
              onClick={onOpen}
            >
              <ProfileAvatar name={name} size="large" gradient />
              <span className="login-profile-name">{name}</span>
              <span className="login-profile-kind">{hasLock ? 'Protected' : 'Open'}</span>
            </button>
          </li>
          {onGuest && (
            <li>
              <GuestTile
                busy={guestBusy}
                onClick={() => {
                  setGuestBusy(true)
                  void onGuest().then((err) => {
                    setGuestBusy(false)
                    setGuestNote(err)
                  })
                }}
              />
            </li>
          )}
        </ul>
        {guestNote && (
          <div className="lock-error" role="alert" data-login-note>
            {guestNote}
          </div>
        )}
        {!hasLock && (
          <label className="check home-auto" title="Next time the app opens straight away, without this page. Change it in Settings → Profile….">
            <input type="checkbox" checked={autoOpen} onChange={(e) => onAutoOpen(e.target.checked)} />
            Open automatically next time
          </label>
        )}
        {showsAddProfile(addMode) && onAddAccount && (
          <button className="login-add" data-tile="add-account" title={addMode === 'setup' ? 'Set up profiles' : 'Add another account on this computer'} onClick={onAddAccount}>
            + Add profile
          </button>
        )}
      </div>
      <LoginFooter />
    </div>
  )
}

/** A display-name text box with its rule and problem shown under it. */
export function DisplayNameInput({
  value,
  onChange,
  autoFocus,
  showProblem,
  quietHint
}: {
  value: string
  onChange: (v: string) => void
  autoFocus?: boolean
  showProblem: boolean
  /** No explanation line under the field (the caller puts it behind a "?" button); a problem still shows. */
  quietHint?: boolean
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
      {showProblem && problem ? (
        <span className="hint error">{problem}</span>
      ) : (
        !quietHint && <span className="hint">{`Up to ${DISPLAY_NAME_MAX} characters. You can change it later in Settings → Profile….`}</span>
      )}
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
    <Dialog
      title="What should we call you?"
      size="S"
      dismissible={false}
      onClose={() => undefined}
      actions={
        <button type="submit" form="name-prompt-form" className="primary" disabled={busy} title="Saves the name and continues">
          Continue
        </button>
      }
    >
      <form
        id="name-prompt-form"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <p className="muted">{BRAND_NAME} now opens on a home page with your name. It stays on this computer.</p>
        <DisplayNameInput value={value} onChange={setValue} autoFocus showProblem={tried} />
        {error && <div className="lock-error">{error}</div>}
      </form>
    </Dialog>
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
      <Dialog
        title="Guest"
        size="S"
        onClose={onClose}
        actions={
          <>
            <button type="button" onClick={onClose}>
              Close
            </button>
            <button type="button" className="primary" onClick={onSignOut}>
              Sign out…
            </button>
          </>
        }
      >
        <p>You are using a guest session. Nothing in it is kept: signing out or closing {BRAND_NAME} deletes it.</p>
      </Dialog>
    )
  }
  return (
    <Dialog
      title="Profile"
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="profile-form" className="primary" disabled={!!problem} title={problem ?? 'Saves your name and choice'}>
            Save
          </button>
        </>
      }
    >
      <form
        id="profile-form"
        onSubmit={async (e) => {
          e.preventDefault()
          if (problem) return
          const err = await onSave({ displayName: name, autoOpen })
          if (err) setError(err)
          else onClose()
        }}
      >
        <div className="profile-row">
          <DisplayNameInput value={name} onChange={setName} autoFocus showProblem quietHint />
          <Popover label="About your name" trigger="?">
            <p className="small">{`Up to ${DISPLAY_NAME_MAX} characters. Shown on the home page and the unlock screen. It stays on this computer and is never put into exports.`}</p>
          </Popover>
        </div>
        <div className="profile-row">
          <label className="check" title={hasLock ? 'With an app lock the home page always asks for your PIN or password' : 'Opens the app straight away, without the home page'}>
            <input type="checkbox" checked={autoOpen && !hasLock} disabled={hasLock} onChange={(e) => setAutoOpen(e.target.checked)} />
            Open automatically (skip the home page)
          </label>
          <Popover label="About opening automatically" trigger="?">
            <p className="small">
              {hasLock
                ? 'Not used while an app lock is set: the home page leads to the unlock screen, which always asks for your PIN or password.'
                : 'Opens the app straight away, without the home page.'}
            </p>
          </Popover>
        </div>
        {error && <div className="lock-error">{error}</div>}
        <div className="profile-actions">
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
        {setupNote && <p className="hint">{setupNote}</p>}
      </form>
    </Dialog>
  )
}
