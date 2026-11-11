/**
 * Selection-aware Inspector framework (UI-7a). Pure and presentation-only: which categories apply to what is selected,
 * which existing sections each category shows, property search, and the view state kept per profile.
 * No setting logic lives here; sections keep their own controls, commands and undo.
 *
 * The selection-kind -> categories resolver is a registry, so later releases register audio clip, MIDI note, track,
 * instrument, bus, plugin parameter, automation and routing kinds without changing the framework.
 */

/** A category id. The built-in ones are listed below; later releases may register more. */
export type InspectorCategory = string

export const BUILTIN_CATEGORIES: readonly { id: InspectorCategory; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'transform', label: 'Transform' },
  { id: 'timing', label: 'Media & Timing' },
  { id: 'layout', label: 'Layout' },
  { id: 'effects', label: 'Effects' },
  { id: 'color', label: 'Color' },
  { id: 'audio', label: 'Audio' },
  { id: 'text', label: 'Text' },
  { id: 'background', label: 'Background' },
  { id: 'export', label: 'Export' }
]

/** What is selected: a kind (open set of strings) and, for the host, anything else it wants to carry. */
export type InspectorKind = string

export interface KindDef {
  label: string
  /** In display order. */
  categories: readonly InspectorCategory[]
}

/** The built-in kinds. Music kinds are NOT here: they register themselves when their screens exist. */
const BUILTIN_KINDS: Readonly<Record<string, KindDef>> = {
  // Every kind ends with the remaining categories, so no existing control becomes unreachable for any selection (UI-7b).
  // A clip's own controls (title, length, flip, filter, transition, crop) are in Effects, so it comes first (UI-7d).
  clip: { label: 'Clip', categories: ['general', 'effects', 'transform', 'timing', 'color', 'audio', 'layout', 'background', 'text', 'export'] },
  panel: { label: 'Panel', categories: ['general', 'layout', 'background', 'effects', 'audio', 'timing', 'text', 'export'] },
  scene: { label: 'Scene', categories: ['general', 'layout', 'timing', 'background', 'effects', 'audio', 'text', 'export'] },
  text: { label: 'Text', categories: ['general', 'transform', 'text', 'effects', 'color', 'layout', 'timing', 'background', 'audio', 'export'] },
  audio: { label: 'Audio', categories: ['general', 'timing', 'audio', 'layout', 'effects', 'background', 'text', 'export'] },
  background: { label: 'Background layer', categories: ['general', 'background', 'effects', 'color', 'layout', 'timing', 'text', 'audio', 'export'] },
  overlay: { label: 'Overlay', categories: ['general', 'background', 'transform', 'effects', 'color', 'timing', 'layout', 'text', 'audio', 'export'] },
  library: { label: 'Library item', categories: ['general', 'timing', 'effects', 'audio', 'layout', 'background', 'text', 'export'] },
  none: { label: 'Project', categories: ['general', 'layout', 'timing', 'text', 'background', 'effects', 'audio', 'export'] }
}

/** Existing Properties sections each built-in category shows (the sections' controls stay where they are). */
const BUILTIN_SECTIONS: Readonly<Record<string, readonly string[]>> = {
  // ED-NOTES: the project notes are reachable whatever is selected.
  general: ['notes'],
  effects: ['clips', 'effects'],
  layout: ['layout'],
  // UI-3: `mediaItem` holds the per-item filter and length that left the Library cards.
  timing: ['mediaItem', 'lengths'],
  audio: ['sound'],
  text: ['text'],
  background: ['layers'],
  // UI-8: the controls (`output`, `batch`) live in the Export step and dialog; the Inspector keeps a summary and a link.
  export: ['exportSummary']
}

/** Sections that moved out of the Inspector to the Export step / dialog (UI-8). Still sections of their own, never removed. */
export const MOVED_TO_EXPORT: readonly string[] = ['output', 'batch']

