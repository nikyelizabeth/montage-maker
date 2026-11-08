import { panelCount } from '../../../shared/montage/layouts'
import type { LayoutRef, Scene } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import { SCENE_TEMPLATES } from '../../../shared/montage/sceneTemplates'
import { insertedLabel, SCENE_GRIDS } from '../../../shared/montage/scenes'
import { formatTime } from '../../../shared/timeline'
import { activePreview } from '../preview/active'
import { requestLayoutEdit } from '../store/sceneLayout'
import { addScene, removeScene, setSceneColor, setSceneLength, setScenePanels, type SceneKind } from '../store/scenes'
import { fmtSec } from '../store/texts'

/** Inserted scenes (plan §4): the Add scene form and the list of scenes the user inserted. */

export interface SceneDraft {
  kind: SceneKind
  before: number
  duration: number
  color: string
  text: string
  /** Index into `SCENE_GRIDS`, or -1 for no panels. */
  grid: number
}

const KINDS: { id: SceneKind; label: string; hint: string }[] = [
  { id: 'card', label: 'Title card', hint: 'A full-screen title on a colour of its own.' },
  { id: 'intro', label: SCENE_TEMPLATES.intro.label, hint: SCENE_TEMPLATES.intro.hint },
  { id: 'outro', label: SCENE_TEMPLATES.outro.label, hint: SCENE_TEMPLATES.outro.hint },
  { id: 'break', label: SCENE_TEMPLATES.break.label, hint: SCENE_TEMPLATES.break.hint },
  { id: 'empty', label: 'Empty scene', hint: 'A scene of its own to fill: give it panels and add media to them.' }
]

/** A new draft of `kind`, placed where that kind usually goes. */
export function sceneDraft(p: Project, kind: SceneKind = 'card'): SceneDraft {
  const scenes = p.arrangement.scenes
  let intro = 0
  while (intro < scenes.length && scenes[intro].card?.template === 'intro') intro++
  const tpl = kind === 'card' || kind === 'empty' ? null : SCENE_TEMPLATES[kind]
  return {
    kind,
    before: kind === 'intro' ? intro : kind === 'card' ? 0 : scenes.length,
    duration: tpl?.duration ?? 3,
    color: kind === 'empty' ? (p.render.background ?? '#000000') : '#000000', // design-check-allow: scene fill saved in project data
    text: tpl?.text ?? '',
    grid: -1
  }
}

const gridLabel = (g: { cols: number; rows: number }): string => (g.cols * g.rows === 1 ? '1 panel' : `${g.cols * g.rows} panels (${g.cols} × ${g.rows})`)

export function PanelsSelect({ value, custom, onChange, label }: { value: number; custom?: number; onChange: (grid: number) => void; label: string }): React.JSX.Element {
  return (
    <select aria-label={label} value={custom ? 'custom' : value} title="Panels of this scene's own, in an equal grid; add media to them in the preview or the timeline" onChange={(e) => onChange(Number(e.target.value))}>
      <option value={-1}>No panels</option>
      {SCENE_GRIDS.map((g, i) => (
        <option key={i} value={i}>
          {gridLabel(g)}
        </option>
      ))}
      {custom ? (
        <option value="custom" disabled>
          {custom} panels (arranged)
        </option>
      ) : null}
    </select>
  )
}

export const gridLayout = (i: number): LayoutRef | undefined => (i >= 0 && SCENE_GRIDS[i] ? { kind: 'grid', ...SCENE_GRIDS[i] } : undefined)

/** Index into `SCENE_GRIDS` of a scene's layout, -1 for none, or null for any other layout. */
export function gridOf(s: Scene): number | null {
  if (!s.panels.length) return -1
  const l = s.layout
  if (l.kind !== 'grid') return null
  const i = SCENE_GRIDS.findIndex((g) => g.cols === l.cols && g.rows === l.rows)
  return i >= 0 ? i : null
}

