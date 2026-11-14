/**
 * Finding and normalising the keyframe holders of an arrangement. Split out of `keyframes.ts` (no behaviour change) so that
 * the keyframe maths stays a leaf module: it must not import the arrangement model (that kept it, and everything that
 * imports it, inside one large dependency cycle).
 */
import type { Arrangement, Layer, MusicClip, ScenePanel, TextScript, ClipInstance } from './model'
import { cleanKeyframeMap, KF_ALLOWED, type KfHolder, type KfKind, type KfTarget } from './keyframes'

export interface FoundKf {
  holder: KfHolder
  locked: boolean
  /** The scene is kept fixed by the app. */
  fixed: boolean
}

/** The item a target names (null: not there). Works on a project's arrangement or an immer draft of it. */
export function findKfHolder(a: Arrangement, t: KfTarget): FoundKf | null {
  if (t.kind === 'layer') {
    const l = a.layers?.find((x: Layer) => x.id === t.id)
    return l ? { holder: l, locked: !!l.locked, fixed: false } : null
  }
  if (t.kind === 'text') {
    const x = a.texts?.find((s: TextScript) => s.id === t.id)
    return x ? { holder: x, locked: !!x.locked, fixed: false } : null
  }
  if (t.kind === 'music') {
    const m = a.music?.find((s: MusicClip) => s.id === t.id)
    return m ? { holder: m, locked: false, fixed: false } : null
  }
  const scene = a.scenes.find((s) => s.id === t.scene)
  const panel: ScenePanel | undefined = scene?.panels.find((p) => p.id === t.panel)
  if (!scene || !panel) return null
  const fixed = !!scene.card?.owner?.lock.includes('edit')
  if (t.kind === 'panel') return { holder: panel, locked: false, fixed }
  const c: ClipInstance | undefined = panel.clips.find((x) => x.id === t.id)
  return c ? { holder: c, locked: false, fixed } : null
}

/** Cleans every holder's keyframes in an arrangement read from a file; returns the same object when nothing changed. */
export function normalizeKeyframes(a: Arrangement): Arrangement {
  let changed = false
  const fix = <T extends KfHolder>(h: T, kind: KfKind): T => {
    if (!('kf' in h)) return h
    const clean = cleanKeyframeMap(h.kf, KF_ALLOWED[kind])
    if (clean !== undefined && JSON.stringify(clean) === JSON.stringify(h.kf)) return h
    changed = true
    const { kf: _kf, ...rest } = h
    return (clean ? { ...rest, kf: clean } : rest) as T
  }
  const scenes = a.scenes.map((s) => {
    const panels = s.panels.map((p) => {
      const np = fix(p, 'panel')
      const clips = p.clips.some((c) => 'kf' in c) ? p.clips.map((c) => fix(c, 'clip')) : p.clips
      return np === p && clips === p.clips ? p : { ...np, clips }
    })
    return panels.every((p, i) => p === s.panels[i]) ? s : { ...s, panels }
  })
  const layers = a.layers?.some((l) => 'kf' in l) ? a.layers.map((l) => fix(l, 'layer')) : a.layers
  const texts = a.texts?.some((l) => 'kf' in l) ? a.texts.map((l) => fix(l, 'text')) : a.texts
  const music = a.music?.some((l) => 'kf' in l) ? a.music.map((l) => fix(l, 'music')) : a.music
  if (!changed) return a
  return { ...a, scenes, ...(layers ? { layers } : {}), ...(texts ? { texts } : {}), ...(music ? { music } : {}) }
}
