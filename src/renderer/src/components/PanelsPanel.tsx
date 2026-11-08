import { fixedLayout, gutterPx, layoutLabel, panelRects, parseResolution } from '../../../shared/montage/layouts'
import { PANEL_NAME_MAX, panelLabel, panelShort } from '../../../shared/montage/panelName'
import { renamePanel } from '../store/panelNames'
import { formatTime, type Timeline } from '../../../shared/timeline'
import type {
  FitMode,
  Flip,
  LayoutPreset,
  PanelConfig,
  PanelSource,
  PanelTiming,
  RenderSettings,
  UnevenMode,
  VideoEnd
} from '../../../shared/types'
import { framingSummary, LayoutPanel, maxPanelsShown } from './LayoutPanel'
import { PanelVisibilityAtPlayhead } from './PanelVisibility'
import { InspectorGroup } from './InspectorGroup'

// In the Inspector the long Layout section folds into three groups; which start open depends on what is selected (UI-7d).
const LAYOUT_OPEN = ['scene', 'none']
const PANELS_OPEN: string[] = []
const EDITOR_OPEN = ['panel']
const LOOK_OPEN: string[] = []
interface Props {
  settings: RenderSettings
  panels: PanelConfig[]
  timeline: Timeline
  selected: number
  /** The selected panel's own files (list, add, rebuild); shown when it plays its own media. */
  mediaList?: React.ReactNode
  presets: LayoutPreset[]
  onSelect: (panel: number) => void
  onSettings: (patch: Partial<RenderSettings>) => void
  onPanel: (panel: number, patch: Partial<PanelConfig>) => void
  onPresets: (presets: LayoutPreset[]) => void
  onReroll: () => void
}

export function panelsSummary(s: RenderSettings, sceneCount = 1): string {
  const [W, H] = parseResolution(s.resolution)
  const framing = framingSummary(s)
  if (s.autoLayout?.enabled) return `Automatic · ${sceneCount} scene${sceneCount === 1 ? '' : 's'} · ${framing}`
  const label = layoutLabel(fixedLayout(s), W, H)
  const timing = s.layout > 1 ? ` · ${TIMINGS.find((t) => t.id === s.panelTiming)?.label ?? ''}` : ''
  return `${label} fixed${timing} · ${framing}`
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

const focusWord = (v: number, low: string, high: string): string => (v < 0.34 ? low : v > 0.66 ? high : 'centre')

function OptNum({
  value,
  placeholder,
  title,
  onChange
}: {
  value: number | null
  placeholder: number
  title?: string
  onChange: (n: number | null) => void
}): React.JSX.Element {
  return (
    <input
      type="number"
      min={0.1}
      step={0.5}
      value={value ?? ''}
      placeholder={String(placeholder)}
      title={title}
      onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0.1, Number(e.target.value)))}
    />
  )
}

