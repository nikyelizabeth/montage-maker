import { useMemo, useState } from 'react'
import type { PanelAddMode } from '../../../shared/montage/panelAdd'
import { displayTitle } from '../../../shared/titles'
import type { AssetView } from '../../../shared/library'
import type { MediaItem, PanelConfig } from '../../../shared/types'

const LIST_MAX = 200

export interface PanelAddChoice {
  mode: PanelAddMode
  rebuild: boolean
  /** Project items. */
  ids: string[]
  /** Library items (unlocked pictures and videos). */
  assets: AssetView[]
  /** Files from disk, read into the project like other adds. */
  paths: string[]
}

interface Props {
  panel: number
  cfg: PanelConfig
  media: MediaItem[]
  /** Project items to start with ticked (right-click in Media). */
  ids?: string[]
  /** Library items being added (right-click in the Library). */
  assets?: AssetView[]
  /** Why a project item can't be used now (missing, locked), or null. */
  mediaProblem: (m: MediaItem) => string | null
  onApply: (c: PanelAddChoice) => void
  onClose: () => void
}

/** "Add files to panel N…": what to add, whether the panel plays only its own files, and when they show (task T22). */
export function PanelAddDialog({ panel, cfg, media, ids = [], assets = [], mediaProblem, onApply, onClose }: Props): React.JSX.Element {
  const n = panel + 1
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(ids.filter((id) => !media.find((m) => m.id === id)?.panels.includes(panel))))
  const [paths, setPaths] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<PanelAddMode>('assigned')
  const [rebuild, setRebuild] = useState(false)
  const usable = assets.filter((a) => a.kind !== 'audio' && !!a.src)
  const refused = assets.length - usable.length
  const askMode = cfg.source === 'auto'

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return media.filter((m) => !q || displayTitle(m).toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
  }, [media, query])

  const total = chosen.size + usable.length + paths.length
  const toggle = (id: string, on: boolean): void => {
    const next = new Set(chosen)
    if (on) next.add(id)
    else next.delete(id)
    setChosen(next)
  }

  return (
    <div className="modal-backdrop" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal panel-add" role="dialog" aria-modal="true" aria-label={`Add files to panel ${n}`} onClick={(e) => e.stopPropagation()}>
        <h2>Add files to panel {n}</h2>
        <p className="muted">Panel {n} draws its clips from these files. Pick project media below, add files from disk, or right-click items in Media or the Library.</p>

        {assets.length > 0 && (
          <p>
            {usable.length.toLocaleString()} Library item{usable.length === 1 ? '' : 's'}
            {refused > 0 && (
              <span className="warn-text small">
                {' '}
                · {refused.toLocaleString()} can’t be added (locked, or a sound file)
              </span>
            )}
          </p>
        )}

        <div className="row">
          <button
            title="Choose photos, GIFs and videos on this computer. They join the project's media (like Add files) and go to this panel."
            onClick={async () => {
              const picked = await window.api.pickFiles('media')
              if (picked.length) setPaths([...new Set([...paths, ...picked])])
            }}
          >
            Add files from disk…
          </button>
          {paths.length > 0 && (
            <span className="muted small">
              {paths.length.toLocaleString()} file{paths.length === 1 ? '' : 's'} from disk{' '}
              <button className="link" title="Don't add the files chosen from disk" onClick={() => setPaths([])}>
                clear
              </button>
            </span>
          )}
        </div>

        <div className="panel-add-media">
          <input type="search" placeholder="Find in project media" aria-label="Find in project media" value={query} onChange={(e) => setQuery(e.target.value)} />
          {!media.length && <div className="small muted">The project has no media yet.</div>}
          <ul className="panel-card-list" aria-label="Project media">
            {list.slice(0, LIST_MAX).map((m) => {
              const own = m.panels.includes(panel)
              const problem = mediaProblem(m)
              return (
                <li key={m.id}>
                  <label className="check" title={own ? `Already one of panel ${n}'s files` : problem ? `Can be added, but it is ${problem.toLowerCase()} and shows as a note until it is unlocked or relinked` : `Give this item to panel ${n}`}>
                    <input type="checkbox" disabled={own} checked={own || chosen.has(m.id)} onChange={(e) => toggle(m.id, e.target.checked)} />
                    {displayTitle(m)}{' '}
                    <span className="muted small">
                      {m.kind}
                      {own ? ' · already in this panel' : problem ? ` · ${problem.toLowerCase()}` : ''}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
          {list.length > LIST_MAX && <div className="small muted">{(list.length - LIST_MAX).toLocaleString()} more; type to narrow the list.</div>}
        </div>

        {askMode && (
          <div className="assign-modes" role="radiogroup" aria-label={`What panel ${n} plays`}>
            <label className={`mode ${mode === 'assigned' ? 'on' : ''}`}>
              <input type="radio" checked={mode === 'assigned'} onChange={() => setMode('assigned')} />
              <div>
                <strong>Only its own files</strong>
                <div className="muted small">Panel {n} switches to “Only media assigned to this panel” and plays just these and any files it already has.</div>
              </div>
            </label>
            <label className={`mode ${mode === 'prefer' ? 'on' : ''}`}>
              <input type="radio" checked={mode === 'prefer'} onChange={() => setMode('prefer')} />
              <div>
                <strong>Prefer them (stay on Auto)</strong>
                <div className="muted small">
                  These files always play in panel {n}, and it keeps its share of the shared media. There is no weighting beyond that: an Auto panel plays its own files plus a share of the rest.
                </div>
              </div>
            </label>
          </div>
        )}

        <div className="assign-modes" role="radiogroup" aria-label="When they show">
          <label className={`mode ${!rebuild ? 'on' : ''}`}>
            <input type="radio" checked={!rebuild} onChange={() => setRebuild(false)} />
            <div>
              <strong>Keep the montage as it is</strong>
              <div className="muted small">
                Nothing already placed moves. The files join panel {n}’s pool for clips made from now on: when a scene is lengthened, when the panel or the montage is rebuilt, or when a setting change rebuilds it.
              </div>
            </div>
          </label>
          <label className={`mode ${rebuild ? 'on' : ''}`}>
            <input type="radio" checked={rebuild} onChange={() => setRebuild(true)} />
            <div>
              <strong>Rebuild this panel now</strong>
              <div className="muted small">
                Panel {n}’s clips are made again from its files at once (its length stays; other panels keep their clips). Hand edits to its clips are replaced. One undo step.
              </div>
            </div>
          </label>
        </div>

        <div className="modal-actions">
          <button title="Close without adding anything" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={!total}
            title={!total ? 'Choose something to add first' : `Give ${total.toLocaleString()} item${total === 1 ? '' : 's'} to panel ${n} (Undo takes it back)`}
            onClick={() => onApply({ mode: askMode ? mode : 'prefer', rebuild, ids: [...chosen], assets: usable, paths })}
          >
            Add {total ? total.toLocaleString() : ''} to panel {n}
          </button>
        </div>
      </div>
    </div>
  )
}