export function SceneForm({ project: p, draft, onDraft, onClose, quick }: { project: Project; draft: SceneDraft; onDraft: (d: SceneDraft | null) => void; onClose: () => void; quick?: boolean }): React.JSX.Element {
  const d = draft
  const hasText = d.kind !== 'break' && d.kind !== 'empty'
  const kind = KINDS.find((k) => k.id === d.kind)!
  return (
    <div className="text-card-form">
      <label className="field">
        <span>Kind</span>
        <select value={d.kind} title={kind.hint} onChange={(e) => onDraft({ ...sceneDraft(p, e.target.value as SceneKind), grid: d.grid })}>
          {KINDS.map((k) => (
            <option key={k.id} value={k.id} title={k.hint}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <p className="hint small">{kind.hint}</p>
      <label className="field">
        <span>Where</span>
        <select value={d.before} title="Where the scene goes; everything after it starts later" onChange={(e) => onDraft({ ...d, before: Number(e.target.value) })}>
          <option value={0}>At the start</option>
          {p.arrangement.scenes.slice(1).map((s, i) => (
            <option key={s.id} value={i + 1}>
              Before {s.card ? insertedLabel(s).toLowerCase() : `scene ${p.arrangement.scenes.slice(0, i + 2).filter((x) => !x.card).length}`} ({formatTime(s.start)})
            </option>
          ))}
          <option value={p.arrangement.scenes.length}>At the end</option>
        </select>
      </label>
      <label className="field">
        <span>Length</span>
        <span className="row">
          <input
            type="number"
            min={0.5}
            max={30}
            step={0.5}
            value={d.duration}
            title="Seconds the scene shows, 0.5–30; the montage gets this much longer"
            onChange={(e) => onDraft({ ...d, duration: Math.max(0.5, Number(e.target.value) || 3) })}
          />
          <span className="muted small">s</span>
        </span>
      </label>
      <label className="field">
        <span>{d.kind === 'card' ? 'Background' : 'Colour'}</span>
        <input
          type="color"
          value={d.color}
          title={d.kind === 'card' ? 'Colour of the card behind its text' : 'Shown when the montage has no background (the scene shows the montage background otherwise)'}
          onChange={(e) => onDraft({ ...d, color: e.target.value })}
        />
      </label>
      {hasText && (
        <label className="field">
          <span>Text</span>
          <input type="text" value={d.text} placeholder="Title" title="Text shown on the scene; it can be styled afterwards like any title" onChange={(e) => onDraft({ ...d, text: e.target.value })} />
        </label>
      )}
      {!quick && (
        <label className="field">
          <span>Panels</span>
          <PanelsSelect label="Panels of the new scene" value={d.grid} onChange={(grid) => onDraft({ ...d, grid })} />
        </label>
      )}
      <p className="hint">The montage gets {fmtSec(d.duration)} longer; what comes after starts later. Undo removes it again.</p>
      <div className="row">
        <button
          className="primary"
          title="Add the scene to the montage (Undo removes it again)"
          onClick={() => {
            addScene({ kind: d.kind, before: d.before, duration: d.duration, color: d.color, ...(hasText ? { text: d.text } : {}), ...(gridLayout(d.grid) ? { panels: gridLayout(d.grid) } : {}) })
            onClose()
          }}
        >
          Add
        </button>
        <button title="Close without adding a scene" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  )
}

/** Moves the preview onto a scene and opens its layout editing there (spec §22c). */
function arrange(s: Scene): void {
  const eng = activePreview()
  if (eng?.getState().playing) eng.pause()
  eng?.seek(s.start + s.duration / 2)
  requestAnimationFrame(() => requestLayoutEdit(s.id))
}

const sec = (v: number): number => Math.round(v * 100) / 100

export function SceneList({ project: p, quick }: { project: Project; quick?: boolean }): React.JSX.Element | null {
  const scenes = p.arrangement.scenes
  const list = scenes.map((s, i) => ({ s, i })).filter((c) => c.s.card)
  if (!list.length) return null
  const contentScenes = scenes.filter((s) => !s.card).length
  return (
    <>
      <h4>Inserted scenes</h4>
      <ul className="card-list">
        {list.map(({ s, i }) => {
          const grid = gridOf(s)
          return (
            <li key={s.id}>
              <span className="layer-name" title={`${insertedLabel(s)} at ${formatTime(s.start)}`}>
                {insertedLabel(s)} · {i === 0 ? 'start' : i === scenes.length - 1 ? 'end' : formatTime(s.start)}
              </span>
              <input
                type="color"
                aria-label="Scene colour"
                title={s.card!.inherit ? 'Colour shown when the montage has no background' : 'Colour of this card behind its text'}
                value={s.card!.color}
                onChange={(e) => setSceneColor(s.id, e.target.value)}
              />
              <input
                type="number"
                aria-label="Scene length (seconds)"
                title="Seconds this scene shows (0.5 or more); what comes after moves with it"
                min={0.5}
                step={0.5}
                value={sec(s.duration)}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (v > 0) setSceneLength(s.id, v)
                }}
              />
              <span className="muted small">s</span>
              {!quick && (
                <PanelsSelect
                  label="Panels of this scene"
                  value={grid ?? -1}
                  custom={grid === null ? panelCount(s.layout) : undefined}
                  onChange={(g) => setScenePanels(s.id, gridLayout(g) ?? null)}
                />
              )}
              {!quick && s.panels.length > 0 && (
                <button title="Arrange this scene's panels in the preview (drag their edges)" onClick={() => arrange(s)}>
                  Arrange
                </button>
              )}
              <button
                className="danger"
                disabled={contentScenes === 0}
                onClick={() => removeScene(s.id)}
                title={contentScenes === 0 ? 'Not available while the montage has only inserted scenes' : 'Removes the scene with its texts; what came after moves back'}
              >
                Remove
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
