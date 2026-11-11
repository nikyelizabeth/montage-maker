import { useEffect, useState } from 'react'
import {
  clampPanels,
  fixedLayout,
  gridForCount,
  layoutLabel,
  panelCount,
  panelRects,
  parseResolution,
  TEMPLATES,
  templateId
} from '../../../shared/montage/layouts'
import type { LayoutRef } from '../../../shared/montage/model'
import { ADAPTIVE_MAX_CROP } from '../../../shared/montage/resolve'
import type { Budget } from '../../../shared/perf'
import { DEFAULT_AUTO_LAYOUT, LEGACY_LAYOUTS, MAX_PANELS, type AutoLayout, type FitMode, type LayoutPreset, type RenderSettings } from '../../../shared/types'
import { InfoTip } from './InfoTip'
import { Button } from '../ui/Button'
import { AddPanelButton } from './AddPanelButton'
import { InspectorGroup } from './InspectorGroup'
import { LayoutDesigner } from './LayoutDesigner'
import { requestLayoutEdit } from '../store/sceneLayout'
import { resetAutoPanelSetNow } from '../store/panelStructure'
import { useAdvancedMode } from '../store/editorMode'

interface Props {
  settings: RenderSettings
  presets: LayoutPreset[]
  onSettings: (patch: Partial<RenderSettings>) => void
  onPresets: (presets: LayoutPreset[]) => void
}

/** Small picture of a layout at the output's shape. */
export function LayoutThumb({ layout, W, H, width = 54 }: { layout: LayoutRef; W: number; H: number; width?: number }): React.JSX.Element {
  const rects = panelRects(layout, W, H)
  const h = Math.round((width * H) / W)
  const k = width / W
  return (
    <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} aria-hidden="true" className="layout-thumb">
      {rects.map((r, i) => (
        <rect key={i} x={r.x * k + 1} y={r.y * k + 1} width={Math.max(1, r.w * k - 2)} height={Math.max(1, r.h * k - 2)} rx={1.5} />
      ))}
    </svg>
  )
}

const FITS: { id: FitMode; label: string; hint: string }[] = [
  { id: 'contain', label: 'Fit', hint: 'The whole picture is shown, with bars where its shape differs from the panel.' },
  { id: 'cover', label: 'Fill', hint: 'The picture fills the panel; whatever overflows is cropped. Choose which part stays visible per panel.' },
  {
    id: 'adaptive',
    label: 'Adaptive',
    hint: `Fill when at most ${Math.round(ADAPTIVE_MAX_CROP * 100)}% of the picture would be cropped, otherwise Fit.`
  }
]

export function framingSummary(s: RenderSettings): string {
  const fit = FITS.find((f) => f.id === s.fitMode)?.label ?? 'Fit'
  return s.fitMode !== 'cover' && s.letterbox === 'blur' ? `${fit}, blurred bars` : fit
}

/** Panel count this layout setting can show at most. */
export const maxPanelsShown = (s: RenderSettings): number =>
  s.autoLayout?.enabled ? clampPanels(s.autoLayout.maxPanels) : s.layout