/** Words that find a section besides its title and summary. */
export const SECTION_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  clips: ['filter', 'transition', 'overlay', 'flip', 'crop', 'eq', 'title', 'selected clips'],
  layers: ['overlay', 'background', 'blend', 'opacity', 'mask'],
  text: ['title', 'caption', 'font', 'subtitle'],
  layout: ['panels', 'grid', 'split', 'gap', 'framing', 'fit', 'fill'],
  effects: ['filter', 'transition', 'background', 'montage-wide'],
  sound: ['volume', 'gain', 'eq', 'music', 'loudness', 'mute'],
  mediaItem: ['filter', 'length', 'duration', 'seconds', 'library', 'photo', 'video', 'selected media'],
  lengths: ['duration', 'time', 'seconds', 'speed'],
  notes: ['notes', 'planning', 'production', 'todo', 'memo', 'script'],
  output: ['export', 'resolution', 'frame rate', 'fps', 'codec', 'format'],
  batch: ['several videos', 'variations', 'many'],
  exportSummary: ['export', 'size', 'resolution', 'frame rate', 'fps', 'quality', 'codec', 'format', 'several videos', 'videos to make']
}

export interface InspectorRegistry {
  registerKind(kind: InspectorKind, def: KindDef): void
  /** Adds a section id to a category (creating the category label when it is new). */
  registerSection(category: InspectorCategory, section: string, label?: string): void
  /** Categories for a selection kind; an unknown kind shows what no selection shows. */
  categoriesFor(kind: InspectorKind): InspectorCategory[]
  /** Section ids a category shows. */
  sectionsOf(category: InspectorCategory): string[]
  labelOf(category: InspectorCategory): string
  kindLabel(kind: InspectorKind): string
  kinds(): InspectorKind[]
  /**
   * The categories to show: the kind's, minus those with nothing to show among `available` section ids.
   * `general` always stays (the overview card), so there is never an empty list.
   */
  applicable(kind: InspectorKind, available: ReadonlySet<string>): InspectorCategory[]
}

export function createInspectorRegistry(): InspectorRegistry {
  const kinds = new Map<string, KindDef>(Object.entries(BUILTIN_KINDS))
  const sections = new Map<string, string[]>(Object.entries(BUILTIN_SECTIONS).map(([k, v]) => [k, [...v]]))
  const labels = new Map<string, string>(BUILTIN_CATEGORIES.map((c) => [c.id, c.label]))
  const reg: InspectorRegistry = {
    registerKind(kind, def) {
      kinds.set(kind, { label: def.label, categories: [...new Set(def.categories)] })
    },
    registerSection(category, section, label) {
      const list = sections.get(category) ?? []
      if (!list.includes(section)) list.push(section)
      sections.set(category, list)
      if (label && !labels.has(category)) labels.set(category, label)
      else if (!labels.has(category)) labels.set(category, category)
    },
    categoriesFor: (kind) => [...(kinds.get(kind) ?? kinds.get('none')!).categories],
    sectionsOf: (category) => [...(sections.get(category) ?? [])],
    labelOf: (category) => labels.get(category) ?? category,
    kindLabel: (kind) => (kinds.get(kind) ?? kinds.get('none')!).label,
    kinds: () => [...kinds.keys()],
    applicable(kind, available) {
      return reg.categoriesFor(kind).filter((c) => c === 'general' || reg.sectionsOf(c).some((s) => available.has(s)))
    }
  }
  return reg
}

/** The registry the app uses; later releases register into it. */
export const inspectorRegistry: InspectorRegistry = createInspectorRegistry()

/** What the timeline selection means for the Inspector: clips selected -> `clip`, otherwise the project. */
export const kindOfSelection = (clipKeys: number): InspectorKind => (clipKeys > 0 ? 'clip' : 'none')

/** Which kinds currently have something selected (true = yes). */
export type KindSignals = Readonly<Partial<Record<InspectorKind, boolean>>>

/** Used when several kinds are active and no recency is known: the more specific thing wins. */
export const KIND_PRIORITY: readonly InspectorKind[] = ['clip', 'audio', 'text', 'overlay', 'background', 'panel', 'scene', 'library']

/**
 * The kind the Inspector shows: the most recently activated kind that is still active (`recent`, oldest first),
 * else the first active in KIND_PRIORITY, else `none` (the project).
 */
export function pickKind(active: KindSignals, recent: readonly InspectorKind[] = []): InspectorKind {
  for (let i = recent.length - 1; i >= 0; i--) if (active[recent[i]!]) return recent[i]!
  return KIND_PRIORITY.find((k) => active[k]) ?? 'none'
}

