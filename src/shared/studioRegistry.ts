/**
 * Studio registry (ADR-001 §3, G1 D2(a)): the B2 vertical slice. Studio descriptors and layout templates registered on the
 * framework envelope (`studioFramework/registration.ts`). Only Music Video ('combined') registers a descriptor; Video and
 * Music keep their own code paths until B3 (G2), so `studioDescriptor('video' | 'music')` is undefined and callers fall back
 * to today's constants.
 *
 * Every value here equals what the Music Video bar and AdvancedView used before B2; `test/studioRegistry.test.ts` pins that
 * (bar fit at every width against a frozen copy of the pre-B2 algorithm, region limits, titles and default panels). Pure:
 * no React, no Electron, no I/O. Nothing here is persisted (D4(a): no layout format change).
 */
import { CENTER_MIN, type LayoutRegion } from './advancedLayout'
import { createRegistry, type ValidationError } from './studioFramework/registration'
import { ADVANCED_GRID, type LayoutTemplate, type LayoutTemplateId, type RegionSpec } from './studioFramework/layout'
import type { StudioBarSlots, StudioDescriptor } from './studioFramework/studio'
import { DEFAULT_ADVANCED_LAYOUT } from './types'
import { MODE_LABEL, STUDIO_ACCENT } from './workspaceMode'
import type { PanelId } from './workspace'

export type { StudioDescriptor, StudioBarSlots }

/** Studio-bar items that can give way as the bar narrows (`headerLayout.studioBarLayout`). */
export const BAR_HIDE_ITEMS = ['mode', 'bars', 'timecode', 'transport', 'search', 'assistant', 'estimate'] as const
export type BarHideItem = (typeof BAR_HIDE_ITEMS)[number]

