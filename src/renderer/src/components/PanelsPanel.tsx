import { formatTime, panelGrid, type Timeline } from '../../../shared/timeline'
import type {
  Flip,
  Layout,
  PanelConfig,
  PanelSource,
  PanelTiming,
  RenderSettings,
  UnevenMode,
  VideoEnd
} from '../../../shared/types'

interface Props {
  settings: RenderSettings
  panels: PanelConfig[]
  timeline: Timeline
  selected: number
  onSelect: (panel: number) => void
  onSettings: (patch: Partial<RenderSettings>) => void
  onPanel: (panel: number, patch: Partial<PanelConfig>) => void
  onReroll: () => void
}

const LAYOUTS: Layout[] = [1, 2, 3, 4, 8]

export function panelsSummary(s: RenderSettings): string {
  const [W, H] = s.resolution.split('x').map(Number)
  const { cols, rows } = panelGrid(s.layout, W, H)
  const grid = s.layout === 1 ? 'Single panel' : `${cols}×${rows} grid`
  return s.layout === 1 ? grid : `${grid} · ${TIMINGS.find((t) => t.id === s.panelTiming)?.label ?? ''}`
}

const TIMINGS: { id: PanelTiming; label: string; hint: string }[] = [
  { id: 'independent', label: 'Independent', hint: 'Each panel switches when its own item ends.' },
  { id: 'synced', label: 'Synced', hint: 'All panels switch together; each step lasts as long as its longest item.' },
  { id: 'cascade', label: 'Cascade', hint: 'Synced, but staggered: panel 1 switches first, then panel 2, and so on.' },
  { id: 'random', label: 'Random', hint: 'Synced, but every panel gets a random stagger.' }
]

const UNEVEN: { id: UnevenMode; label: string }[] = [
  { id: 'loop', label: 'Loop its media' },
  { id: 'hold', label: 'Freeze on last item' },
  { id: 'black', label: 'Go black' },
  { id: 'stretch', label: 'Stretch its items to fit' }
]

const SOURCES: { id: PanelSource; label: string }[] = [
  { id: 'auto', label: 'Auto (assigned + shared media)' },
  { id: 'assigned', label: 'Only media assigned to this panel' },
  { id: 'mirror', label: 'Mirror another panel' }
]

const FLIP_LABELS: Record<Flip, string> = { none: 'No flip', h: 'Flip horizontal', v: 'Flip vertical', hv: 'Flip both' }

function OptNum({
  value,
  placeholder,
  onChange
}: {
  value: number | null
  placeholder: number
  onChange: (n: number | null) => void
}): React.JSX.Element {
  return (
    <input
      type="number"
      min={0.1}
      step={0.5}
      value={value ?? ''}
      placeholder={String(placeholder)}
      onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0.1, Number(e.target.value)))}
    />
  )
}

function NaturalSelect({
  value,
  globalNatural,
  onChange
}: {
  value: boolean | null
  globalNatural: boolean
  onChange: (v: boolean | null) => void
}): React.JSX.Element {
  return (
    <select
      value={value === null ? 'global' : value ? 'natural' : 'fixed'}
      onChange={(e) => onChange(e.target.value === 'global' ? null : e.target.value === 'natural')}
    >
      <option value="global">Global ({globalNatural ? 'natural' : 'fixed'})</option>
      <option value="natural">Natural length</option>
      <option value="fixed">Fixed</option>
    </select>
  )
}