/** Records which signals just became active (appended last, once each), for pickKind's `recent`. */
export function noteRecent(recent: readonly InspectorKind[], prev: KindSignals, next: KindSignals): InspectorKind[] {
  let out = recent.filter((k) => next[k])
  for (const k of KIND_PRIORITY) if (next[k] && !prev[k]) out = [...out.filter((x) => x !== k), k]
  return out
}

// ----- search -----

export interface SearchEntry {
  id: string
  title: string
  summary?: string
  keywords?: readonly string[]
}

/** Entries whose title, summary or keywords contain every word of the query (case-insensitive). Empty query: all, in order. */
export function searchEntries<T extends SearchEntry>(query: string, entries: readonly T[]): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...entries]
  return entries.filter((e) => {
    const hay = [e.title, e.summary ?? '', ...(e.keywords ?? [])].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

// ----- view state, per profile -----

/** Montage = whole-video properties; Selection = the selected clip/panel/overlay/… (UX-properties-montage-vs-selection-tabs). */
export type PropertiesMode = 'montage' | 'selection'

/** Studios that show the Montage | Selection Properties switcher (Video + Music Video). */
export type PropertiesStudio = 'video' | 'combined'

export interface InspectorPrefs {
  /** Section id -> expanded. Missing ids use the section's default. */
  open: Record<string, boolean>
  /** Pinned (favourite) section ids, in the order pinned. */
  pins: string[]
  /** The category last shown. */
  category?: string
  /** The property search text. */
  search: string
  /** Scroll offset of the body, by category ('' while searching or in the pinned view). */
  scroll: Record<string, number>
  /**
   * Last mode the user chose in the Properties switcher, per Video / Music Video studio.
   * Selecting a clip can temporarily show Selection without changing this; Esc/deselect restores it.
   */
  modeByStudio?: Partial<Record<PropertiesStudio, PropertiesMode>>
}

export const DEFAULT_INSPECTOR: InspectorPrefs = { open: {}, pins: [], search: '', scroll: {} }

const MAX_ID = 64
const idOk = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= MAX_ID
const MODE_OK = new Set<PropertiesMode>(['montage', 'selection'])
const STUDIO_OK = new Set<PropertiesStudio>(['video', 'combined'])

/** Saved state read defensively (the file may be old, edited or damaged). */
export function normalizeInspector(saved: unknown): InspectorPrefs {
  const o = saved && typeof saved === 'object' ? (saved as Record<string, unknown>) : {}
  const open: Record<string, boolean> = {}
  if (o['open'] && typeof o['open'] === 'object')
    for (const [k, v] of Object.entries(o['open']).slice(0, 100)) if (idOk(k) && typeof v === 'boolean') open[k] = v
  const pins = Array.isArray(o['pins']) ? [...new Set(o['pins'].filter(idOk))].slice(0, 50) : []
  const scroll: Record<string, number> = {}
  if (o['scroll'] && typeof o['scroll'] === 'object')
    for (const [k, v] of Object.entries(o['scroll']).slice(0, 40)) if (k.length <= MAX_ID && typeof v === 'number' && Number.isFinite(v) && v >= 0) scroll[k] = Math.min(1e6, Math.round(v))
  const modeByStudio: Partial<Record<PropertiesStudio, PropertiesMode>> = {}
  if (o['modeByStudio'] && typeof o['modeByStudio'] === 'object') {
    for (const [k, v] of Object.entries(o['modeByStudio'] as Record<string, unknown>)) {
      if (STUDIO_OK.has(k as PropertiesStudio) && typeof v === 'string' && MODE_OK.has(v as PropertiesMode)) modeByStudio[k as PropertiesStudio] = v as PropertiesMode
    }
  }
  return {
    open,
    pins,
    ...(idOk(o['category']) ? { category: o['category'] } : {}),
    search: typeof o['search'] === 'string' ? o['search'].slice(0, 120) : '',
    scroll,
    ...(Object.keys(modeByStudio).length ? { modeByStudio } : {})
  }
}

/** Last explicit Montage | Selection choice for a studio (default Montage). */
export const preferredPropertiesMode = (prefs: InspectorPrefs, studio: PropertiesStudio): PropertiesMode =>
  prefs.modeByStudio?.[studio] === 'selection' ? 'selection' : 'montage'

/** Persist the user's switcher choice for one studio. */
export function setPreferredPropertiesMode(prefs: InspectorPrefs, studio: PropertiesStudio, mode: PropertiesMode): InspectorPrefs {
  return { ...prefs, modeByStudio: { ...prefs.modeByStudio, [studio]: mode } }
}

/**
 * Which Properties body to show.
 * - Selecting something auto-forces Selection (`autoSelect`) until deselect or the user picks Montage.
 * - Empty timeline clicks do not force a switch: with nothing selected, the preferred mode wins (Selection empty or Montage).
 */
export function displayPropertiesMode(preferred: PropertiesMode, hasSelection: boolean, autoSelect: boolean): PropertiesMode {
  if (hasSelection && autoSelect) return 'selection'
  if (hasSelection) return preferred
  return preferred
}

/** Header label for the Selection mode (e.g. "Clip: intro.mp4", "3 clips", "Panel: Left"). */
export function selectionHeaderLabel(kind: InspectorKind, name: string, count: number): string {
  if (kind === 'clip' && count > 1) return `${count} clips`
  const label = inspectorRegistry.kindLabel(kind)
  if (kind === 'none' || !name) return label
  if (kind === 'clip') return `Clip: ${name}`
  return `${label}: ${name}`
}

export const togglePin = (pins: readonly string[], id: string): string[] => (pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id])

/**
 * The category to show: the saved one if it still applies, else (nothing chosen yet) Effects for a selected clip, which holds the clip's
 * own controls (UX-video-efficiency-reduce-b), else the first. Once the user picks any tab it is saved and wins.
 */
export const pickCategory = (saved: string | undefined, applicable: readonly InspectorCategory[], kind?: InspectorKind): InspectorCategory =>
  saved && applicable.includes(saved) ? saved : kind === 'clip' && applicable.includes('effects') ? 'effects' : (applicable[0] ?? 'general')

export interface InspectorTabGroup {
  id: string
  label: string
  /** Applicable categories this tab shows, in order. */
  categories: InspectorCategory[]
}

/** UX-video-inspector-tabs: a clip's categories regrouped into the VideoEditor tabs. Regroup only; nothing is hidden. */
const CLIP_TAB_DEFS: readonly { id: string; label: string; categories: readonly InspectorCategory[] }[] = [
  { id: 'tab-video', label: 'Video', categories: ['effects', 'transform', 'layout'] },
  { id: 'tab-audio', label: 'Audio', categories: ['audio'] },
  { id: 'tab-color', label: 'Colour', categories: ['color'] },
  { id: 'tab-speed', label: 'Speed', categories: ['timing'] }
]
const MORE_TAB = 'tab-more'

/**
 * Tabs for a selected clip (Video / Audio / Colour / Speed / More); null for every other kind (they keep one tab per category).
 * Every applicable category lands in exactly one tab: those not named above (General, Text, Background, Export, registered ones) go to More.
 * A tab with no applicable category is left out.
 */
export function clipTabGroups(kind: InspectorKind, applicable: readonly InspectorCategory[]): InspectorTabGroup[] | null {
  if (kind !== 'clip') return null
  const named = new Set(CLIP_TAB_DEFS.flatMap((g) => g.categories))
  const groups = CLIP_TAB_DEFS.map((g) => ({ id: g.id, label: g.label, categories: g.categories.filter((c) => applicable.includes(c)) }))
  groups.push({ id: MORE_TAB, label: 'More', categories: applicable.filter((c) => !named.has(c)) })
  return groups.filter((g) => g.categories.length > 0)
}

/** The tab to show: a saved tab id, or the tab holding a saved category, else Video (the clip's own controls). */
export function pickTab(saved: string | undefined, groups: readonly InspectorTabGroup[]): string {
  const hit = groups.find((g) => g.id === saved) ?? groups.find((g) => saved !== undefined && g.categories.includes(saved))
  return (hit ?? groups.find((g) => g.id === 'tab-video') ?? groups[0])?.id ?? MORE_TAB
}

/** "Reset view": forgets open sections, pins, search and scroll (never any project setting). */
export const resetInspectorView = (): InspectorPrefs => ({ ...DEFAULT_INSPECTOR, open: {}, pins: [], scroll: {} })
