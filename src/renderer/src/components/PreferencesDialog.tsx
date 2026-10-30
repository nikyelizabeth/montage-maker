import type { UiPrefs } from '../../../shared/types'

interface Props {
  ui: UiPrefs
  onChange: (ui: UiPrefs) => void
  onRestoreWorkspace: () => void
  onClose: () => void
}

export function PreferencesDialog({ ui, onChange, onRestoreWorkspace, onClose }: Props): React.JSX.Element {
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="prefs-title">
        <h2 id="prefs-title">Preferences</h2>
        <label className="field">
          <span>Open the Montage workspace in</span>
          <select value={ui.startMode} onChange={(e) => onChange({ ...ui, startMode: e.target.value as UiPrefs['startMode'] })}>
            <option value="last">The mode I used last</option>
            <option value="quick">Quick Mode</option>
            <option value="advanced">Advanced Mode</option>
          </select>
        </label>
        <div className="field">
          <span>Workspace layout</span>
          <button onClick={onRestoreWorkspace}>Restore default layout</button>
        </div>
        <p className="hint">
          Restores which sections are open and the sizes of the Advanced Mode regions, for both modes. Projects are not affected.
        </p>
        <div className="field">
          <span>Recent projects</span>
          <button disabled={!ui.recent.length} onClick={() => onChange({ ...ui, recent: [] })}>
            Clear list ({ui.recent.length})
          </button>
        </div>
        <div className="modal-actions">
          <button onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