function NaturalSelect({
  value,
  globalNatural,
  title,
  onChange
}: {
  value: boolean | null
  globalNatural: boolean
  title?: string
  onChange: (v: boolean | null) => void
}): React.JSX.Element {
  return (
    <select
      value={value === null ? 'global' : value ? 'natural' : 'fixed'}
      title={title}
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
  mediaList,
  presets,
  onSelect,
  onSettings,
  onPanel,
  onPresets,
  onReroll
}: Props): React.JSX.Element {
  const [W, H] = parseResolution(s.resolution)
  const auto = !!s.autoLayout?.enabled
  const count = maxPanelsShown(s)
  const p = panels[selected] ?? panels[0]
  const lane = timeline.lanes[selected]
  const mirrorTargets = timeline.lanes.filter((l) => l.panel !== selected && panels[l.panel]?.source !== 'mirror')
  const gifNatural = p.gifUseNatural ?? s.gifUseNatural
  const videoNatural = p.videoUseNatural ?? s.videoUseNatural
  const rects = panelRects(fixedLayout(s), W, H, gutterPx(s, W, H))
  const maxH = 240
  const boxW = Math.min(1, (maxH * W) / H / 320)

  const cellText = (i: number): React.JSX.Element => {
    const l = timeline.lanes[i]
    return (
      <>
        <strong title={panelLabel(i, panels[i])}>{panelShort(i, panels[i])}</strong>
        {l && (
          <>
            <span>{l.mirrorOf !== null ? `mirror ${panelShort(l.mirrorOf, panels[l.mirrorOf])}${l.flip !== 'none' ? ` (${l.flip})` : ''}` : `${l.itemCount} items`}</span>
            {count <= 16 && <span>{formatTime(l.passLength)}</span>}
          </>
        )}
      </>
    )
  }

  return (
    <div className="panels">
      <InspectorGroup title="Layout and spacing" hint="The layout, spacing and framing of the whole montage" openFor={LAYOUT_OPEN}>
        <LayoutPanel settings={s} presets={presets} onSettings={onSettings} onPresets={onPresets} />
      </InspectorGroup>

      <InspectorGroup title="Panels and switching" hint="Pick a panel; how panels switch and end" openFor={PANELS_OPEN}>
      <h3>Panels</h3>
      {auto ? (
        <div className="panel-pick" role="group" aria-label="Panels">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              className={`panel-cell ${i === selected ? 'active' : ''}`}
              title={`Select panel ${i + 1} to change its own settings below`}
              onClick={() => onSelect(i)}
            >
              {cellText(i)}
            </button>
          ))}
        </div>
      ) : (
        <div className="panel-map" /* design-check-allow: fallback is the project's own background colour */ style={{ aspectRatio: `${W} / ${H}`, width: `${Math.round(boxW * 100)}%`, ['--bg' as string]: s.background ?? '#000' }}>
          {rects.slice(0, s.layout).map((r, i) => (
            <button
              key={i}
              className={`panel-cell ${i === selected ? 'active' : ''}`}
              style={{ left: `${(r.x / W) * 100}%`, top: `${(r.y / H) * 100}%`, width: `${(r.w / W) * 100}%`, height: `${(r.h / H) * 100}%` }}
              title={`Panel ${i + 1} · ${r.w}×${r.h} pixels. Select it to change its own settings below.`}
              onClick={() => onSelect(i)}
            >
              {cellText(i)}
            </button>
          ))}
        </div>
      )}

      {(s.layout > 1 || auto) && (
        <>
          <label className="field">
            <span>Switching</span>
            <select
              value={s.panelTiming}
              title="When each panel moves on to its next item: on its own, all together, or together with a stagger"
              onChange={(e) => onSettings({ panelTiming: e.target.value as PanelTiming })}
            >
              {TIMINGS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            {s.panelTiming === 'random' && (
              <button className="icon" title="Pick a new random stagger and new shuffles (changes the preview and export)" onClick={onReroll}>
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
              title={
                s.lengthMode !== 'media'
                  ? 'Only used when the video length follows the media; the music decides the end now'
                  : 'What a panel shows when it runs out of media before the video ends'
              }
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
              title={
                s.lengthMode !== 'media'
                  ? 'Only used when the video length follows the media; the music decides the end now'
                  : 'Whether the video lasts until every panel has finished, or stops when the first panel runs out'
              }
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
      </InspectorGroup>

      <InspectorGroup title={`Settings of ${panelLabel(selected, p)}`} hint="What this panel plays, its lengths, flip and framing" openFor={EDITOR_OPEN}>
      <div className="panel-editor">
        <h3 data-panel-settings>{panelLabel(selected, p)}</h3>
        <input
          key={`name-${selected}-${p.name ?? ''}`}
          type="text"
          className="panel-name"
          aria-label={`Name for panel ${selected + 1}`}
          placeholder="Panel name"
          maxLength={PANEL_NAME_MAX}
          defaultValue={p.name ?? ''}
          onBlur={(e) => e.currentTarget.value.trim() !== (p.name ?? '') && renamePanel(selected, e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <InspectorGroup title="Visibility and look" hint="Opacity, border, corners, shadow, background and hiding of this panel in the scene at the playhead" openFor={LOOK_OPEN}>
          <PanelVisibilityAtPlayhead index={selected} />
        </InspectorGroup>
        {s.layout > 1 && !auto && (
          <select
            value={p.source}
            aria-label={`Panel ${selected + 1} media`}
            title={
              mirrorTargets.length === 0
                ? 'What this panel plays. Mirroring needs another panel that is not itself a mirror.'
                : 'What this panel plays: its assigned items plus shared ones, only its assigned items, or a copy of another panel'
            }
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

        {p.source === 'mirror' && s.layout > 1 && !auto ? (
          <>
            <label className="field">
              <span>Copy of</span>
              <select
                value={p.mirrorOf}
                title="The panel this one copies, clip for clip (it can still be flipped below)"
                onChange={(e) => onPanel(selected, { mirrorOf: Number(e.target.value) })}
              >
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
            {!auto && mediaList}
            <label className="field">
              <span>Photos</span>
              <OptNum
                value={p.photoDuration}
                placeholder={s.photoDuration}
                title="Seconds each photo stays on screen in this panel (0.1 or more). Blank uses the Item length setting."
                onChange={(photoDuration) => onPanel(selected, { photoDuration })} />
              <span className="muted">sec</span>
            </label>
            <label className="field">
              <span>GIFs</span>
              <NaturalSelect
                value={p.gifUseNatural}
                globalNatural={s.gifUseNatural}
                title="GIFs in this panel: play their own full length, a fixed number of seconds, or follow the Item length setting"
                onChange={(gifUseNatural) => onPanel(selected, { gifUseNatural })} />
              {!gifNatural && (
                <OptNum
                  value={p.gifDuration}
                  placeholder={s.gifDuration}
                  title="Seconds each GIF plays in this panel (0.1 or more). Blank uses the Item length setting."
                  onChange={(gifDuration) => onPanel(selected, { gifDuration })} />
              )}
            </label>
            <label className="field">
              <span>Videos</span>
              <NaturalSelect
                value={p.videoUseNatural}
                globalNatural={s.videoUseNatural}
                title="Videos in this panel: play their own full length, a fixed number of seconds, or follow the Item length setting"
                onChange={(videoUseNatural) => onPanel(selected, { videoUseNatural })} />
              {!videoNatural && (
                <OptNum
                  value={p.videoDuration}
                  placeholder={s.videoDuration}
                  title="Seconds of each video shown in this panel (0.1 or more). Blank uses the Item length setting."
                  onChange={(videoDuration) => onPanel(selected, { videoDuration })} />
              )}
            </label>
            <label className="check" title="Play this panel's items in a random order instead of the Media order">
              <input type="checkbox" checked={p.shuffle} onChange={(e) => onPanel(selected, { shuffle: e.target.checked })} />
              Randomize this panel's order
              {p.shuffle && (
                <button className="link" title="Pick a new random order" onClick={onReroll}>
                  re-roll
                </button>
              )}
            </label>
          </>
        )}

        <label className="field">
          <span>Flip</span>
          <select value={p.flip} title="Mirror everything this panel shows, left to right and/or upside down" onChange={(e) => onPanel(selected, { flip: e.target.value as Flip })}>
            {(Object.keys(FLIP_LABELS) as Flip[]).map((f) => (
              <option key={f} value={f}>
                {FLIP_LABELS[f]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Framing</span>
          <select
            value={p.fit ?? ''}
            title="How pictures fit this panel: whole with bars (Fit), cropped to fill (Fill), or Adaptive. Overrides the montage setting."
            onChange={(e) => onPanel(selected, { fit: (e.target.value || null) as FitMode | null })}>
            <option value="">Montage setting ({framingSummary(s)})</option>
            <option value="contain">Fit</option>
            <option value="cover">Fill</option>
            <option value="adaptive">Adaptive</option>
          </select>
        </label>
        {(p.fit ?? s.fitMode) !== 'contain' && (
          <>
            <label className="field">
              <span>Keep visible</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={p.focusX ?? 0.5}
                aria-label="Horizontal framing: left to right"
                title="Which part stays visible when a picture is cropped to fill this panel: left, centre or right"
                onChange={(e) => onPanel(selected, { focusX: Number(e.target.value) })}
              />
              <span className="muted">{focusWord(p.focusX ?? 0.5, 'left', 'right')}</span>
            </label>
            <label className="field">
              <span />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={p.focusY ?? 0.5}
                aria-label="Vertical framing: top to bottom"
                title="Which part stays visible when a picture is cropped to fill this panel: top, centre or bottom"
                onChange={(e) => onPanel(selected, { focusY: Number(e.target.value) })}
              />
              <span className="muted">{focusWord(p.focusY ?? 0.5, 'top', 'bottom')}</span>
            </label>
          </>
        )}
        {s.layout > 1 && !auto && (
          <label className="field">
            <span>Run ahead</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={p.offset}
              title="Seconds this panel starts into its own sequence, so it runs ahead of the others (0 or more)"
              onChange={(e) => onPanel(selected, { offset: Math.max(0, Number(e.target.value) || 0) })}
            />
            <span className="muted">sec</span>
          </label>
        )}
        <p className="hint">Blank lengths use the global Item length settings. Per-item lengths on cards still win.</p>
      </div>
      </InspectorGroup>
    </div>
  )
}
