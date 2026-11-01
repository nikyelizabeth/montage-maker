import { useEffect, useState } from 'react'
import type { BackupCheck, CopyProgress } from '../../../shared/library'
import { refreshLibrary } from '../store/library'
import { errText } from './ProtectionDialogs'
import { formatBytes } from './StorageDialog'

export type CopyKind = 'backup' | 'restore' | 'move'

const MODE_TEXT: Record<BackupCheck['mode'], string> = {
  plain: 'unencrypted',
  mixed: 'some folders encrypted',
  encrypted: 'everything encrypted'
}

function Progress({ p }: { p: CopyProgress | null }): React.JSX.Element {
  return (
    <p className="muted small" role="status">
      {p ? `${p.files.toLocaleString()} of ${p.of.toLocaleString()} files · ${formatBytes(p.done)} of ${formatBytes(p.total)} copied and checked` : 'Starting…'}
    </p>
  )
}

const WHAT_IS_COPIED =
  'Files kept inside the Library, its folders and collections, and the records each protected folder needs to be opened with its own password. Encrypted folders stay encrypted (nothing is decrypted, so no password is needed); unencrypted ones stay unencrypted. Files the Library only refers to (kept elsewhere) are not included. Previews are made again later.'

/** Back up, restore or move the whole Library folder; the current folder is never changed. */
export function LibraryCopyDialog({ kind, onClose, onNotice }: { kind: CopyKind; onClose: () => void; onNotice: (m: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<CopyProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [check, setCheck] = useState<BackupCheck | null>(null)
  const [restored, setRestored] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => (busy ? window.api.library.onCopyProgress(setProgress) : undefined), [busy])

  const run = async (fn: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setProgress(null)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(/abort/i.test(errText(err)) ? 'Stopped. The unfinished copy was removed; the Library is unchanged.' : errText(err))
    } finally {
      setBusy(false)
    }
  }

  const backup = (): Promise<void> =>
    run(async () => {
      const r = await window.api.library.backup()
      if (r) setDone(`Backed up ${r.files.toLocaleString()} files (${formatBytes(r.bytes)}) to ${r.dir}. Every file was checked against the original.`)
    })
  const pick = (): Promise<void> =>
    run(async () => {
      setCheck(await window.api.library.checkBackup())
    })
  const restore = (): Promise<void> =>
    run(async () => {
      if (!check) return
      const r = await window.api.library.restore(check.dir)
      if (r) setRestored(r.dir)
    })
  const move = (): Promise<void> =>
    run(async () => {
      const r = await window.api.library.move()
      if (!r) return
      await refreshLibrary()
      onNotice(`The Library now opens from ${r.dir}. The old folder was kept as it was.`)
      setDone(
        `Copied and checked ${r.files.toLocaleString()} files (${formatBytes(r.bytes)}); the app now uses ${r.dir}. The old folder (${r.from}) was kept exactly as it was. Delete it yourself once you’ve checked the new one.`
      )
    })

  const title = kind === 'backup' ? 'Back up the Library' : kind === 'restore' ? 'Restore a Library backup' : 'Move the Library'
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="lib-copy-title">
        <h2 id="lib-copy-title">{title}</h2>
        {kind === 'backup' && !done && (
          <>
            <p className="small">Makes a checked copy of the whole Library in a new folder you choose.</p>
            <p className="muted small">{WHAT_IS_COPIED}</p>
          </>
        )}
        {kind === 'move' && !done && (
          <>
            <p className="small">
              Copies the Library to a new folder, checks every file, and only then opens it from there. The current folder is kept exactly as it is.
            </p>
            <p className="muted small">{WHAT_IS_COPIED}</p>
          </>
        )}
        {kind === 'restore' && !check && !restored && (
          <p className="small">
            Choose a backup folder. It is checked completely first; restoring makes a new Library folder and never replaces the Library you have now.
          </p>
        )}
        {kind === 'restore' && check && !restored && (
          <>
            <p className="small">
              Backup from {new Date(check.createdAt).toLocaleString()}: {check.files.toLocaleString()} files, {formatBytes(check.bytes)}, {MODE_TEXT[check.mode]}
              {check.areas ? `, ${check.areas.toLocaleString()} protected area${check.areas === 1 ? '' : 's'}` : ''}.
            </p>
            {check.problems.length ? (
              <div className="warn-text small" role="alert">
                <p>This backup can’t be restored:</p>
                <ul>
                  {check.problems.slice(0, 8).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  {check.problems.length > 8 && <li>…and {(check.problems.length - 8).toLocaleString()} more</li>}
                </ul>
              </div>
            ) : (
              <p className="muted small">
                Every file matches the backup’s record. Protected folders open with the passwords (or recovery keys) they had when the backup was made.
              </p>
            )}
          </>
        )}
        {restored && (
          <p className="small">
            Restored and checked in {restored}. The Library you had is unchanged. Open the restored one now, or keep using the current one (you can open the restored
            folder later with “change…”).
          </p>
        )}
        {done && <p className="small">{done}</p>}
        {busy && <Progress p={progress} />}
        {error && <p className="error small">{error}</p>}
        <div className="modal-actions row">
          {busy ? (
            <button title="Stop copying. The unfinished copy is removed; the current Library is not changed." onClick={() => void window.api.library.cancelCopy()}>
              Stop
            </button>
          ) : done ? (
            <button className="primary" onClick={onClose} autoFocus>
              Close
            </button>
          ) : restored ? (
            <>
              <button title="Keep using the Library you have now. The restored folder stays where it is and can be opened later." onClick={onClose}>
                Keep the current Library
              </button>
              <button
                className="primary"
                title="Switch the app to the restored Library. The current Library folder is left as it is; protected folders start locked."
                onClick={async () => {
                  try {
                    await window.api.library.switchTo(restored)
                    await refreshLibrary()
                    onNotice('Opened the restored Library. Protected folders start locked.')
                    onClose()
                  } catch (err) {
                    setError(errText(err))
                  }
                }}
              >
                Open the restored Library
              </button>
            </>
          ) : (
            <>
              <button onClick={onClose}>Cancel</button>
              {kind === 'backup' && (
                <button
                  className="primary"
                  title="Pick a folder; the whole Library is copied into a new folder there and every file is checked against the original. The Library is not changed."
                  onClick={() => void backup()}
                >
                  Choose a folder and back up…
                </button>
              )}
              {kind === 'move' && (
                <button
                  className="primary"
                  title="Pick where the Library should live. It is copied and checked there, then opened from there; the old folder is kept until you delete it yourself."
                  onClick={() => void move()}
                >
                  Choose the new location…
                </button>
              )}
              {kind === 'restore' && (
                <button
                  className={check ? '' : 'primary'}
                  title="Pick a backup folder. It is checked completely before anything is restored; nothing changes yet."
                  onClick={() => void pick()}
                >
                  {check ? 'Choose another backup…' : 'Choose a backup…'}
                </button>
              )}
              {kind === 'restore' && check && !check.problems.length && (
                <button
                  className="primary"
                  title="Pick a location; the backup is copied into a new Library folder there and checked. The Library you have now is not replaced."
                  onClick={() => void restore()}
                >
                  Restore into a new folder…
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
