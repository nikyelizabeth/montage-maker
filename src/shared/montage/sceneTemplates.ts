import type { TransitionRule } from './effects'
import type { Arrangement, LayoutRef, Scene, TextScript, TitleCard } from './model'
import { insertScene, introIndex } from './scenes'
import { newTextId, TEXT_PLACEMENTS, TITLE_STYLE } from './text'

/**
 * Ready-made inserted scenes (plan §4.2): an intro, an outro and a break. Each is an ordinary
 * inserted scene afterwards (its text, length, background and panels can be edited). They show the
 * montage background when there is one, else a dark colour.
 */
export type SceneTemplate = NonNullable<TitleCard['template']>

/** The dark colour templates show without a montage background (and older builds show). */
export const TEMPLATE_COLOR = '#000000'

const FADE: TransitionRule = { pick: 'single', options: [{ kind: 'fade', duration: 1, color: '#000000' }] }

export const SCENE_TEMPLATES: Record<SceneTemplate, { label: string; duration: number; text?: string; fade: boolean; hint: string }> = {
  intro: { label: 'Intro', duration: 3, text: 'Title', fade: true, hint: 'A title at the start, over the montage background (or black); the title fades in.' },
  outro: { label: 'Outro', duration: 3, text: 'Thanks for watching', fade: true, hint: 'A closing text at the end; the montage fades to black into it.' },
  break: { label: 'Break', duration: 2, fade: false, hint: 'A short pause between scenes, with no text.' }
}

/** The centred title of an inserted scene, timed on the scene (as title cards have always had). */
export function sceneTitle(texts: TextScript[], scene: Scene, text: string, name: string): TextScript {
  return {
    id: newTextId(texts),
    name,
    kind: 'title',
    target: 'frame',
    scene: scene.id,
    start: 0,
    ...TEXT_PLACEMENTS[0].box,
    blocks: [{ id: 'b1', text: text || 'Title' }],
    perBlock: scene.duration,
    gap: 0,
    fadeIn: 0.4,
    fadeOut: 0.4,
    style: TITLE_STYLE
  }
}

/**
 * Inserts a template scene before scene `before` (default: intros after the intros at the start,
 * outros and breaks at the end), with its title. Returns the scene and its text's id (or null).
 */
export function insertTemplate(a: Arrangement, template: SceneTemplate, fps: number, opts: { before?: number; text?: string; duration?: number; color?: string; panels?: LayoutRef } = {}): { scene: Scene; text: string | null } {
  const t = SCENE_TEMPLATES[template]
  const before = opts.before ?? (template === 'intro' ? introIndex(a) : a.scenes.length)
  const scene = insertScene(
    a,
    before,
    {
      duration: opts.duration ?? t.duration,
      color: opts.color ?? TEMPLATE_COLOR,
      template,
      inherit: true,
      ...(opts.panels ? { panels: opts.panels } : {}),
      ...(t.fade ? { effects: { sceneTransition: { mode: 'override', value: structuredClone(FADE) } } } : {})
    },
    fps
  )
  const words = opts.text ?? t.text
  if (words === undefined || words === '') return { scene, text: null }
  const texts = a.texts ?? []
  const title = sceneTitle(texts, scene, words, t.label)
  a.texts = [...texts, title]
  return { scene, text: title.id }
}