export function PanelsPanel({
  settings: s,
  panels,
  timeline,
  selected,
  onSelect,
  onSettings,
  onPanel,
  onReroll
}: Props): React.JSX.Element {
  const [W, H] = s.resolution.split('x').map(Number)
  const { cols, rows } = panelGrid(s.layout, W, H)
  const p = panels[selected]
  const lane = timeline.lanes[selected]
  const mirrorTargets = timeline.lanes.filter((l) => l.panel !== selected && panels[l.panel]?.source !== 'mirror')
  const gifNatural = p.gifUseNatural ?? s.gifUseNatural
  const videoNatural = p.videoUseNatural ?? s.videoUseNatural

  return (
    <div className="panels">
      <div className="segmented" role="group" aria-label="Number of panels">
        {LAYOUTS.map((l) => (
          <button key={l} className={s.layout === l ? 'active' : ''} onClick={() => onSettings({ layout: l })}>
            {l}
          </button>
        ))}
      </div>
      <div
        className="panel-grid"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, aspectRatio: `${W} / ${H}`, maxHeight: rows > 2 ? 260 : undefined }}
      >
        {timeline.lanes.map((l) => (
          <button
            key={l.panel}
            className={`panel-cell ${l.panel === selected ? 'active' : ''}`}
            onClick={() => onSelect(l.panel)}
          >
            <strong>P{l.panel + 1}</strong>
            <span>
              {l.mirrorOf !== null
                ? `mirror P${l.mirrorOf + 1}${l.flip !== 'none' ? ` (${l.flip})` : ''}`
                : `${l.itemCount} items`}
            </span>
            <span>{formatTime(l.passLength)}</span>
          </button>
        ))}
      </div>

      {s.layout > 1 && (
        <>
          <label className="field">
            <span>Switching</span>
            <select value={s.panelTiming} onChange={(e) => onSettings({ panelTiming: e.target.value as PanelTiming })}>
              {TIMINGS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            {s.panelTiming === 'random' && (
              <button className="icon" title="New random stagger and shuffles" onClick={onReroll}>
                Re-roll
              </button>
            )}
          </label>
          <p className="hint">{TIMINGS.find((t) => t.id === s.panelTiming)?.hint}</p>
          <label className="field">
            <span>Runs out early</span>
            <select
              value={s.unevenMode}
              disabled={s.lengthMode !== 'media'}
              onChange={(e) => onSettings({ unevenMode: e.target.value as UnevenMode })}
            >
              {UNEVEN.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Video ends</span>
            <select
              value={s.videoEnd}
              disabled={s.lengthMode !== 'media'}
              onChange={(e) => onSettings({ videoEnd: e.target.value as VideoEnd })}
            >
              <option value="longest">With the longest panel</option>
              <option value="shortest">With the shortest panel</option>
            </select>
          </label>
          {s.lengthMode !== 'media' && (
            <p className="hint">Music length decides the end; panels {s.lengthMode === 'audio' ? 'stretch' : 'loop'} to fit.</p>
          )}
        </>
      )}

      <div className="panel-editor">
        <h3>Panel {selected + 1}</h3>
        {s.layout > 1 && (
          <select
            value={p.source}
            onChange={(e) => {
              const source = e.target.value as PanelSource
              const valid = mirrorTargets.some((l) => l.panel === p.mirrorOf)
              onPanel(selected, source === 'mirror' && !valid ? { source, mirrorOf: mirrorTargets[0].panel } : { source })
            }}
          >
            {SOURCES.map((src) => (
              <option key={src.id} value={src.id} disabled={src.id === 'mirror' && mirrorTargets.length === 0}>
                {src.label}
              </option>
            ))}
          </select>
        )}

        {p.source === 'mirror' && s.layout > 1 ? (
          <>
            <label className="field">
              <span>Copy of</span>
              <select value={p.mirrorOf} onChange={(e) => onPanel(selected, { mirrorOf: Number(e.target.value) })}>
                {mirrorTargets.map((l) => (
                  <option key={l.panel} value={l.panel}>
                    Panel {l.panel + 1}
                  </option>
                ))}
              </select>
            </label>
            {lane.mirrorOf === null && <p className="hint">Pick a panel that isn't itself a mirror.</p>}
          </>
        ) : (
          <>
            <label className="field">
              <span>Photos</span>
              <OptNum value={p.photoDuration} placeholder={s.photoDuration} onChange={(photoDuration) => onPanel(selected, { photoDuration })} />
              <span className="muted">sec</span>
            </label>
            <label className="field">
              <span>GIFs</span>
              <NaturalSelect value={p.gifUseNatural} globalNatural={s.gifUseNatural} onChange={(gifUseNatural) => onPanel(selected, { gifUseNatural })} />
              {!gifNatural && (
                <OptNum value={p.gifDuration} placeholder={s.gifDuration} onChange={(gifDuration) => onPanel(selected, { gifDuration })} />
              )}
            </label>
            <label className="field">
              <span>Videos</span>
              <NaturalSelect value={p.videoUseNatural} globalNatural={s.videoUseNatural} onChange={(videoUseNatural) => onPanel(selected, { videoUseNatural })} />
              {!videoNatural && (
                <OptNum value={p.videoDuration} placeholder={s.videoDuration} onChange={(videoDuration) => onPanel(selected, { videoDuration })} />
              )}
            </label>
            <label className="check">
              <input type="checkbox" checked={p.shuffle} onChange={(e) => onPanel(selected, { shuffle: e.target.checked })} />
              Randomize this panel's order
              {p.shuffle && (
                <button className="link" onClick={onReroll}>
                  re-roll
                </button>
              )}
            </label>
          </>
        )}

        <label className="field">
          <span>Flip</span>
          <select value={p.flip} onChange={(e) => onPanel(selected, { flip: e.target.value as Flip })}>
            {(Object.keys(FLIP_LABELS) as Flip[]).map((f) => (
              <option key={f} value={f}>
                {FLIP_LABELS[f]}
              </option>
            ))}
          </select>
        </label>
        {s.layout > 1 && (
          <label className="field">
            <span>Run ahead</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={p.offset}
              onChange={(e) => onPanel(selected, { offset: Math.max(0, Number(e.target.value) || 0) })}
            />
            <span className="muted">sec</span>
          </label>
        )}
        <p className="hint">Blank lengths use the global Item length settings. Per-item lengths on cards still win.</p>
      </div>
    </div>
  )
}
