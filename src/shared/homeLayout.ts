/** Home customize mode: which Home sections show and in what order. A UI preference per profile (not in the project file). */

export type HomeSectionId = 'continue' | 'create' | 'recent' | 'tools'

export const HOME_SECTIONS: readonly HomeSectionId[] = ['continue', 'create', 'recent', 'tools']

export const HOME_SECTION_LABEL: Record<HomeSectionId, string> = {
  continue: 'Continue',
  create: 'Create',
  recent: 'Recent projects',
  tools: 'Tools'
}

export interface HomeLayout {
  order: HomeSectionId[]
  hidden: HomeSectionId[]
}

export const HOME_PRESETS = {
  default: { label: 'Default', layout: { order: ['continue', 'create', 'recent', 'tools'], hidden: [] } },
  recentFirst: { label: 'Recent first', layout: { order: ['continue', 'recent', 'create', 'tools'], hidden: [] } },
  focused: { label: 'Focused', layout: { order: ['continue', 'create', 'recent', 'tools'], hidden: ['tools'] } }
} as const satisfies Record<string, { label: string; layout: HomeLayout }>

export type HomePresetId = keyof typeof HOME_PRESETS

export const defaultHomeLayout = (): HomeLayout => ({ order: [...HOME_SECTIONS], hidden: [] })

const isSection = (x: unknown): x is HomeSectionId => typeof x === 'string' && (HOME_SECTIONS as readonly string[]).includes(x)

/** Repairs any layout: unknown/duplicate ids dropped, missing sections appended, and at least one section stays visible. */
export function repairHomeLayout(v: unknown): HomeLayout {
  const o = (v && typeof v === 'object' ? v : {}) as { order?: unknown; hidden?: unknown }
  const order: HomeSectionId[] = []
  for (const x of Array.isArray(o.order) ? o.order : []) if (isSection(x) && !order.includes(x)) order.push(x)
  for (const s of HOME_SECTIONS) if (!order.includes(s)) order.push(s)
  const hidden = [...new Set((Array.isArray(o.hidden) ? o.hidden : []).filter(isSection))]
  if (hidden.length >= HOME_SECTIONS.length) return { order, hidden: [] }
  return { order, hidden }
}

/** Reads a stored layout string; bad JSON gives the default layout. */
export function parseHomeLayout(raw: string | null): HomeLayout {
  if (!raw) return defaultHomeLayout()
  try {
    return repairHomeLayout(JSON.parse(raw))
  } catch {
    return defaultHomeLayout()
  }
}

/** Moves a section one place up (-1) or down (+1); at an edge nothing changes. */
export function moveSection(l: HomeLayout, id: HomeSectionId, dir: -1 | 1): HomeLayout {
  const i = l.order.indexOf(id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= l.order.length) return l
  const order = [...l.order]
  ;[order[i], order[j]] = [order[j], order[i]]
  return { ...l, order }
}

/** Shows or hides a section; the last visible section cannot be hidden. */
export function toggleSectionHidden(l: HomeLayout, id: HomeSectionId): HomeLayout {
  if (l.hidden.includes(id)) return { ...l, hidden: l.hidden.filter((h) => h !== id) }
  if (HOME_SECTIONS.length - l.hidden.length <= 1) return l
  return { ...l, hidden: [...l.hidden, id] }
}

export const visibleSections = (l: HomeLayout): HomeSectionId[] => l.order.filter((s) => !l.hidden.includes(s))
