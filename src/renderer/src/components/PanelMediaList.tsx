import { normalizePanels } from '../../../shared/project'
import { panelAddRefusal, panelItems } from '../../../shared/montage/panelAdd'
import { displayTitle } from '../../../shared/titles'
import type { Project } from '../../../shared/types'
import { movePanelMedia, rebuildPanelNow, removePanelItems } from '../store/panelMedia'

const LIST_MAX = 200

/** A panel's own files in Panel settings: add, take out, reorder, and rebuild the panel from them (task T22). */
export function PanelMediaList({ project: p, panel, onAdd }: { project: Project; panel: number; onAdd: () => void }): React.JSX.Element | null {
  if (panelAddRefusal(p, panel)) return null
  const n = panel + 1
  const cfg = normalizePanels(p.panels, n)[panel]
  const items = panelItems(p.media, panel)
  const ordered = !cfg.shuffle
  const orderTip = ordered ? '' : 'Order doesn’t matter here: this panel plays its files in a random order'
  return (
    <div className="panel-media" data-panel-media>
      <div className="row">
        <strong>Own files</strong>
        <span className="muted small">
          {items.length.toLocaleString()} item{items.length === 1 ? '' : 's'}
          {cfg.source === 'auto' ? ' · plus a share of the shared media (Auto)' : ''}
        </span>
      </div>
      {items.length > 0 && (
        <ul className="panel-card-list" aria-label={`Panel ${n}'s own files`}>
          {items.slice(0, LIST_MAX).map((m, i) => (
            <li key={m.id}>
              <span title={m.name}>
                {displayTitle(m)} <span className="muted small">{m.kind}</span>
              </span>
              <button
                className="icon"
                aria-label={`Move ${displayTitle(m)} up`}
                disabled={!ordered || i === 0}
                title={orderTip || (i === 0 ? 'Already first' : 'Play it earlier in this panel (it moves in Media too)')}
                onClick={() => movePanelMedia(panel, m.id, -1)}
              >
                ↑
              </button>
              <button
                className="icon"
                aria-label={`Move ${displayTitle(m)} down`}
                disabled={!ordered || i === items.length - 1}
                title={orderTip || (i === items.length - 1 ? 'Already last' : 'Play it later in this panel (it moves in Media too)')}
                onClick={() => movePanelMedia(panel, m.id, 1)}
              >
                ↓
              </button>
              <button
                className="icon"
                aria-label={`Take ${displayTitle(m)} out of panel ${n}`}
                title={`Take it out of panel ${n}'s files. It stays in the project${m.panels.length > 1 ? ' and in its other panels' : ''}.`}
                onClick={() => removePanelItems(panel, [m.id])}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length > LIST_MAX && <div className="small muted">{(items.length - LIST_MAX).toLocaleString()} more (see the Panel {n} tab in Media).</div>}
      <div className="row">
        <button title={`Give panel ${n} more files: project media, files from disk or (by right-click) Library items`} onClick={onAdd}>
          Add files to panel {n}…
        </button>
        <button
          title={`Make panel ${n}'s clips again from its files now. Its length stays and other panels keep their clips; hand edits to its clips are replaced. One undo step.`}
          onClick={() => rebuildPanelNow(panel)}
        >
          Rebuild this panel now
        </button>
      </div>
      <p className="hint">Changes here don’t move clips already placed; they apply to clips made from now on. Rebuild this panel now to apply them at once.</p>
    </div>
  )
}