/** Studio-specific checks on top of the envelope. */
export function validateStudio(s: StudioDescriptor): ValidationError[] {
  const out: ValidationError[] = []
  const bad = (field: string, problem: string): void => {
    out.push({ id: s.id, field, problem })
  }
  if (typeof s.label !== 'string' || !s.label.trim()) bad('label', 'must not be empty')
  if (!s.accent || typeof s.accent.from !== 'string' || typeof s.accent.to !== 'string' || !/^var\(--/.test(s.accent.from) || !/^var\(--/.test(s.accent.to)) {
    bad('accent', 'must be design-token references (var(--…))')
  }
  if (!layoutTemplate(s.layoutTemplate)) bad('layoutTemplate', `unknown template ${String(s.layoutTemplate)}`)
  if (!['preview', 'audio', 'linked'].includes(s.transport)) bad('transport', "must be 'preview', 'audio' or 'linked'")
  const b = s.bar
  if (!b || !['project-name', 'none'].includes(b.identity)) bad('bar.identity', "must be 'project-name' or 'none'")
  else {
    if (!b.centre || !['pages', 'transport', 'none'].includes(b.centre.kind)) bad('bar.centre', "kind must be 'pages', 'transport' or 'none'")
    if (!Array.isArray(b.actions) || b.actions.length === 0) bad('bar.actions', 'needs at least the primary action')
    const hide = b.hideOrder as readonly string[]
    if (!Array.isArray(hide) || hide.some((h) => !(BAR_HIDE_ITEMS as readonly string[]).includes(h)) || new Set(hide).size !== hide.length) {
      bad('bar.hideOrder', `must be unique items of ${BAR_HIDE_ITEMS.join(', ')}`)
    }
  }
  return out
}

// ---- layout templates ------------------------------------------------------------------------------------------

/** The Advanced view grid regions, as AdvancedView's LIMITS/TITLES/REGION_PANEL and DEFAULT_ADVANCED_LAYOUT had them. */
const ADVANCED_GRID_REGIONS: readonly RegionSpec[] = [
  { id: 'left', min: 240, max: 900, default: DEFAULT_ADVANCED_LAYOUT.left, foldable: true, title: 'Library' },
  { id: 'center', min: CENTER_MIN, max: Number.POSITIVE_INFINITY, default: 0, foldable: false, title: 'Preview' },
  { id: 'right', min: 260, max: 700, default: DEFAULT_ADVANCED_LAYOUT.right, foldable: true, title: 'Properties' },
  { id: 'bottom', min: 90, max: 600, default: DEFAULT_ADVANCED_LAYOUT.bottom, foldable: true, title: 'Timeline' }
]

const TEMPLATES: ReadonlyMap<LayoutTemplateId, LayoutTemplate> = new Map([
  [
    ADVANCED_GRID,
    Object.freeze({
      id: ADVANCED_GRID,
      regions: Object.freeze(ADVANCED_GRID_REGIONS.map((r) => Object.freeze({ ...r }))),
      defaultPanels: Object.freeze({ left: ['library'], center: ['preview'], right: ['properties'], bottom: ['timeline'] })
    })
  ]
])

export const layoutTemplate = (id: LayoutTemplateId): LayoutTemplate | undefined => TEMPLATES.get(id)

/** One foldable side region of a template, ready for a view: limits, default size, title and its (whole-region) panel. */
export interface GridRegion {
  min: number
  max: number
  default: number
  title: string
  panel: PanelId | undefined
}
export type GridRegions = Readonly<Record<Exclude<LayoutRegion, 'center'>, GridRegion>>

/** The side regions (left/right/bottom) of a template, or undefined if it lacks one. */
export function gridRegions(id: LayoutTemplateId): GridRegions | undefined {
  const t = layoutTemplate(id)
  if (!t) return undefined
  const out: Partial<Record<'left' | 'right' | 'bottom', GridRegion>> = {}
  for (const side of ['left', 'right', 'bottom'] as const) {
    const r = t.regions.find((x) => x.id === side)
    if (!r) return undefined
    const panel = t.defaultPanels[side]?.[0] as PanelId | undefined
    out[side] = Object.freeze({ min: r.min, max: r.max, default: r.default, title: r.title ?? panel ?? side, panel })
  }
  return Object.freeze(out as Record<'left' | 'right' | 'bottom', GridRegion>)
}

// ---- studios -----------------------------------------------------------------------------------------------------

const registry = createRegistry<StudioDescriptor>(validateStudio)

/** Registers a studio (frozen copy). Empty array = registered; an invalid entry or an existing id is refused. */
export function registerStudio(s: StudioDescriptor): ValidationError[] {
  const bar = Object.freeze({ ...s.bar, status: Object.freeze([...s.bar.status]), actions: Object.freeze([...s.bar.actions]), hideOrder: Object.freeze([...s.bar.hideOrder]) })
  return registry.register({ ...s, accent: Object.freeze({ ...s.accent }), bar, accepts: Object.freeze([...s.accepts]), emptyActions: Object.freeze([...s.emptyActions]) })
}

/**
 * Music Video ('combined'): the studio bar as `HeaderMontageStudioBar` drew it for 'combined' before B2: project name, the
 * linked transport slot in the centre, jobs + estimate, one "Export video" (`file.export`), and items giving way in the
 * order `studioBarLayout` used (Quick|Advanced, timecode, full transport → Play/Stop, AI, estimate below 1024 px).
 */
const MUSIC_VIDEO: StudioDescriptor = {
  id: 'combined',
  version: 1,
  availability: { studios: ['combined'], flags: ['musicStudio'] },
  label: MODE_LABEL.combined,
  accent: STUDIO_ACCENT.combined,
  layoutTemplate: ADVANCED_GRID,
  bar: {
    identity: 'project-name',
    centre: { kind: 'transport' },
    status: ['jobs', 'estimate'],
    actions: ['file.export'],
    // 'bars' (BAR|BEAT|TICK, song only; FIX-ARCH-B2) gives way right after Quick|Advanced, before the timecode. Export,
    // More and AI never give way off-screen. Song-loaded fit may prefer AI→More before TIMECODE (see studioBarLayout).
    hideOrder: ['mode', 'bars', 'timecode', 'transport', 'search', 'assistant', 'estimate']
  },
  transport: 'linked',
  accepts: ['image', 'gif', 'video', 'audio', 'midi'],
  // What workspaceView offers today (it drops ADD_ACTIONS whose command isn't registered, e.g. music.addMidi).
  emptyActions: ['media.importFiles', 'media.importFolder', 'music.addAudio']
}

{
  const errs = registerStudio(MUSIC_VIDEO)
  if (errs.length) throw new Error(`built-in studio combined: ${errs.map((e) => `${e.field} ${e.problem}`).join('; ')}`)
}

/** The registered descriptor of a studio; undefined for studios still on their own code path (Video, Music until B3). */
export const studioDescriptor = (id: string): StudioDescriptor | undefined => registry.get(id)

export const allStudios = (): StudioDescriptor[] => registry.list()

/** Re-validates every registered studio (unit test). */
export const validateStudios = (): ValidationError[] => registry.validateAll()
