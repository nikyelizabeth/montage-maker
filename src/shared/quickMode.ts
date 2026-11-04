import type { LayoutRef } from './montage/model'
import { DEFAULT_RENDER_SETTINGS, type RenderSettings } from './types'

/** Quick mode (UI-9): the five steps, simple looks and the "would this overwrite my settings?" check. Pure: it never touches a project. */

export interface QuickStepDef {
  n: number
  id: 'media' | 'layout' | 'music' | 'preview' | 'export'
  label: string
  /** The montageSections id whose summary/warnings the step shows. */
  section: string
  /** Plain-language help shown at the top of the step. */
  help: string
  /** The recommended default, stated in words. */
  recommended: string
}

export const QUICK_STEPS: QuickStepDef[] = [
  { n: 1, id: 'media', label: 'Add media', section: 'media', help: 'Add the photos, GIFs and videos you want. Drag to put them in order.', recommended: 'Recommended: add everything now; you can reorder later.' },
  { n: 2, id: 'layout', label: 'Layout and timing', section: 'layout', help: 'Choose how many pictures share the screen and how long each one stays.', recommended: 'Recommended: a 2 × 2 grid with 3 seconds per photo.' },
  { n: 3, id: 'music', label: 'Music and style', section: 'music', help: 'Add songs, and choose whether the video follows the pictures or the music.', recommended: 'Recommended: the video follows the media and the music fades out at the end.' },
  { n: 4, id: 'preview', label: 'Preview', section: 'overview', help: 'Watch the montage as it will be exported. Go back to any step to change something.', recommended: 'Recommended: play it once before you export.' },
  { n: 5, id: 'export', label: 'Export', section: 'output', help: 'Choose the picture size and quality, then save the video.', recommended: 'Recommended: 1920 × 1080, 30 fps, Standard quality.' }
]

export interface StepInput {
  mediaCount: number
  audioCount: number
  /** Warnings per step id (from montageSections). */
  warnings: Partial<Record<QuickStepDef['id'], string[]>>
  /** Steps the user has opened at least once. */
  visited: number[]
}

export type StepState = 'todo' | 'done' | 'warning'

/** Completion/warning state of each step. Step 1 is done with media, step 3 with music or after a visit (music is optional). */
export function stepStates(i: StepInput): Record<number, StepState> {
  const out: Record<number, StepState> = {}
  for (const s of QUICK_STEPS) {
    const warn = (i.warnings[s.id]?.length ?? 0) > 0
    let done = false
    if (s.id === 'media') done = i.mediaCount > 0
    else if (s.id === 'layout') done = i.mediaCount > 0 && i.visited.includes(2)
    else if (s.id === 'music') done = i.audioCount > 0 || i.visited.includes(3)
    else if (s.id === 'preview') done = i.mediaCount > 0 && i.visited.includes(4)
    out[s.n] = warn ? 'warning' : done ? 'done' : 'todo'
  }
  if (i.mediaCount === 0) out[1] = 'warning'
  return out
}

export interface QuickLook {
  id: string
  label: string
  blurb: string
  recommended?: boolean
  /** Thumbnail shape (shown with LayoutThumb). */
  layout: LayoutRef
  patch: Partial<RenderSettings>
}

const grid = (cols: number, rows: number): LayoutRef => ({ kind: 'grid', cols, rows })

/** Simple looks: a layout, framing and item length in one click. Applied through the usual settings change (one undo step). */
export const QUICK_LOOKS: QuickLook[] = [
  {
    id: 'grid',
    label: 'Grid collage',
    blurb: 'Four pictures at a time, 3 seconds each.',
    recommended: true,
    layout: grid(2, 2),
    patch: { template: grid(2, 2), layout: 4, autoLayout: null, fitMode: 'contain', photoDuration: 3 }
  },
  {
    id: 'single',
    label: 'One at a time',
    blurb: 'A full-screen slideshow, 4 seconds per photo.',
    layout: grid(1, 1),
    patch: { template: grid(1, 1), layout: 1, autoLayout: null, fitMode: 'contain', photoDuration: 4 }
  },
  {
    id: 'pair',
    label: 'Side by side',
    blurb: 'Two pictures, filled to the edges.',
    layout: grid(2, 1),
    patch: { template: grid(2, 1), layout: 2, autoLayout: null, fitMode: 'cover', photoDuration: 3 }
  },
  {
    id: 'fast',
    label: 'Fast mosaic',
    blurb: 'Six small pictures, 2 seconds each.',
    layout: grid(3, 2),
    patch: { template: grid(3, 2), layout: 6, autoLayout: null, fitMode: 'cover', photoDuration: 2 }
  }
]

export interface LookChange {
  key: keyof RenderSettings
  label: string
  from: string
  to: string
}

const LABELS: Partial<Record<keyof RenderSettings, string>> = {
  template: 'Layout',
  layout: 'Panel count',
  autoLayout: 'Automatic scenes',
  fitMode: 'Framing',
  photoDuration: 'Photo length'
}

const show = (k: keyof RenderSettings, v: unknown): string => {
  if (k === 'template') {
    const t = v as LayoutRef | null | undefined
    return t ? (t.kind === 'grid' ? `${t.cols} × ${t.rows}` : 'custom layout') : 'original grid'
  }
  if (k === 'autoLayout') return (v as { enabled?: boolean } | null | undefined)?.enabled ? 'on' : 'off'
  if (k === 'photoDuration') return `${v} s`
  return String(v)
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** What applying a look would change. */
export function lookChanges(s: RenderSettings, look: QuickLook): LookChange[] {
  const out: LookChange[] = []
  for (const k of Object.keys(look.patch) as (keyof RenderSettings)[]) {
    if (k === 'layout' && 'template' in look.patch) continue // implied by the layout
    const cur = k === 'autoLayout' ? (s.autoLayout?.enabled ? s.autoLayout : null) : s[k]
    const next = look.patch[k]
    if (!same(cur, next)) out.push({ key: k, label: LABELS[k] ?? k, from: show(k, cur), to: show(k, next) })
  }
  return out
}

/**
 * Settings the user set themselves that a look would replace: those that differ from the defaults and from the look.
 * A look that only changes untouched defaults applies at once; otherwise Quick asks first ("Keep my settings" is the default).
 */
export function overwrites(s: RenderSettings, look: QuickLook): LookChange[] {
  const d = DEFAULT_RENDER_SETTINGS
  return lookChanges(s, look).filter((c) => {
    if (c.key === 'autoLayout') return !!s.autoLayout?.enabled
    if (c.key === 'template') return !same(s.template, d.template) || (s.layout !== d.layout && !s.template)
    return !same(s[c.key], d[c.key])
  })
}

/** The look whose layout and framing the project currently has, if any. */
export function currentLook(s: RenderSettings): QuickLook | undefined {
  return QUICK_LOOKS.find((l) => lookChanges(s, l).length === 0)
}
