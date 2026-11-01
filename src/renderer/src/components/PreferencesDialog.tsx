import type { UiPrefs } from '../../../shared/types'
import { DEFAULT_TOOLTIPS, TOOLTIP_DELAYS } from '../../../shared/help'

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
          <select value={ui.startMode} title="Whether the Montage workspace starts in Quick or Advanced Mode when the app opens. Projects aren’t affected." onChange={(e) => onChange({ ...ui, startMode: e.target.value as UiPrefs['startMode'] })}>
            <option value="last">The mode I used last</option>
            <option value="quick">Quick Mode</option>
            <option value="advanced">Advanced Mode</option>
          </select>
        </label>
        <label className="field">
          <span>Tooltips</span>
          <select
            value={ui.tips && !ui.tips.show ? 'off' : String(ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs)}
            title="Short explanations shown when you point at a control or reach it with the keyboard"
            onChange={(e) =>
              onChange({
                ...ui,
                tips: e.target.value === 'off' ? { show: false, delayMs: ui.tips?.delayMs ?? DEFAULT_TOOLTIPS.delayMs } : { show: true, delayMs: Number(e.target.value) }
              })
            }
          >
            {TOOLTIP_DELAYS.map((t) => (
              <option key={t.ms} value={t.ms}>
                Show after a {t.label.toLowerCase()} wait
              </option>
            ))}
            <option value="off">Off</option>
          </select>
        </label>
        <p className="hint">The ⓘ buttons and the Tutorial button work even with tooltips off.</p>
        <label className="field">
          <span>Hover previews</span>
          <select
            value={ui.hoverPreview ?? 'on'}
            title="Whether a video or GIF card plays a short muted preview when you rest the pointer on it. The ▶ button on the card works either way; reduced motion also turns hover playback off."
            onChange={(e) => onChange({ ...ui, hoverPreview: e.target.value as 'on' | 'off' })}>
            <option value="on">Play when pointing at a card</option>
            <option value="off">Only from the ▶ button</option>
          </select>
        </label>
        <div className="field">
          <span>Workspace layout</span>
          <button title="Puts the open sections and region sizes back to their defaults in both modes" onClick={onRestoreWorkspace}>Restore default layout</button>
        </div>
        <p className="hint">
          Restores which sections are open and the sizes of the Advanced Mode regions, for both modes. Projects are not affected.
        </p>
        <div className="field">
          <span>Recent projects</span>
          <button
            disabled={!ui.recent.length}
            title={ui.recent.length ? 'Empties the list of recently opened projects. The project files themselves aren’t touched.' : 'The recent projects list is already empty'}
            onClick={() => onChange({ ...ui, recent: [] })}>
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
