import { useState } from 'react'
import { isProtectedPath, type LibrarySnapshot } from '../../../shared/library'
import { InfoTip } from './InfoTip'

const MIN = 8

/** Setting the password for protected folders; the recovery key (if chosen) is shown once afterwards. */
export function ProtectSetupDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }): React.JSX.Element {
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [recovery, setRecovery] = useState(true)
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const problem = pw.length < MIN ? `Use at least ${MIN} characters.` : pw !== again ? 'The two passwords are different.' : !recovery && !understood ? 'Confirm that you understand there is no way back without the password.' : null

  if (key) {
    return (
      <div className="modal-backdrop">
        <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="prot-key-title">
          <h2 id="prot-key-title">Save the recovery key for protected folders</h2>
          <div className="recovery-key">
            <code>{key}</code>
            <p className="hint">This is the only time the key is shown. Save it somewhere safe that isn't this computer only (a password manager, a file elsewhere, or printed).</p>
            <div className="row">
              <button onClick={() => void navigator.clipboard.writeText(key).then(() => setSaved('Copied.'))}>Copy</button>
              <button
                onClick={async () => {
                  const file = await window.api.security.saveRecoveryKey(key)
                  if (file) setSaved(`Saved to ${file}`)
                }}
              >
                Save to file…
              </button>
            </div>
            {saved && <p className="hint">{saved}</p>}
          </div>
          <div className="modal-actions row">
            <button className="primary" onClick={onDone}>
              I've saved it
            </button>
          </div>
        </div>
      </div>
    )
  }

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
          <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        </label>
        <label className="field">
          <span>The same password again</span>
          <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={recovery} onChange={(e) => setRecovery(e.target.checked)} />
          Create a recovery key (recommended)
        </label>
        {!recovery && (
          <div className="danger-box">
            <p>Without a recovery key, forgetting this password means the files in protected folders can never be opened again, by you or anyone else.</p>
            <label className="check">
              <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />I understand
            </label>
          </div>
        )}
        {error && <p className="warn">{error}</p>}
        {(pw || again) && problem && <p className="muted small">{problem}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={!!problem || busy}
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

/** Unlocking protected folders, or setting a new password with the recovery key. */
export function ProtectUnlockDialog({ hasRecovery, onDone, onCancel }: { hasRecovery: boolean; onDone: () => void; onCancel: () => void }): React.JSX.Element {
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
      const ok = mode === 'password' ? await window.api.library.protectUnlock(pw) : await window.api.library.protectRecover(rk, next)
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
        <h2 id="prot-unlock-title">{mode === 'password' ? 'Unlock protected folders' : 'Set a new password with the recovery key'}</h2>
        {mode === 'password' ? (
          <label className="field">
            <span>Password</span>
            <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
          </label>
        ) : (
          <>
            <label className="field">
              <span>Recovery key</span>
              <input value={rk} onChange={(e) => setRk(e.target.value)} autoFocus spellCheck={false} autoComplete="off" />
            </label>
            <label className="field">
              <span>New password</span>
              <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </label>
            <label className="field">
              <span>The same new password again</span>
              <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <p className="muted small">The recovery key keeps working afterwards.</p>
          </>
        )}
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button type="submit" className="primary" disabled={busy || (mode === 'password' ? !pw : !!recoverProblem)}>
            {busy ? 'Checking…' : mode === 'password' ? 'Unlock' : 'Set password and unlock'}
          </button>
          {hasRecovery && (
            <button type="button" className="link" onClick={() => setMode(mode === 'password' ? 'recover' : 'password')}>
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

/** The protected-folders part of the Library sidebar. */
export function ProtectionSection({
  lib,
  onSetup,
  onUnlock,
  onNewFolder,
  onNotice
}: {
  lib: LibrarySnapshot
  onSetup: () => void
  onUnlock: () => void
  onNewFolder: () => void
  onNotice: (m: string) => void
}): React.JSX.Element {
  const p = lib.protection
  return (
    <div className="lib-protect">
      <div className="lib-side-head">
        <span>Protected folders</span>
        <InfoTip topic="protected folders">
          Protected folders keep encrypted copies, opened with one password. While locked, nothing about their contents can be read. To preview or convert a protected video, the
          app may write a temporary decrypted copy into a private folder; it is removed after use, when you lock, and at the next start. Removing a file is not secure erasure.
          Strict mode never writes such copies (some videos then can't be previewed, prepared or exported). Locking the app locks protected folders too.
        </InfoTip>
      </div>
      {p.shared === 'none' && (
        <button className="link small" onClick={onSetup} title="Choose a password for encrypted folders">
          Set up protected folders…
        </button>
      )}
      {p.shared === 'locked' && (
        <button className="link small" onClick={onUnlock}>
          Unlock…
        </button>
      )}
      {p.shared === 'unlocked' && (
        <div className="column">
          <div className="row">
            <button className="link small" onClick={onNewFolder} title="A new folder whose imports are encrypted">
              + New protected folder
            </button>
            <button className="link small" onClick={() => void window.api.library.protectLock()} title="Lock protected folders now (their contents disappear until unlocked)">
              Lock
            </button>
          </div>
          <label className="check small" title="Never write temporary decrypted copies of protected items">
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
        An import into a protected folder was interrupted. {n.toLocaleString()} file{n === 1 ? ' was' : 's were'} not finished. Partly written copies were cleaned up, and
        finished copies it hadn't listed yet were set aside with removed items. The originals were not touched.
      </span>
      <button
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
      <button className="link" onClick={() => void window.api.library.dismissInterrupted()}>
        dismiss
      </button>
    </div>
  )
}
