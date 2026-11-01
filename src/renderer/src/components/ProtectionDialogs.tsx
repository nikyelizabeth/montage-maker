import { useState } from 'react'
import { AUTO_LOCK_MINUTES, isProtectedPath, PROTECTION_STATE_LABEL, type LibrarySnapshot, type ProtectedArea } from '../../../shared/library'
import { InfoTip } from './InfoTip'

export const MIN = 8
export const errText = (err: unknown): string => ((err as Error)?.message ?? String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/** A recovery key, shown once with ways to keep it. */
export function RecoveryKeyShown({ title, value, onDone }: { title: string; value: string; onDone: () => void }): React.JSX.Element {
  const [saved, setSaved] = useState<string | null>(null)
  return (
    <div className="modal-backdrop">
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="prot-key-title">
        <h2 id="prot-key-title">{title}</h2>
        <div className="recovery-key">
          <code>{value}</code>
          <p className="hint">This is the only time the key is shown. Save it somewhere safe that isn't this computer only (a password manager, a file elsewhere, or printed).</p>
          <div className="row">
            <button
              title="Copies the key to the clipboard so you can paste it into a password manager"
              onClick={() => void navigator.clipboard.writeText(value).then(() => setSaved('Copied.'))}
            >
              Copy
            </button>
            <button
              title="Saves the key as a text file. Keep a copy somewhere other than this computer"
              onClick={async () => {
                const file = await window.api.security.saveRecoveryKey(value)
                if (file) setSaved(`Saved to ${file}`)
              }}
            >
              Save to file…
            </button>
          </div>
          {saved && <p className="hint">{saved}</p>}
        </div>
        <div className="modal-actions row">
          <button className="primary" title="Closes this. The key can't be shown again; you can only replace it with a new one" onClick={onDone}>
            I've saved it
          </button>
        </div>
      </div>
    </div>
  )
}

/** How a protected area is named in dialogs: the shared password's folders, or one folder by its visible name. */
export const areaTitle = (a: ProtectedArea, folderName?: string): string => (a.kind === 'shared' ? 'protected folders' : `“${folderName ?? a.label}”`)

/** Setting the password for protected folders; the recovery key (if chosen) is shown once afterwards. */
export function ProtectSetupDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }): React.JSX.Element {
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [recovery, setRecovery] = useState(true)
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const problem = pw.length < MIN ? `Use at least ${MIN} characters.` : pw !== again ? 'The two passwords are different.' : !recovery && !understood ? 'Confirm that you understand there is no way back without the password.' : null

  if (key) return <RecoveryKeyShown title="Save the recovery key for protected folders" value={key} onDone={onDone} />

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="prot-setup-title">
        <h2 id="prot-setup-title">Set up protected folders</h2>
        <p>
          Protected folders keep encrypted copies of what you import into them. One password opens all of them. While they're locked, their names, files, thumbnails and details
          can't be read, and the Library shows them only as “Protected folder”.
        </p>
        <p className="muted small">
          Importing into a protected folder copies the files and encrypts the copies. The originals stay where they are, unencrypted and untouched; remove them yourself if you no
          longer want them. Existing Library items are not changed.
        </p>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="new-password"
            title={`At least ${MIN} characters. Opens every folder that uses the shared password`}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoFocus
          />
        </label>
        <label className="field">
          <span>The same password again</span>
          <input type="password" autoComplete="new-password" title="Type the password again to check for typos" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={recovery}
            title="Shows a one-time key that can set a new shared password if you forget it. It opens protected folders only"
            onChange={(e) => setRecovery(e.target.checked)}
          />
          Create a recovery key (recommended)
        </label>
        {!recovery && (
          <div className="danger-box">
            <p>Without a recovery key, forgetting this password means the files in protected folders can never be opened again, by you or anyone else.</p>
            <label className="check">
              <input
                type="checkbox"
                checked={understood}
                title="Needed to continue without a recovery key: a forgotten password then can't be recovered"
                onChange={(e) => setUnderstood(e.target.checked)}
              />
              I understand
            </label>
          </div>
        )}
        {error && <p className="warn">{error}</p>}
        {(pw || again) && problem && <p className="muted small">{problem}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={!!problem || busy}
            title={busy ? 'Setting up…' : problem ?? 'Sets the shared password. Nothing already in the Library is moved or encrypted'}
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                const r = await window.api.library.protectSetup(pw, recovery)
                setPw('')
                setAgain('')
                if (r.recoveryKey) setKey(r.recoveryKey)
                else onDone()
              } catch (err) {
                setError((err as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Setting up…' : 'Set password'}
          </button>
          <button onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/** Unlocking a protected area, or setting a new password for it with its recovery key. */
export function ProtectUnlockDialog({ area, onDone, onCancel }: { area: ProtectedArea; onDone: () => void; onCancel: () => void }): React.JSX.Element {
  const hasRecovery = area.recovery
  const [mode, setMode] = useState<'password' | 'recover'>('password')
  const [pw, setPw] = useState('')
  const [rk, setRk] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const ok = mode === 'password' ? await window.api.library.protectUnlock(pw, area.id) : await window.api.library.protectRecover(rk, next, area.id)
      if (ok) {
        setPw('')
        setNext('')
        setAgain('')
        setRk('')
        onDone()
      } else setError(mode === 'password' ? 'That password is not right.' : 'That recovery key is not right.')
    } catch (err) {
      setError((err as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
    } finally {
      setBusy(false)
    }
  }
  const recoverProblem = !rk.trim() ? 'Enter the recovery key.' : next.length < MIN ? `Use at least ${MIN} characters for the new password.` : next !== again ? 'The two new passwords are different.' : null
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="prot-unlock-title"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy && (mode === 'password' ? pw : !recoverProblem)) void submit()
        }}
      >
        <h2 id="prot-unlock-title">{mode === 'password' ? `Unlock ${areaTitle(area)}` : 'Set a new password with the recovery key'}</h2>
        {area.kind === 'separate' && mode === 'password' && <p className="muted small">This folder has its own password; the shared password doesn't open it.</p>}
        {mode === 'password' ? (
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              title={area.kind === 'separate' ? "This folder's own password" : 'The shared password for protected folders'}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoFocus
            />
          </label>
        ) : (
          <>
            <label className="field">
              <span>Recovery key</span>
              <input
                value={rk}
                title="The recovery key saved when this password was set. Each key opens only its own protected area"
                onChange={(e) => setRk(e.target.value)}
                autoFocus
                spellCheck={false}
                autoComplete="off"
              />
            </label>
            <label className="field">
              <span>New password</span>
              <input
                type="password"
                autoComplete="new-password"
                title={`At least ${MIN} characters. Replaces the forgotten password`}
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </label>
            <label className="field">
              <span>The same new password again</span>
              <input type="password" autoComplete="new-password" title="Type the new password again to check for typos" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <p className="muted small">The recovery key keeps working afterwards.</p>
          </>
        )}
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            type="submit"
            className="primary"
            disabled={busy || (mode === 'password' ? !pw : !!recoverProblem)}
            title={
              busy
                ? 'Checking…'
                : mode === 'password'
                  ? !pw
                    ? 'Type the password first'
                    : 'Opens the contents until they are locked again'
                  : recoverProblem ?? 'Sets the new password and unlocks; the recovery key keeps working'
            }
          >
            {busy ? 'Checking…' : mode === 'password' ? 'Unlock' : 'Set password and unlock'}
          </button>
          {hasRecovery && (
            <button
              type="button"
              className="link"
              title={mode === 'password' ? 'Use the recovery key to set a new password' : 'Go back to unlocking with the password'}
              onClick={() => setMode(mode === 'password' ? 'recover' : 'password')}
            >
              {mode === 'password' ? 'Forgot the password?' : 'Use the password'}
            </button>
          )}
          <button type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

/** A new password for an unlocked area. Files aren't re-encrypted; the recovery key stays as it is. */
export function ChangePasswordDialog({ area, name, onDone, onCancel }: { area: ProtectedArea; name?: string; onDone: () => void; onCancel: () => void }): React.JSX.Element {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const problem = !current ? 'Enter the current password.' : next.length < MIN ? `Use at least ${MIN} characters for the new password.` : next !== again ? 'The two new passwords are different.' : null
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="prot-change-title"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || problem) return
          setBusy(true)
          setError(null)
          try {
            if (await window.api.library.protectChangePassword(current, next, area.id)) {
              setCurrent('')
              setNext('')
              setAgain('')
              onDone()
            } else setError('The current password is not right.')
          } catch (err) {
            setError(errText(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <h2 id="prot-change-title">Change the password of {areaTitle(area, name)}</h2>
        <p className="muted small">The files stay as they are (the key that encrypts them is kept, under the new password). The recovery key, if there is one, keeps working.</p>
        <label className="field">
          <span>Current password</span>
          <input
            type="password"
            autoComplete="current-password"
            title="The password that opens this area now"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoFocus
          />
        </label>
        <label className="field">
          <span>New password</span>
          <input type="password" autoComplete="new-password" title={`At least ${MIN} characters`} value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label className="field">
          <span>The same new password again</span>
          <input type="password" autoComplete="new-password" title="Type the new password again to check for typos" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        {error && <p className="warn">{error}</p>}
        {(next || again) && problem && <p className="muted small">{problem}</p>}
        <div className="modal-actions row">
          <button
            type="submit"
            className="primary"
            disabled={busy || !!problem}
            title={busy ? 'Changing…' : problem ?? 'The old password stops working. Files are not re-encrypted'}
          >
            {busy ? 'Changing…' : 'Change password'}
          </button>
          <button type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

/** Replaces an area's recovery key (or adds one); the new key is shown once and an earlier one stops working. */
export function NewRecoveryKeyDialog({ area, name, onDone, onCancel }: { area: ProtectedArea; name?: string; onDone: () => void; onCancel: () => void }): React.JSX.Element {
  const [key, setKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (key) return <RecoveryKeyShown title={`Save the new recovery key for ${areaTitle(area, name)}`} value={key} onDone={onDone} />
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="prot-rk-title">
        <h2 id="prot-rk-title">{area.recovery ? 'Replace the recovery key' : 'Create a recovery key'}</h2>
        <p>
          {area.recovery
            ? `A new recovery key for ${areaTitle(area, name)} is made and shown once. The old one stops working.`
            : `A recovery key lets you set a new password for ${areaTitle(area, name)} if you forget it. It is shown once.`}
        </p>
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={busy}
            title={area.recovery ? 'Makes a new key and shows it once; the old key stops working' : 'Makes a key and shows it once'}
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                setKey(await window.api.library.protectNewRecoveryKey(area.id))
              } catch (err) {
                setError(errText(err))
              } finally {
                setBusy(false)
              }
            }}
          >
            {area.recovery ? 'Replace it' : 'Create it'}
          </button>
          <button onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * A new protected folder: with the shared password, or with its own password (a separate area that
 * no other password opens). Inside a protected folder only its own password is offered, since
 * folders made there with New subfolder are protected already.
 */
export function NewProtectedFolderDialog({
  lib,
  parent,
  onDone,
  onCancel
}: {
  lib: LibrarySnapshot
  /** Created inside this folder; null for the top level. */
  parent: { id: string; name: string; protectedAlready: boolean } | null
  onDone: (id: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const sharedOpen = lib.protection.shared === 'unlocked'
  const sharedOk = sharedOpen && !parent?.protectedAlready && lib.mode !== 'encrypted'
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'shared' | 'separate'>(sharedOk ? 'shared' : 'separate')
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [recovery, setRecovery] = useState(true)
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [made, setMade] = useState<{ id: string; recoveryKey: string } | null>(null)
  if (made) return <RecoveryKeyShown title={`Save the recovery key for “${name.trim()}”`} value={made.recoveryKey} onDone={() => onDone(made.id)} />
  const problem = !name.trim()
    ? 'Give the folder a name.'
    : kind === 'shared'
      ? null
      : pw.length < MIN
        ? `Use at least ${MIN} characters.`
        : pw !== again
          ? 'The two passwords are different.'
          : !recovery && !understood
            ? 'Confirm that you understand there is no way back without the password.'
            : null
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="prot-new-title"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || problem) return
          setBusy(true)
          setError(null)
          try {
            if (kind === 'shared') onDone(await window.api.library.newProtectedFolder(name, parent?.id ?? null))
            else {
              const r = await window.api.library.newSeparateFolder(name, parent?.id ?? null, pw, recovery)
              setPw('')
              setAgain('')
              if (r.recoveryKey) setMade({ id: r.id, recoveryKey: r.recoveryKey })
              else onDone(r.id)
            }
          } catch (err) {
            setError(errText(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <h2 id="prot-new-title">{parent ? `New protected folder in “${parent.name}”` : 'New protected folder'}</h2>
        <label className="field">
          <span>Name</span>
          <input
            value={name}
            title="Up to 120 characters. Shown only while the folder is unlocked"
            onChange={(e) => setName(e.target.value)}
            autoFocus
            maxLength={120}
          />
        </label>
        <fieldset className="field">
          <legend>Password</legend>
          <label
            className="check"
            title={
              sharedOk
                ? undefined
                : lib.mode === 'encrypted'
                  ? 'Everything in this Library uses the shared password already; use New folder'
                  : parent?.protectedAlready
                    ? 'Use New subfolder for a folder protected like the one it is in'
                    : 'Set up or unlock protected folders first'
            }
          >
            <input type="radio" name="prot-kind" checked={kind === 'shared'} disabled={!sharedOk} onChange={() => setKind('shared')} />
            The shared password (opens with the other protected folders)
          </label>
          <label className="check" title="A separate password and, if you choose, its own recovery key. Neither opens any other folder">
            <input type="radio" name="prot-kind" checked={kind === 'separate'} onChange={() => setKind('separate')} />
            Its own password (no other password opens it, not even the shared one)
          </label>
        </fieldset>
        {kind === 'separate' && (
          <>
            <label className="field">
              <span>Password for this folder</span>
              <input type="password" autoComplete="new-password" title={`At least ${MIN} characters. Opens this folder only`} value={pw} onChange={(e) => setPw(e.target.value)} />
            </label>
            <label className="field">
              <span>The same password again</span>
              <input type="password" autoComplete="new-password" title="Type the password again to check for typos" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={recovery}
                title="Shows a one-time key that can set a new password for this folder only if you forget it"
                onChange={(e) => setRecovery(e.target.checked)}
              />
              Create a recovery key (recommended)
            </label>
            {!recovery && (
              <div className="danger-box">
                <p>Without a recovery key, forgetting this password means the files in this folder can never be opened again, by you or anyone else.</p>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={understood}
                    title="Needed to continue without a recovery key: a forgotten password then can't be recovered"
                    onChange={(e) => setUnderstood(e.target.checked)}
                  />
                  I understand
                </label>
              </div>
            )}
            {parent && <p className="muted small">Unlocking “{parent.name}” won't open it; it locks whenever “{parent.name}” locks.</p>}
          </>
        )}
        <p className="muted small">Outside the folder, only a neutral label like “Protected folder 2” is shown. Nothing already in the Library is moved or encrypted.</p>
        {error && <p className="warn">{error}</p>}
        {(name || pw || again) && problem && <p className="muted small">{problem}</p>}
        <div className="modal-actions row">
          <button
            type="submit"
            className="primary"
            disabled={busy || !!problem}
            title={busy ? 'Creating…' : problem ?? 'Creates the empty folder. Files imported into it are encrypted copies'}
          >
            {busy ? 'Creating…' : 'Create folder'}
          </button>
          <button type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

/** The protected-folders part of the Library sidebar. */
export function ProtectionSection({
  lib,
  onSetup,
  onUnlock,
  onNewFolder,
  onChangePassword,
  onNewRecoveryKey,
  onEncryptLibrary,
  onLeaveEncrypted,
  onNotice
}: {
  lib: LibrarySnapshot
  onSetup: () => void
  onUnlock: (area: ProtectedArea) => void
  onNewFolder: () => void
  onChangePassword: (area: ProtectedArea) => void
  onNewRecoveryKey: (area: ProtectedArea) => void
  onEncryptLibrary: () => void
  onLeaveEncrypted: () => void
  onNotice: (m: string) => void
}): React.JSX.Element {
  const p = lib.protection
  const shared = p.areas.find((a) => a.kind === 'shared')
  const anyOpen = p.areas.some((a) => a.unlocked)
  const whole = lib.mode === 'encrypted'
  return (
    <div className="lib-protect">
      <div className="lib-side-head">
        <span>{whole ? 'Encrypted Library' : 'Protected folders'}</span>
        <InfoTip topic="protected folders">
          Protected folders keep encrypted copies. Most share one password; a folder can instead have its own, which no other password opens (locking the folder around it
          locks it too). While locked, nothing about their contents can be read. Locking stops playback, closes open files and pauses jobs that read them. To preview or convert a protected video, the
          app may write a temporary decrypted copy into a private folder; it is removed after use, when you lock, and at the next start. Removing a file is not secure erasure.
          Strict mode never writes such copies (some videos then can't be previewed, prepared or exported). Locking the app locks protected folders too. “Encrypt the whole
          Library” puts everything in the Library under the shared password (folders with their own password keep it); unencrypted copies then go to a normal folder outside it.
        </InfoTip>
      </div>
      {whole && shared && !shared.unlocked && <span className="muted small">Everything in the Library is encrypted and locked.</span>}
      {p.shared === 'none' && (
        <button className="link small" onClick={onSetup} title="Choose a password for encrypted folders">
          Set up protected folders…
        </button>
      )}
      {shared && !shared.unlocked && (
        <button className="link small" onClick={() => onUnlock(shared)} title={`${PROTECTION_STATE_LABEL.locked}. Folders with their own password unlock separately.`}>
          Unlock…
        </button>
      )}
      <div className="row">
        <button
          className="link small"
          onClick={onNewFolder}
          title={whole ? 'A new folder with its own password (everything else in this Library uses the shared one)' : 'A new folder whose imports are encrypted, with the shared password or its own'}
        >
          {whole ? '+ New folder with its own password' : '+ New protected folder'}
        </button>
        {shared?.unlocked && (
          <button
            className="link small"
            onClick={() => void window.api.library.protectLock([shared.id])}
            title="Lock the folders that use the shared password, and any folder inside them (their contents disappear until unlocked)"
          >
            Lock
          </button>
        )}
        {anyOpen && p.areas.length > 1 && (
          <button className="link small" onClick={() => void window.api.library.protectLockAll()} title="Lock every protected folder, including those with their own password">
            Lock all
          </button>
        )}
      </div>
      {shared?.unlocked && (
        <div className="row">
          <button className="link small" onClick={() => onChangePassword(shared)} title="Choose a new shared password (files are not re-encrypted)">
            Change password…
          </button>
          <button className="link small" onClick={() => onNewRecoveryKey(shared)} title={shared.recovery ? 'Replace the recovery key (the old one stops working)' : 'Create a recovery key'}>
            {shared.recovery ? 'New recovery key…' : 'Create recovery key…'}
          </button>
        </div>
      )}
      {shared?.unlocked &&
        (whole ? (
          <button className="link small" onClick={onLeaveEncrypted} title="Go back to unencrypted and protected folders side by side; nothing is decrypted">
            Stop encrypting the whole Library…
          </button>
        ) : (
          <button className="link small" onClick={onEncryptLibrary} title="Encrypt everything in the Library with the shared password, after checking space; originals are kept until each copy is verified">
            Encrypt the whole Library…
          </button>
        ))}
      {p.closing && (
        <span className="warn-text small" role="status">
          Locking… waiting for a job or import to stop using protected files.
        </span>
      )}
      {p.waitingJobs > 0 && (
        <span className="muted small" title="Unlock the folder, then resume them on the Jobs tab">
          {p.waitingJobs} job{p.waitingJobs === 1 ? '' : 's'} waiting for a locked folder
        </span>
      )}
      {p.areas.length > 0 && (
        <div className="column">
          <label className="field small" title="Locks every protected folder after this long without using the app (also while it's in the background). Unlocking counts as use.">
            <span>Lock when idle for</span>
            <select
              value={p.autoLock.idleMinutes}
              aria-label="Lock protected folders when idle for"
              onChange={(e) => void window.api.library.setAutoLock({ ...p.autoLock, idleMinutes: Number(e.target.value) })}
            >
              {AUTO_LOCK_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'Never' : m < 60 ? `${m} min` : `${m / 60} hour${m === 60 ? '' : 's'}`}
                </option>
              ))}
            </select>
          </label>
          <label className="check small" title="Locks every protected folder when the computer goes to sleep or its screen is locked">
            <input type="checkbox" checked={p.autoLock.onSleep} onChange={(e) => void window.api.library.setAutoLock({ ...p.autoLock, onSleep: e.target.checked })} />
            Also when the computer sleeps or is locked
          </label>
        </div>
      )}
      {anyOpen && (
        <div className="column">
          <label className="check small" title="Never write temporary decrypted copies of protected items. Some protected videos and sound files then can't be previewed, converted or exported">
            <input
              type="checkbox"
              checked={p.strict}
              onChange={async (e) => {
                const on = e.target.checked
                await window.api.library.setStrict(on)
                onNotice(
                  on
                    ? 'Strict mode is on: no temporary decrypted copies. Protected videos and sound files can no longer be prepared, previewed through FFmpeg, converted or exported.'
                    : 'Strict mode is off.'
                )
              }}
            />
            Strict mode
          </label>
          {p.staged > 0 && (
            <span className="muted small" title="Removed after a short while unused, when you lock, and at the next start">
              {p.staged} temporary decrypted cop{p.staged === 1 ? 'y' : 'ies'} in use
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/** Shown where outputs are made (Export, Convert, Split / Trim) when an input is an encrypted Library item. */
export function PlainOutputNote({ paths }: { paths: string[] }): React.JSX.Element | null {
  if (!paths.some(isProtectedPath)) return null
  return (
    <p className="warn-text small" role="note">
      Some of these files are from protected folders. What you make from them is saved unencrypted where you choose, under a neutral name.
    </p>
  )
}

/** After an import into a protected folder was cut short (a crash or power loss). */
export function InterruptedImport({ lib, onNotice }: { lib: LibrarySnapshot; onNotice: (m: string) => void }): React.JSX.Element | null {
  const n = lib.protection.interrupted.length
  if (!n) return null
  return (
    <div className="busy row">
      <span className="warn">
        An import into a protected folder was interrupted (the app closed, or the folder was locked). {n.toLocaleString()} file{n === 1 ? ' was' : 's were'} not finished. Partly written copies were cleaned up, and
        finished copies it hadn't listed yet were set aside with removed items. The originals were not touched.
      </span>
      <button
        title="Imports the unfinished files again from their originals. Only folders that are unlocked are imported into"
        onClick={async () => {
          try {
            await window.api.library.importInterrupted()
          } catch (err) {
            onNotice((err as Error).message)
          }
        }}
      >
        Import again
      </button>
      <button className="link" title="Hides this message without importing anything" onClick={() => void window.api.library.dismissInterrupted()}>
        dismiss
      </button>
    </div>
  )
}
