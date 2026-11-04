import { useState } from 'react'
import { builtinPresets, MAX_CUSTOM_PRESETS, MAX_PRESET_NAME, type WorkspacePreset } from '../../../shared/workspacePreset'

interface Props {
  kind: 'save' | 'manage'
  presets: WorkspacePreset[]
  assistantAllowed: boolean
  onClose: () => void
  /** Returns an error text, or null when saved. */
  onSave: (name: string) => Promise<string | null>
  onApply: (id: string) => void
  onRename: (id: string, name: string) => Promise<string | null>
  onDelete: (id: string) => Promise<void>
}

/** Save the current workspace layout under a name, or apply / rename / delete saved ones (plan section 8). Built-ins are read-only. */
export function WorkspacePresetDialog(p: Props): React.JSX.Element {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const full = p.presets.length >= MAX_CUSTOM_PRESETS

  if (p.kind === 'save') {
    return (
      <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && p.onClose()}>
        <form
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preset-title"
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy || !name.trim()) return
            setBusy(true)
            const err = await p.onSave(name)
            setBusy(false)
            if (err) setError(err)
            else p.onClose()
          }}
        >
          <h2 id="preset-title">Save workspace layout</h2>
          <p className="hint">Saves how the panels are arranged and where pop-out windows are. It does not include any project.</p>
          <label>
            Name
            <input value={name} maxLength={MAX_PRESET_NAME} autoFocus aria-label="Layout name" onChange={(e) => setName(e.target.value)} />
          </label>
          {full && <div className="lock-error">You can keep up to {MAX_CUSTOM_PRESETS} layouts. Delete one first.</div>}
          {error && <div className="lock-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" onClick={p.onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={busy || !name.trim() || full}>
              Save
            </button>
          </div>
        </form>
      </div>
    )
  }

  const row = (pr: WorkspacePreset, builtin: boolean): React.JSX.Element => (
    <li key={pr.id} className="preset-row">
      {editing?.id === pr.id ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const err = await p.onRename(pr.id, editing.name)
            if (err) setError(err)
            else {
              setError(null)
              setEditing(null)
            }
          }}
        >
          <input value={editing.name} maxLength={MAX_PRESET_NAME} autoFocus aria-label="New name" onChange={(e) => setEditing({ id: pr.id, name: e.target.value })} />
          <button type="submit">Save</button>
          <button type="button" onClick={() => setEditing(null)}>
            Cancel
          </button>
        </form>
      ) : (
        <>
          <span className="preset-name">{pr.name}</span>
          <button type="button" onClick={() => p.onApply(pr.id)}>
            Apply
          </button>
          {!builtin && (
            <>
              <button type="button" onClick={() => setEditing({ id: pr.id, name: pr.name })}>
                Rename
              </button>
              <button type="button" onClick={() => void p.onDelete(pr.id)}>
                Delete
              </button>
            </>
          )}
        </>
      )}
    </li>
  )

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && p.onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="preset-title">
        <h2 id="preset-title">Workspace presets</h2>
        <h3>Built in</h3>
        <ul className="preset-list">{builtinPresets(p.assistantAllowed).map((pr) => row(pr, true))}</ul>
        <h3>Yours</h3>
        {p.presets.length ? <ul className="preset-list">{p.presets.map((pr) => row(pr, false))}</ul> : <p className="muted">None saved yet. Use Window, then Save workspace layout.</p>}
        {error && <div className="lock-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="primary" onClick={p.onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