export function LayoutPanel({ settings: s, presets, onSettings, onPresets }: Props): React.JSX.Element {
  const [W, H] = parseResolution(s.resolution)
  const auto: AutoLayout = { ...DEFAULT_AUTO_LAYOUT, ...(s.autoLayout ?? {}) }
  const current = fixedLayout(s)
  const currentId = s.template ? templateId(s.template) : null
  const [cols, setCols] = useState(3)
  const [rows, setRows] = useState(2)
  const [designing, setDesigning] = useState(false)
  const [budget, setBudget] = useState<Budget | null>(null)
  const most = maxPanelsShown(s)
  const advanced = useAdvancedMode()

  useEffect(() => {
    if (most <= 8 || budget) return
    let live = true
    void window.api.getSettings().then((st) => st && window.api.perf.preview(st.performance).then((b) => live && setBudget(b)))
    return () => {
      live = false
    }
  }, [most, budget])

  const useLayout = (layout: LayoutRef | null, legacy?: number): void => {
    if (!layout) onSettings({ template: null, layout: legacy! })
    else onSettings({ template: layout, layout: panelCount(layout) })
  }
  const setAuto = (patch: Partial<AutoLayout>): void => onSettings({ autoLayout: { ...auto, ...patch } })
  const toggleTemplate = (id: string): void =>
    setAuto({ templates: auto.templates.includes(id) ? auto.templates.filter((t) => t !== id) : [...auto.templates, id] })
  const customCount = cols * rows
  // Scene-layout editing in the preview is an Advanced Mode tool (spec §23).
  const editInPreview = advanced && (
    <button
      style={{ whiteSpace: 'nowrap' }}
      onClick={() => requestLayoutEdit()}
      title="Move and resize the panels of the scene at the playhead, in the preview. A built-in layout becomes a custom one for that scene only (the choice here stays as it is)."
    >
      Edit in preview
    </button>
  )

  return (
    <div className="layout-panel">
      <div className="segmented" role="group" aria-label="Layout mode">
        <button className={!auto.enabled ? 'active' : ''} onClick={() => setAuto({ enabled: false })} title="One layout for the whole video">
          Fixed layout
        </button>
        <button className={auto.enabled ? 'active' : ''} onClick={() => setAuto({ enabled: true })} title="A sequence of scenes, each with a layout picked from the ones you allow">
          Automatic
        </button>
      </div>

      {!auto.enabled ? (
        <>
          <div className="layout-gallery" role="group" aria-label="Layout templates (columns × rows)">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                className={`layout-choice ${currentId === t.id ? 'active' : ''}`}
                title={t.group === 'grid' ? `${t.label}: ${t.label.split('×')[0]} column(s) × ${t.label.split('×')[1]} row(s)` : t.label}
                aria-pressed={currentId === t.id}
                onClick={() => useLayout(t.layout)}
              >
                <LayoutThumb layout={t.layout} W={W} H={H} />
                <span>{t.label}</span>
              </button>
            ))}
            {presets.map((p) => (
              <button
                key={p.id}
                className={`layout-choice preset ${JSON.stringify(s.template) === JSON.stringify(p.layout) ? 'active' : ''}`}
                title={`Saved layout: ${p.name} (${panelCount(p.layout)} panel${panelCount(p.layout) === 1 ? '' : 's'})`}
                onClick={() => useLayout(p.layout)}
              >
                <LayoutThumb layout={p.layout} W={W} H={H} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
          <div className="field">
            <span>
              Original grids <InfoTip topic="Original grids">The layouts of earlier versions: their grid turns sideways when the video is portrait.</InfoTip>
            </span>
            <div className="segmented small" role="group" aria-label="Original grids">
              {LEGACY_LAYOUTS.map((n) => (
                <button key={n} className={!s.template && s.layout === n ? 'active' : ''} onClick={() => useLayout(null, n)} title={`Use the original ${n}-panel grid (turns sideways when the video is portrait)`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Custom grid</span>
            <input type="number" min={1} max={16} value={cols} aria-label="Columns" title="Columns for a custom grid (1–16). Click Use to apply it." onChange={(e) => setCols(Math.max(1, Math.min(16, Number(e.target.value) || 1)))} />
            <span className="muted">×</span>
            <input type="number" min={1} max={16} value={rows} aria-label="Rows" title="Rows for a custom grid (1–16). Click Use to apply it." onChange={(e) => setRows(Math.max(1, Math.min(16, Number(e.target.value) || 1)))} />
            <button
              disabled={customCount > MAX_PANELS}
              title={customCount > MAX_PANELS ? `At most ${MAX_PANELS} panels` : `Use a ${cols}×${rows} grid (${customCount} panel${customCount === 1 ? '' : 's'})`}
              onClick={() => useLayout({ kind: 'grid', cols, rows })}
            >
              Use
            </button>
          </div>
          {customCount > MAX_PANELS && <p className="hint warn">A layout can have at most {MAX_PANELS} panels.</p>}
          <div className="field" style={{ flexWrap: 'wrap' }}>
            <span>Current</span>
            <strong>{layoutLabel(current, W, H)}</strong>
            <span className="muted unit">· {panelCount(current)} {panelCount(current) === 1 ? 'panel' : 'panels'}</span>
            <button onClick={() => setDesigning(true)} title="Draw your own layout: drag dividers, merge cells, reorder panels">
              Design…
            </button>
            {editInPreview}
          </div>
        </>
      ) : (
        <>
          <p className="hint">Scenes change layout as the video plays. Pick the layouts that may be used:</p>
          <div className="layout-gallery" role="group" aria-label="Allowed layouts">
            {TEMPLATES.map((t) => {
              const n = panelCount(t.layout)
              const on = auto.templates.includes(t.id)
              const outside = n < clampPanels(auto.minPanels) || n > clampPanels(auto.maxPanels)
              return (
                <button
                  key={t.id}
                  className={`layout-choice ${on ? 'active' : ''} ${outside ? 'dim' : ''}`}
                  aria-pressed={on}
                  title={`${t.label} (${n} panel${n === 1 ? '' : 's'})${outside ? ' — outside the panel limits below' : ''}`}
                  onClick={() => toggleTemplate(t.id)}
                >
                  <LayoutThumb layout={t.layout} W={W} H={H} />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </div>
          <div className="field">
            <span>Panels</span>
            <input type="number" min={1} max={MAX_PANELS} value={auto.minPanels} aria-label="Fewest panels" title={`Fewest panels a scene may have (1–${MAX_PANELS}); layouts with fewer are skipped`} onChange={(e) => setAuto({ minPanels: clampPanels(Number(e.target.value)) })} />
            <span className="muted">to</span>
            <input type="number" min={1} max={MAX_PANELS} value={auto.maxPanels} aria-label="Most panels" title={`Most panels a scene may have (1–${MAX_PANELS}); layouts with more are skipped`} onChange={(e) => setAuto({ maxPanels: clampPanels(Number(e.target.value)) })} />
          </div>
          <div className="field">
            <span>Scene length</span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={auto.sceneLength}
              aria-label="Scene length"
              title="Seconds each automatic scene lasts before the layout changes (0.5 or more)"
              onChange={(e) => setAuto({ sceneLength: Math.max(0.5, Number(e.target.value) || DEFAULT_AUTO_LAYOUT.sceneLength) })} />
            <span className="muted">sec</span>
          </div>
          <div className="field">
            <span>Panel shape</span>
            <select
              value={auto.orientation}
              aria-label="Panel shape"
              title="Which panel shapes automatic scenes favour when choosing among the allowed layouts"
              onChange={(e) => setAuto({ orientation: e.target.value as AutoLayout['orientation'] })}>
              <option value="any">No preference</option>
              <option value="landscape">Prefer wide panels</option>
              <option value="portrait">Prefer tall panels</option>
              <option value="match">Match the media's shape</option>
            </select>
          </div>
          <div className="field">
            <span>Geometry</span>
            <select
              value={auto.geometry}
              aria-label="Geometry"
              title="Change the layout at every scene, or keep one layout and only swap the media at each scene"
              onChange={(e) => setAuto({ geometry: e.target.value as AutoLayout['geometry'] })}>
              <option value="changing">New layout every scene</option>
              <option value="fixed">One layout, new media every scene</option>
            </select>
          </div>
          <label className="check" title="On: a video cut short by a scene change resumes where it stopped in the next scene. Off: the next scene starts new media.">
            <input type="checkbox" checked={auto.continueClips} onChange={(e) => setAuto({ continueClips: e.target.checked })} />
            Videos cut by a scene change carry on in the next scene
          </label>
          {auto.templates.every((id) => {
            const t = TEMPLATES.find((x) => x.id === id)
            const n = t ? panelCount(t.layout) : 0
            return n < clampPanels(auto.minPanels) || n > clampPanels(auto.maxPanels)
          }) && <p className="hint warn">No allowed layout fits the panel limits, so every scene uses the fixed layout ({layoutLabel(current, W, H)}).</p>}
          <p className="hint">
            All media is shared between the panels; panel assignments and mirrors apply to fixed layouts only. Cascade and random switching act as synced. When fewer items are left than
            any allowed layout has panels, the last scene uses a plain grid of that many panels instead of showing empty ones. Change one scene's layout from the
            Scenes row of the Advanced Mode timeline.
          </p>
          <div className="field">
            <span>This scene</span>
            {editInPreview}
          </div>
          <div className="field">
            <Button kind="secondary" title="Restore the default Automatic panel set (1–4 panels) and regenerate scenes" onClick={() => resetAutoPanelSetNow()}>
              Reset layout
            </Button>
          </div>
        </>
      )}

      <InspectorGroup title="Spacing and framing" heading openFor={[]}>
      <div className="field">
        <span>Gap</span>
        <input
          type="range"
          min={0}
          max={5}
          step={0.5}
          value={s.gutter ?? 0}
          aria-label="Gap between panels"
          title="Space between neighbouring panels (not the outer edge), 0–5 %. Filled with the background colour."
          onChange={(e) => onSettings({ gutter: Number(e.target.value) || undefined })}
        />
        <span className="muted">{(s.gutter ?? 0).toFixed(1)}%</span>
      </div>
      <div className="field">
        <span>Background</span>
        <input type="color" /* design-check-allow: project colour default */ value={s.background ?? '#000000'} aria-label="Background colour" title="Colour shown in the gaps, behind Fit bars and in empty panels, in the preview and export" onChange={(e) => onSettings({ background: e.target.value === '#000000' ? undefined : e.target.value })} />
        <span className="muted desc">gaps, bars and empty panels</span>
      </div>
      <div className="field">
        <span>Framing</span>
        <div className="segmented small" role="group" aria-label="Framing">
          {FITS.map((f) => (
            <button key={f.id} className={s.fitMode === f.id ? 'active' : ''} title={f.hint} onClick={() => onSettings({ fitMode: f.id })}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <p className="hint">{FITS.find((f) => f.id === s.fitMode)?.hint}</p>
      {s.fitMode !== 'cover' && (
        <div className="field">
          <span>Bars</span>
          <select
            value={s.letterbox ?? 'color'}
            aria-label="Bars"
            title="What fills the space beside a picture shown with Fit: the background colour, or a blurred, enlarged copy of the picture"
            onChange={(e) => onSettings({ letterbox: e.target.value === 'blur' ? 'blur' : undefined })}>
            <option value="color">Background colour</option>
            <option value="blur">Blurred copy of the picture</option>
          </select>
        </div>
      )}
      </InspectorGroup>

      <AddPanelButton />

      {most > 8 && <CostNote panels={most} budget={budget} s={s} W={W} H={H} />}

      {designing && (
        <LayoutDesigner
          initial={current}
          W={W}
          H={H}
          presets={presets}
          onPresets={onPresets}
          onApply={(layout) => {
            useLayout(layout)
            setDesigning(false)
          }}
          onClose={() => setDesigning(false)}
        />
      )}
    </div>
  )
}

/** What many panels cost, using this computer's performance budget. */
function CostNote({ panels, budget, s, W, H }: { panels: number; budget: Budget | null; s: RenderSettings; W: number; H: number }): React.JSX.Element {
  const layout = s.autoLayout?.enabled ? gridForCount(panels) : fixedLayout(s)
  const rects = panelRects(layout, W, H)
  const smallest = rects.reduce((a, r) => (r.w * r.h < a.w * a.h ? r : a), rects[0])
  return (
    <p className="hint cost">
      <strong>{panels} panels.</strong> Each panel is its own stream: the export encodes every panel's clips separately (
      {budget ? `${budget.segmentWorkers} at a time on this computer` : 'several at a time'}) and then decodes all {panels} streams together to lay them out
      {budget ? ` with ${budget.composeThreads} threads` : ''}, so expect roughly {Math.max(2, Math.round(panels / 4))}× the work of a 4-panel montage with the same
      media. The smallest panel is {smallest.w}×{smallest.h} pixels. The preview plays one video per panel; above 16 panels it stops preloading the next clip, so a
      panel may wait briefly when its video changes.
    </p>
  )
}
