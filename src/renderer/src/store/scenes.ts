import { castDraft } from 'immer'
import { panelCount } from '../../../shared/montage/layouts'
import type { Arrangement, LayoutRef, StretchFill } from '../../../shared/montage/model'
import { STRETCH_FILLS, planStretch, stretchScene, type StretchPlan } from '../../../shared/montage/stretch'
import { SCENE_TEMPLATES, insertTemplate, sceneTitle, type SceneTemplate } from '../../../shared/montage/sceneTemplates'
import { insertScene as insertSceneIn, moveScene as moveSceneIn, removeScene as removeSceneIn, setSceneLength as setSceneLengthIn, setScenePanels as setScenePanelsIn } from '../../../shared/montage/scenes'
import { selectLayer } from './layers'
import * as store from './project'

/** Inserted scenes (plan §4): intros, outros, breaks, title cards and empty scenes; one undo step each. */

const fmtSec = (s: number): string => `${(Math.round(s * 10) / 10).toFixed(1)} s`

/** What the Add scene form makes: a template, a title card (its own colour, as before) or an empty scene. */
export type SceneKind = SceneTemplate | 'card' | 'empty'

export interface AddSceneOptions {
  kind: SceneKind
  /** Index of the scene it goes before (scenes.length: at the end); unset for templates: their usual place. */
  before?: number
  duration: number
  color: string
  text?: string
  panels?: LayoutRef
}

const kindLabel = (k: SceneKind): string => (k === 'card' ? 'title card' : k === 'empty' ? 'scene' : SCENE_TEMPLATES[k].label.toLowerCase())

/** Inserts a scene; everything after it moves later. Selects its title, if it has one. Returns the scene's id. */
export function addScene(o: AddSceneOptions): string {
  let id = ''
  let text: string | null = null
  store.edit(`Add ${kindLabel(o.kind)} (+${fmtSec(o.duration)})`, (d) => {
    const a = d.arrangement as unknown as Arrangement
    const fps = d.render.fps
    if (o.kind === 'card' || o.kind === 'empty') {
      const before = o.before ?? a.scenes.length
      // Title cards keep their own colour (as they always have); new empty scenes show the montage background.
      const scene = insertSceneIn(a, before, { duration: o.duration, color: o.color, ...(o.kind === 'empty' ? { inherit: true } : {}), ...(o.panels ? { panels: o.panels } : {}) }, fps)
      id = scene.id
      if (o.kind === 'card') {
        const texts = a.texts ?? []
        const t = sceneTitle(texts, scene, o.text ?? '', 'Title card')
        a.texts = [...texts, t]
        text = t.id
      }
      return
    }
    const made = insertTemplate(a, o.kind, fps, { before: o.before, duration: o.duration, color: o.color, ...(o.text !== undefined ? { text: o.text } : {}), ...(o.panels ? { panels: o.panels } : {}) })
    id = made.scene.id
    text = made.text
  })
  if (text) selectLayer(text)
  return id
}

/** Quick mode: an intro after the intros at the start. */
export const addIntro = (): string => addScene({ kind: 'intro', duration: SCENE_TEMPLATES.intro.duration, color: '#000000' }) // design-check-allow: default colour of a new saved scene

/** Quick mode: an outro at the end. */
export const addOutro = (): string => addScene({ kind: 'outro', duration: SCENE_TEMPLATES.outro.duration, color: '#000000' }) // design-check-allow: default colour of a new saved scene

/** An empty scene before or after scene `index` (the timeline's scene menu); it shows the montage background. */
export function addSceneNextTo(index: number, after: boolean): string {
  const p = store.getState().project
  return addScene({ kind: 'empty', before: index + (after ? 1 : 0), duration: 3, color: p.render.background ?? '#000000' }) // design-check-allow: default of saved project data
}

/** Removes an inserted scene with its texts and overlays; what came after moves back. */
export function removeScene(id: string): void {
  const s = store.getState().project.arrangement.scenes.find((x) => x.id === id)
  if (!s?.card) return
  store.edit(`Remove ${s.card.template ? SCENE_TEMPLATES[s.card.template].label.toLowerCase() : s.panels.length ? 'scene' : 'title card'} (−${fmtSec(s.duration)})`, (d) => removeSceneIn(d.arrangement as unknown as Arrangement, id))
}

