import { useEffect, useState } from 'react'
import { isProtectedPath, type CollectResult, type DomainRecord, type LibrarySnapshot } from '../../../shared/library'
import type { AudioTrack, MediaItem, Project } from '../../../shared/types'
import { errText, MIN, RecoveryKeyShown } from './ProtectionDialogs'

/** An error to show, or null when it worked. */
type Outcome = string | null

const SEPARATE_NOTE = "Folder and app passwords don't open this project, and its password doesn't open them."

/** Files a project uses that aren't in protected Library folders. */
export const externalSources = (p: Project): (MediaItem | AudioTrack)[] =>
  [...p.media, ...p.audio, ...(p.layerMedia ?? [])].filter((m) => !isProtectedPath(m.path))

/** The password of a project that has its own, or a new one set with its recovery key. */
export function ProjectUnlockDialog({
  name,
  recovery,
  unlock,
  recover,
  onCancel
}: {
  name: string
  recovery: boolean
  unlock: (password: string) => Promise<Outcome>
  recover: (recoveryKey: string, next: string) => Promise<Outcome>
  onCancel: () => void
}): React.JSX.Element {
  const [mode, setMode] = useState<'password' | 'recover'>('password')
  const [pw, setPw] = useState('')
  const [rk, setRk] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recoverProblem = !rk.trim() ? 'Enter the recovery key.' : next.length < MIN ? `Use at least ${MIN} characters for the new password.` : next !== again ? 'The two new passwords are different.' : null
  const submit = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const err = mode === 'password' ? await unlock(pw) : await recover(rk, next)
      if (err) setError(err)
      else {
        setPw('')
        setRk('')
        setNext('')
        setAgain('')
      }
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="proj-unlock-title"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy && (mode === 'password' ? pw : !recoverProblem)) void submit()
        }}
      >
        <h2 id="proj-unlock-title">{mode === 'password' ? `Unlock ${name}` : 'Set a new password with the recovery key'}</h2>
        {mode === 'password' ? (
          <>
            <p className="muted small">This project has its own password. {SEPARATE_NOTE}</p>
            <label className="field">
              <span>Project password</span>
              <input
                type="password"
                autoComplete="current-password"
                title="This project's own password. App and folder passwords don't open it"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                autoFocus
              />
            </label>
          </>
        ) : (
          <>
            <label className="field">
              <span>Recovery key</span>
              <input
                value={rk}
                title="The recovery key saved when this project was protected. It opens this project only"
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
                title={`At least ${MIN} characters. Replaces the forgotten password for this project`}
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </label>
            <label className="field">
              <span>The same new password again</span>
              <input type="password" autoComplete="new-password" title="Type the new password again to check for typos" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <p className="muted small">
              The project file and its autosave take the new password at once. Copies saved elsewhere keep the old one. The recovery key keeps working.
            </p>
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
                    ? 'Type the project password first'
                    : 'Opens the project until it is locked again'
                  : recoverProblem ?? 'Sets the new password on the saved file and autosave, then opens the project'
            }
          >
            {busy ? 'Checking…' : mode === 'password' ? 'Unlock' : 'Set password and unlock'}
          </button>
          {recovery && (
            <button
              type="button"
              className="link"
              title={mode === 'password' ? "Use this project's recovery key to set a new password" : 'Go back to unlocking with the password'}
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

/** Gives the open project its own password; the recovery key (if chosen) is shown once afterwards. */
export function ProtectProjectDialog({
  filePath,
  external,
  onProtected,
  onClose
}: {
  filePath: string | null
  external: number
  onProtected: (record: DomainRecord) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [recovery, setRecovery] = useState(true)
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const problem = pw.length < MIN ? `Use at least ${MIN} characters.` : pw !== again ? 'The two passwords are different.' : !recovery && !understood ? 'Confirm that you understand there is no way back without the password.' : null

  if (key) return <RecoveryKeyShown title="Save the recovery key for this project" value={key} onDone={onClose} />

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="proj-protect-title">
        <h2 id="proj-protect-title">Protect this project with a password</h2>
        <p>
          The project file, its autosave and the copies export jobs keep are encrypted with this password. While the project is locked, nothing in it can be read: not its texts,
          the files it uses, or its settings.
        </p>
        <p className="muted small">
          {filePath
            ? 'The saved file is rewritten encrypted now, with what it already holds. Unsaved changes stay unsaved; their autosave is encrypted too.'
            : 'The project has no file yet; saving writes it encrypted.'}{' '}
          Earlier export jobs of this saved file are encrypted too; jobs from before it had a file (or from older versions of the app) keep their unencrypted copy until you remove
          them from the Jobs list. Copies saved earlier (with Save as…, unencrypted copies or backups) don't change. {SEPARATE_NOTE}
        </p>
        {external > 0 && (
          <p className="muted small">
            The project uses {external.toLocaleString()} file{external === 1 ? '' : 's'} outside protected Library folders. The password doesn't encrypt those files; use “Collect external
            sources” to put encrypted copies in a protected folder.
          </p>
        )}
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="new-password"
            title={`At least ${MIN} characters. Opens this project only`}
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
            title="Shows a one-time key that can set a new password for this project only if you forget it"
            onChange={(e) => setRecovery(e.target.checked)}
          />
          Create a recovery key for this project (recommended)
        </label>
        {!recovery && (
          <div className="danger-box">
            <p>Without a recovery key, forgetting this password means the project can never be opened again, by you or anyone else.</p>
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
            title={
              busy
                ? 'Protecting…'
                : problem ?? 'Encrypts the project file and its autosave with this password. Files the project uses are not encrypted'
            }
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                const r = await window.api.project.protect(pw, recovery, filePath)
                setPw('')
                setAgain('')
                await onProtected(r.record)
                if (r.recoveryKey) setKey(r.recoveryKey)
                else onClose()
              } catch (err) {
                setError(errText(err))
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Protecting…' : 'Protect project'}
          </button>
          <button onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/** A new password for the project; the encrypted contents and the recovery key stay as they are. */
export function ProjectPasswordDialog({
  record,
  filePath,
  onChanged,
  onCancel
}: {
  record: DomainRecord
  filePath: string | null
  onChanged: (record: DomainRecord) => void
  onCancel: () => void
}): React.JSX.Element {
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
        aria-labelledby="proj-change-title"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || problem) return
          setBusy(true)
          setError(null)
          try {
            const r = await window.api.project.changePassword(record, current, next, filePath)
            if ('error' in r) setError('The current password is not right.')
            else {
              setCurrent('')
              setNext('')
              setAgain('')
              onChanged(r.record)
            }
          } catch (err) {
            setError(errText(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <h2 id="proj-change-title">Change the project's password</h2>
        <p className="muted small">
          The saved file and the autosave take the new password now; unsaved changes stay unsaved. Copies saved elsewhere earlier keep the old password. The recovery key, if there
          is one, keeps working.
        </p>
        <label className="field">
          <span>Current password</span>
          <input
            type="password"
            autoComplete="current-password"
            title="The password that opens this project now"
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
            title={busy ? 'Changing…' : problem ?? 'Re-saves the saved file and autosave under the new password. Copies saved elsewhere keep the old one'}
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

/** Removes the project's password after it is entered once more. */
export function RemoveProjectPasswordDialog({
  record,
  filePath,
  appEncrypted,
  onRemoved,
  onCancel
}: {
  record: DomainRecord
  filePath: string | null
  appEncrypted: boolean
  onRemoved: () => Promise<void>
  onCancel: () => void
}): React.JSX.Element {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
      <form
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="proj-remove-title"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || !pw) return
          setBusy(true)
          setError(null)
          try {
            const r = await window.api.project.unprotect(record, pw, filePath)
            if ('error' in r) setError(r.error)
            else {
              setPw('')
              await onRemoved()
            }
          } catch (err) {
            setError(errText(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <h2 id="proj-remove-title">Remove the project's password?</h2>
        <p className="muted small">If this password still protects encrypted recordings or mixes, removal is unavailable so their key is kept.</p>
        <div className="danger-box">
          <p>
            {filePath ? 'The saved file and the autosave' : 'The autosave'} will be written {appEncrypted ? "with only the app's own encryption" : 'unencrypted'}, and its export jobs
            are saved like any other. {appEncrypted ? 'Anyone who can unlock the app' : 'Anyone who can open the file'} can then read the project.
          </p>
        </div>
        <label className="field">
          <span>Project password</span>
          <input
            type="password"
            autoComplete="current-password"
            title="Enter the current project password to confirm removing it"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoFocus
          />
        </label>
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            type="submit"
            className="danger"
            disabled={busy || !pw}
            title={
              busy
                ? 'Removing…'
                : !pw
                  ? 'Type the project password first'
                  : appEncrypted
                    ? "Re-saves the project with only the app's own encryption"
                    : 'Re-saves the project unencrypted. Anyone who can open the file can read it'
            }
          >
            {busy ? 'Removing…' : 'Remove password'}
          </button>
          <button type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

/** Creates or replaces the project's recovery key; the old one stops working. */
export function ProjectRecoveryKeyDialog({
  record,
  filePath,
  onChanged,
  onClose
}: {
  record: DomainRecord
  filePath: string | null
  onChanged: (record: DomainRecord) => void
  onClose: () => void
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  if (key) return <RecoveryKeyShown title="Save the new recovery key for this project" value={key} onDone={onClose} />
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="proj-rk-title">
        <h2 id="proj-rk-title">{record.recovery ? 'Replace the recovery key' : 'Create a recovery key'}</h2>
        <p className="muted small">
          {record.recovery ? 'The old recovery key stops working for the saved file and the autosave. ' : ''}A recovery key lets you set a new password if you forget this one.
          Copies of the project saved elsewhere keep what they had.
        </p>
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={busy}
            title={
              record.recovery
                ? 'Makes a new key for this project and shows it once; the old key stops working for the saved file and autosave'
                : 'Makes a key for this project and shows it once'
            }
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                const r = await window.api.project.newRecoveryKey(record, filePath)
                onChanged(r.record)
                setKey(r.recoveryKey)
              } catch (err) {
                setError(errText(err))
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Creating…' : record.recovery ? 'Replace recovery key' : 'Create recovery key'}
          </button>
          <button onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/** Covers the workspace while the project in it is locked; nothing of it is in memory. */
export function LockedProjectPanel({ onUnlock, onNew, onOpen }: { onUnlock: () => void; onNew: () => void; onOpen: () => void }): React.JSX.Element {
  return (
    <div className="project-locked" role="region" aria-label="Locked project">
      <div className="project-locked-card">
        <h2>🔒 Project locked</h2>
        <p>This project has its own password. Its contents stay encrypted until you unlock it.</p>
        <div className="row">
          <button className="primary" title="Enter this project's password (or use its recovery key) to open it" onClick={onUnlock} autoFocus>
            Unlock…
          </button>
          <button title="Start an empty project instead. The locked project stays saved and encrypted" onClick={onNew}>
            New project
          </button>
          <button title="Open a different project file instead" onClick={onOpen}>
            Open…
          </button>
        </div>
      </div>
    </div>
  )
}

/** Copies the project's outside files into a protected folder and points the project at the copies. */
export function CollectSourcesDialog({
  project,
  lib,
  onCollected,
  onClose
}: {
  project: Project
  lib: LibrarySnapshot | null
  onCollected: (r: CollectResult) => void
  onClose: () => void
}): React.JSX.Element {
  // Taken once: after collecting, the project no longer has these outside files.
  const [unique] = useState(() => [...new Map(externalSources(project).map((m) => [m.path.toLowerCase(), m])).values()])
  const bytes = unique.reduce((n, m) => n + (m.size ?? 0), 0)
  const open = new Set((lib?.protection.areas ?? []).filter((a) => a.unlocked).map((a) => a.id))
  const folders = [...new Map((lib?.folders ?? []).filter((f) => f.domain && open.has(f.domain)).map((f) => [f.id, f])).values()]
  const [folderId, setFolderId] = useState(folders[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CollectResult | null>(null)
  useEffect(() => window.api.library.onCollectProgress(setProgress), [])
  const gb = (n: number): string => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(0.1, n / 1e6).toFixed(1)} MB`)
  const tooLittle = lib?.free != null && bytes > lib.free

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="collect-title">
        <h2 id="collect-title">Collect external sources</h2>
        {result ? (
          <>
            <p>
              {(result.copied + result.reused).toLocaleString()} of {unique.length.toLocaleString()} file{unique.length === 1 ? '' : 's'} now come from the protected folder
              {result.reused ? ` (${result.reused.toLocaleString()} ${result.reused === 1 ? 'was' : 'were'} already there and ${result.reused === 1 ? 'is' : 'are'} used as ${result.reused === 1 ? 'it is' : 'they are'})` : ''}. The project points at them; Undo puts the old paths back.
            </p>
            {result.failed.length > 0 && (
              <p className="warn">
                {result.failed.length.toLocaleString()} file{result.failed.length === 1 ? '' : 's'} couldn't be copied{result.stopped ? ' (the folder was locked or the copy was stopped)' : ''}
                ; the project still uses {result.failed.length === 1 ? 'it' : 'them'} where {result.failed.length === 1 ? 'it is' : 'they are'}.
              </p>
            )}
            <p className="muted small">The original files are unchanged and stay where they are, unencrypted. Remove them yourself if you no longer want them.</p>
            <div className="modal-actions row">
              <button className="primary" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              {unique.length
                ? `${unique.length.toLocaleString()} file${unique.length === 1 ? '' : 's'} (${gb(bytes)}) used by this project ${unique.length === 1 ? 'is' : 'are'} outside protected Library folders.`
                : 'Every file this project uses is already in a protected Library folder.'}{' '}
              Collecting puts verified, encrypted copies in a protected folder and points the project at them. Files already in that folder with the same content are used instead of
              a second copy.
            </p>
            <p className="muted small">The originals are only read: they aren't changed, moved or removed, and they stay unencrypted where they are.</p>
            {unique.length > 0 &&
              (folders.length ? (
                <label className="field">
                  <span>Protected folder</span>
                  <select
                    value={folderId}
                    title={busy ? 'Copying…' : 'Unlocked protected folder that receives the encrypted copies'}
                    onChange={(e) => setFolderId(e.target.value)}
                    disabled={busy}
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="warn">{lib?.exists ? 'Unlock or create a protected folder in the Library first.' : 'Create the Library and a protected folder first.'}</p>
              ))}
            {tooLittle && <p className="warn">The Library's drive has {gb(lib!.free!)} free; these files need about {gb(bytes)}.</p>}
            {busy && progress && progress.total > 0 && (
              <progress value={progress.done} max={progress.total} aria-label="Copying">
                {Math.round((progress.done / progress.total) * 100)}%
              </progress>
            )}
            {error && <p className="warn">{error}</p>}
            <div className="modal-actions row">
              <button
                className="primary"
                disabled={busy || !unique.length || !folderId || tooLittle}
                title={
                  busy
                    ? 'Copying…'
                    : !unique.length
                      ? 'Nothing to collect: every file is already in a protected folder'
                      : !folderId
                        ? 'Unlock or create a protected folder first'
                        : tooLittle
                          ? "Not enough free space on the Library's drive"
                          : 'Copies, encrypts and verifies each file, then points the project at the copies. Originals stay unencrypted'
                }
                onClick={async () => {
                  setBusy(true)
                  setError(null)
                  try {
                    const r = await window.api.library.collect(unique, folderId)
                    onCollected(r)
                    setResult(r)
                  } catch (err) {
                    setError(errText(err))
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                {busy ? 'Copying…' : 'Collect'}
              </button>
              <button onClick={onClose} disabled={busy}>
                {busy ? 'Copying…' : 'Cancel'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
