import { useCallback, useEffect, useState } from 'react'
import { Button, Dialog } from '../ui'
import type { SnapshotInfo, SnapshotKind } from '../../../shared/snapshotTypes'

interface Props {
  file: string
  onClose: () => void
  /** Called after a snapshot replaced the project file; the app must reopen the file. */
  onRestored: (filePath: string) => void
}

const KIND_TEXT: Record<SnapshotKind, string> = {
  save: 'Saved',
  hourly: 'Hourly',
  'before-operation': 'Before a big change',
  manual: 'Named version',
  'before-restore': 'Before a restore'
}

function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Version history of the saved project: named versions and automatic history. Restore replaces the project file after saving the current one as a new version, so it can be undone by restoring that version. */
export function SnapshotsDialog({ file, onClose, onRestored }: Props): React.JSX.Element {
  const [items, setItems] = useState<SnapshotInfo[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [label, setLabel] = useState('')

  const load = useCallback(async (): Promise<void> => {
    const r = await window.api.snapshots.list(file).catch((err: Error) => ({ error: err.message }))
    if ('error' in r) setError(r.error)
    else setItems([...r].sort((a, b) => b.time - a.time))
  }, [file])

  useEffect(() => {
    void load()
  }, [load])

  const create = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    const r = await window.api.snapshots.create(file, label.trim()).catch((err: Error) => ({ error: err.message }))
    setBusy(false)
    if ('error' in r) setError(r.error)
    else {
      setLabel('')
      await load()
    }
  }

  const restore = async (id: string): Promise<void> => {
    setBusy(true)
    setError(null)
    const r = await window.api.snapshots.restore(file, id).catch((err: Error) => ({ error: err.message }))
    setBusy(false)
    setConfirm(null)
    if ('error' in r) setError(r.error)
    else onRestored(file)
  }

  return (
    <Dialog
      title="Version history"
      dismissible={!busy}
      onClose={onClose}
      actions={
        <Button kind="primary" onClick={onClose} disabled={busy} autoFocus>
          Close
        </Button>
      }
    >
      <div className="snapshots-dialog">
        <div className="preset-row">
          <input
            type="text"
            aria-label="Name for this version"
            placeholder="Name this version"
            maxLength={80}
            value={label}
            disabled={busy}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void create()
            }}
          />
          <button type="button" disabled={busy} onClick={() => void create()}>
            Save version
          </button>
        </div>
        {items === null && !error && <p className="muted">Looking for versions…</p>}
        {items !== null && items.length === 0 && <p className="muted">No versions yet. They appear when the project is saved.</p>}
        {items !== null && items.length > 0 && (
          <ul className="preset-list">
            {items.map((s) => (
              <li key={s.id} className="preset-row">
                <span className="preset-name">
                  {new Date(s.time).toLocaleString()} · {s.label || KIND_TEXT[s.kind]} · {sizeText(s.bytes)}
                  {s.sealed ? ' · encrypted' : ''}
                </span>
                {confirm === s.id ? (
                  <>
                    <button type="button" className="primary" disabled={busy} onClick={() => void restore(s.id)} title="The current project is saved as a new version first">
                      Restore
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirm(null)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setConfirm(s.id)}>
                    Restore…
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {confirm && <p className="hint">Restoring saves the current project as a new version first, then replaces it with the chosen one.</p>}
        {error && <div className="lock-error">{error}</div>}
      </div>
    </Dialog>
  )
}