/** An inserted scene's length; what comes after moves. Its own single title follows when it filled the scene. */
export function setSceneLength(id: string, duration: number, label = 'Scene length'): void {
  store.edit(
    label,
    (d) => {
      const a = d.arrangement as unknown as Arrangement
      const before = a.scenes.find((s) => s.id === id)?.duration ?? 0
      setSceneLengthIn(a, id, duration, d.render.fps)
      const after = a.scenes.find((s) => s.id === id)?.duration ?? 0
      for (const t of a.texts ?? []) if (t.scene === id && Math.abs(t.perBlock - before) < 1e-6 && t.blocks.length === 1) t.perBlock = after
    },
    { coalesce: `card:${id}`, sticky: true }
  )
}

/**
 * An inserted scene's colour (`card.color`: shown without a background of its own, and by older
 * builds). A single-colour background of its own changes with it.
 */
export function setSceneColor(id: string, color: string, label = 'Scene colour'): void {
  store.edit(
    label,
    (d) => {
      const s = d.arrangement.scenes.find((x) => x.id === id)
      if (!s?.card) return
      s.card.color = color
      const own = s.effects?.background
      const opt = own?.mode === 'override' && own.value?.pick === 'single' ? own.value.options[0] : undefined
      if (opt?.kind === 'color') opt.color = color
    },
    { coalesce: `cardcolor:${id}`, sticky: true }
  )
}

/** The montage's "When a scene gets longer" setting (unset or unknown: add more media). */
export function stretchFillOf(a: Arrangement): StretchFill {
  return STRETCH_FILLS.some((f) => f.value === a.stretchFill) ? a.stretchFill! : 'more'
}

export function setStretchFill(fill: StretchFill): void {
  const label = STRETCH_FILLS.find((f) => f.value === fill)?.label ?? fill
  store.edit(`When a scene gets longer: ${label}`, (d) => {
    if (fill === 'more') delete d.arrangement.stretchFill
    else d.arrangement.stretchFill = fill
  })
}

/** What a stretch drag works from: the arrangement at drag start and its lane continuations. */
export interface StretchStart {
  id: string
  snapshot: Arrangement
  plan: StretchPlan
}

export function startStretch(id: string): StretchStart {
  const p = store.getState().project
  return { id, snapshot: p.arrangement, plan: planStretch(p, p.arrangement) }
}

/**
 * Live scene stretch during a drag (plan §5.3): every move re-applies the edit to the whole
 * arrangement as it was at drag start, so the drag is one undo step. False when refused.
 */
export function stretchDrag(s: StretchStart, sceneId: string, duration: number, roll: boolean): boolean {
  const next = JSON.parse(JSON.stringify(s.snapshot)) as Arrangement
  const r = store.getState().project.render
  const done = stretchScene(next, sceneId, duration, { fps: r.fps, roll, fill: stretchFillOf(next), uneven: r.unevenMode, plan: s.plan })
  const current = store.getState().project.arrangement
  // Back to where the drag started (e.g. dragged back): restore the snapshot within the same step.
  if (!done && current === s.snapshot) return false
  store.edit(roll && sceneId !== s.snapshot.scenes[s.snapshot.scenes.length - 1]?.id ? 'Roll scenes' : 'Stretch scene', (d) => void (d.arrangement = castDraft(done ? next : s.snapshot)), {
    coalesce: `stretch:${s.id}`,
    sticky: true
  })
  return done
}

/** Gives an inserted scene the panels of `layout` (null: none); the user adds media to them. */
export function setScenePanels(id: string, layout: LayoutRef | null): void {
  const n = layout ? panelCount(layout) : 0
  store.edit(n ? `Scene panels (${n})` : 'Remove scene panels', (d) => {
    setScenePanelsIn(d.arrangement as unknown as Arrangement, id, layout)
  })
}

/** Storyboard: moves a scene to index `to` (one undo step; later scenes are re-timed). */
export function moveScene(id: string, to: number): void {
  const a = store.getState().project.arrangement
  const from = a.scenes.findIndex((x) => x.id === id)
  if (from < 0 || from === to || a.scenes[from].card?.owner?.lock.includes('move')) return
  store.edit(`Move scene ${from + 1} to ${Math.max(1, Math.min(a.scenes.length, to + 1))}`, (d) => {
    moveSceneIn(d.arrangement as unknown as Arrangement, from, to)
  })
}
