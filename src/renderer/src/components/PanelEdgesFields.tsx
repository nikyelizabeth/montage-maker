import { useRef, useState } from 'react'
import { DEFAULT_BORDER, DEFAULT_SHADOW, edgesOf, MAX_BORDER, MAX_RADIUS, MAX_SHADOW_BLUR, MAX_SHADOW_OFFSET } from '../../../shared/montage/panelEdges'
import { copyPanelEdges, setPanelEdges } from '../store/panelEdits'
import { useProjectState } from '../store/project'

let edits = 0

const num = (v: string, lo: number, hi: number): number | null => {
  const n = Number(v)
  return v.trim() !== '' && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : null
}

/**
 * Border, rounded corners and shadow of a scene panel (G3): sizes are pixels at the output size. Every change is
 * an op (`panel.setEdges`), so it undoes, saves and is seen by the assistant; Preview and export draw the same.
 */
export function PanelEdgesFields({ sceneId, panelId }: { sceneId: string; panelId: string }): React.JSX.Element | null {
  const { project: p } = useProjectState()
  const [note, setNote] = useState('')
  const key = useRef('')
  const panel = p.arrangement.scenes.find((s) => s.id === sceneId)?.panels.find((x) => x.id === panelId)
  if (!panel) return null
  const no = panel.index + 1
  const e = edgesOf(panel)
  const b = e.border
  const s = e.shadow
  const sceneCount = p.arrangement.scenes.length

  const set = (args: Record<string, unknown>, label: string): void => setNote(setPanelEdges(sceneId, panelId, args, label, key.current || undefined) ?? '')
  // A drag or a typing run is one undo step: the key changes when a control gets focus.
  const focus = (): void => void (key.current = `edges:${++edits}`)
  const numberField = (label: string, value: number, lo: number, hi: number, field: string, unit = 'px', disabled = false): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        className="num"
        min={lo}
        max={hi}
        step={1}
        value={value}
        disabled={disabled}
        aria-label={`${label} of panel ${no}`}
        onFocus={focus}
        onChange={(ev) => {
          const v = num(ev.target.value, lo, hi)
          if (v !== null) set({ [field]: v }, `Panel ${no} ${label.toLowerCase()}`)
        }}
      />
      <span className="muted small">{unit}</span>
    </label>
  )
  const colorField = (label: string, value: string, field: string): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <input type="color" value={value} aria-label={`${label} of panel ${no}`} onFocus={focus} onChange={(ev) => set({ [field]: ev.target.value }, `Panel ${no} ${label.toLowerCase()}`)} />
    </label>
  )
  const pctField = (label: string, a: number | undefined, field: string): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <input type="range" min={0} max={100} value={Math.round((a ?? 1) * 100)} aria-label={`${label} of panel ${no}`} onFocus={focus} onPointerDown={focus} onChange={(ev) => set({ [field]: Number(ev.target.value) / 100 }, `Panel ${no} ${label.toLowerCase()}`)} />
      <span className="muted small">{Math.round((a ?? 1) * 100)}%</span>
    </label>
  )

  return (
    <fieldset className="panel-edges" aria-label={`Border, corners and shadow of panel ${no}`}>
      <legend>Border, corners, shadow</legend>
      <div className="row wrap">
        {numberField('Border', b?.w ?? 0, 0, MAX_BORDER, 'borderW')}
        {b && colorField('Border colour', b.color, 'borderColor')}
        {b && pctField('Border opacity', b.a, 'borderOpacity')}
      </div>
      <div className="row wrap">{numberField('Corner radius', e.radius ?? 0, 0, MAX_RADIUS, 'radius')}</div>
      <label className="check small" title="A soft shadow behind the panel (drawn the same in the Preview and the export)">
        <input type="checkbox" checked={!!s} onChange={(ev) => set(ev.target.checked ? { shadow: true } : { shadow: false }, ev.target.checked ? `Panel ${no} shadow on` : `Panel ${no} shadow off`)} /> Shadow
      </label>
      {s && (
        <div className="row wrap">
          {numberField('Shadow X', s.dx, -MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET, 'shadowX')}
          {numberField('Shadow Y', s.dy, -MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET, 'shadowY')}
          {numberField('Shadow blur', s.blur, 0, MAX_SHADOW_BLUR, 'shadowBlur')}
          {colorField('Shadow colour', s.color, 'shadowColor')}
          {pctField('Shadow opacity', s.a, 'shadowOpacity')}
        </div>
      )}
      <div className="row wrap">
        <button
          title={`Give every other panel of this scene panel ${no}’s border, corners and shadow (one undo step)`}
          onClick={() => setNote(copyPanelEdges(sceneId, panelId, 'scene') ?? 'Applied to the panels of this scene. Undo takes it back.')}
        >
          Apply to all panels
        </button>
        {sceneCount > 1 && (
          <button title={`Give every panel of every scene panel ${no}’s border, corners and shadow (one undo step)`} onClick={() => setNote(copyPanelEdges(sceneId, panelId, 'project') ?? 'Applied to the panels of every scene. Undo takes it back.')}>
            Apply to all panels in every scene
          </button>
        )}
        {(b || e.radius || s) && (
          <button title="Remove the border, rounded corners and shadow of this panel" onClick={() => set({ borderW: 0, radius: 0, shadow: false }, `Clear panel ${no} border`)}>
            Clear
          </button>
        )}
      </div>
      {note && <p className="hint small">{note}</p>}
      <p className="hint small">Sizes are pixels at the output size. A new border is {DEFAULT_BORDER.w} px white; a new shadow is {DEFAULT_SHADOW.dx}, {DEFAULT_SHADOW.dy}, blur {DEFAULT_SHADOW.blur}. Panels in this scene only.</p>
    </fieldset>
  )
}
