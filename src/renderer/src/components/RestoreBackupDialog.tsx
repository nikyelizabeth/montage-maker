import { useEffect, useState } from 'react'

interface Backup {
  name: string
  time: number
  bytes: number
  sealed: boolean
}

interface Props {
  file: string
  onClose: () => void
  /** Called with the restored copy's path so the app can offer to open it. */
  onRestored: (filePath: string) => void
}

function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Lists the automatic backups of the saved project. Restoring always makes a NEW copy beside it; the project itself is never overwritten. */
export function RestoreBackupDialog({ file, onClose, onRestored }: Props): React.JSX.Element {
  const [items, setItems] = useState<Backup[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void window.api.listBackups(file).then((r) => {
      if (!live) return
      if ('error' in r) setError(r.error)
      else setItems([...r].sort((a, b) => b.time - a.time))
    })
    return () => {
      live = false
    }
  }, [file])

  const restore = async (name: string): Promise<void> => {
    setBusy(true)
    const r = await window.api.restoreBackup(file, name).catch((err: Error) => ({ error: err.message }))
    setBusy(false)
    setConfirm(null)
    if ('error' in r) setError(r.error)
    else onRestored(r.filePath)
  }

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="restore-title">
        <h2 id="restore-title">Restore from backup</h2>
        <p className="hint">Montage Maker keeps recent copies of this project automatically. Restoring saves the backup as a new project file beside the original. The original is not changed.</p>
        {items === null && !error && <p className="muted">Looking for backups…</p>}
        {items !== null && items.length === 0 && <p className="muted">No backups yet. They appear after the project has been saved a few times.</p>}
        {items !== null && items.length > 0 && (
          <ul className="preset-list">
            {items.map((b) => (
              <li key={b.name} className="preset-row">
                <span className="preset-name">
                  {new Date(b.time).toLocaleString()} · {sizeText(b.bytes)}
                  {b.sealed ? ' · encrypted' : ''}
                </span>
                {confirm === b.name ? (
                  <>
                    <button type="button" className="primary" disabled={busy} onClick={() => void restore(b.name)}>
                      Create copy
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirm(null)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setConfirm(b.name)}>
                    Restore as copy…
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {error && <div className="lock-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="primary" onClick={onClose} disabled={busy} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
