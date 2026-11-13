/** Pure helpers extracted from InspectorShell.tsx (ARCH-complexity-renderer-src-components-InspectorShell-tsx). */
import {
  displayPropertiesMode,
  pickCategory,
  pickTab,
  selectionHeaderLabel,
  type InspectorCategory,
  type InspectorKind,
  type InspectorTabGroup,
  type PropertiesMode,
  type PropertiesStudio
} from '../../../shared/inspector'

export const INSPECTOR_PINNED = '@pinned'

export interface InspectorPresentation {
  mode: PropertiesMode
  viewKind: InspectorKind
  selectionEmpty: boolean
  montage: boolean
}

/** Mode / viewKind / empty-selection presentation (studio switcher or Music kinds). */
export function resolveInspectorPresentation(opts: {
  studio: PropertiesStudio | undefined
  preferred: PropertiesMode
  hasSelection: boolean
  autoSelect: boolean
  kind: InspectorKind
}): InspectorPresentation {
  const mode: PropertiesMode = opts.studio
    ? displayPropertiesMode(opts.preferred, opts.hasSelection, opts.autoSelect)
    : opts.hasSelection
      ? 'selection'
      : 'montage'
  const viewKind: InspectorKind = !opts.studio ? opts.kind : mode === 'montage' ? 'none' : opts.kind
  const selectionEmpty = !!opts.studio && mode === 'selection' && !opts.hasSelection
  return { mode, viewKind, selectionEmpty, montage: mode === 'montage' }
}

/** Header title for Montage / Selection / legacy (no studio) paths. */
export function inspectorTitleText(opts: {
  montage: boolean
  hasSelection: boolean
  kind: InspectorKind
  projectName: string
  headName: string
  selCount: number
}): string {
  if (opts.montage) return `Montage: ${opts.projectName}`
  if (opts.hasSelection) {
    return selectionHeaderLabel(opts.kind, opts.selCount > 1 && opts.kind === 'clip' ? '' : opts.headName, opts.selCount)
  }
  return 'Selection'
}

/** Search field placeholder kind word. */
export function inspectorSearchKind(montage: boolean, kindLabel: string): string {
  return montage ? 'montage' : kindLabel.toLowerCase()
}

/** Overview strip: More tab (clip groups) or General (other kinds), never while searching/empty. */
export function isInspectorOverview(opts: {
  selectionEmpty: boolean
  searching: boolean
  category: string
  hasGroups: boolean
}): boolean {
  if (opts.selectionEmpty || opts.searching) return false
  return opts.hasGroups ? opts.category === 'tab-more' : opts.category === 'general'
}

/** Category/tab strip including optional Pinned. */
export function inspectorTabIds(hasPins: boolean, tabKeys: readonly string[]): string[] {
  return hasPins ? [INSPECTOR_PINNED, ...tabKeys] : [...tabKeys]
}

/** Active category/tab id from saved prefs. */
export function resolveInspectorCategory(opts: {
  savedCategory: string | undefined
  hasPins: boolean
  groups: readonly InspectorTabGroup[] | null
  categories: readonly InspectorCategory[]
  viewKind: InspectorKind
}): string {
  if (opts.savedCategory === INSPECTOR_PINNED && opts.hasPins) return INSPECTOR_PINNED
  if (opts.groups) return pickTab(opts.savedCategory, opts.groups)
  return pickCategory(opts.savedCategory, opts.categories, opts.viewKind)
}

/** Section ids for a tab/category (Pinned filters prefs pins against available). */
export function sectionIdsForCategory(opts: {
  cat: string
  pins: readonly string[]
  availableHas: (id: string) => boolean
  groupCategories: readonly InspectorCategory[] | null
  sectionsOf: (category: InspectorCategory) => readonly string[]
}): string[] {
  if (opts.cat === INSPECTOR_PINNED) return opts.pins.filter((p) => opts.availableHas(p))
  const cats = opts.groupCategories ?? [opts.cat as InspectorCategory]
  return cats.flatMap((c) => opts.sectionsOf(c)).filter((s) => opts.availableHas(s))
}

/** Tab label including the Pinned star. */
export function inspectorTabLabel(opts: {
  id: string
  groupLabel: string | undefined
  categoryLabel: string
}): string {
  if (opts.id === INSPECTOR_PINNED) return '★ Pinned'
  return opts.groupLabel ?? opts.categoryLabel
}

export type InspectorPanelKeyAction = 'montage' | 'selection' | null

/** Ctrl/Cmd+1/2 Properties mode (studio only; no alt/shift). */
export function inspectorPanelKeyAction(opts: {
  studio: boolean
  ctrlOrMeta: boolean
  alt: boolean
  shift: boolean
  key: string
}): InspectorPanelKeyAction {
  if (!opts.studio || !opts.ctrlOrMeta || opts.alt || opts.shift) return null
  if (opts.key === '1') return 'montage'
  if (opts.key === '2') return 'selection'
  return null
}

export type InspectorRevealMode = 'selection' | 'montage' | null

/** INSPECTOR_SHOW reveal: Selection if something is selected, else Montage for project-only sections. */
export function inspectorRevealMode(opts: {
  studio: boolean
  hasSelection: boolean
  projectOnly: boolean
}): InspectorRevealMode {
  if (!opts.studio) return null
  if (opts.hasSelection) return 'selection'
  if (opts.projectOnly) return 'montage'
  return null
}

/** Title chrome path when a studio is set (selection+headCard vs default title). */
export function inspectorStudioTitlePath(opts: {
  mode: PropertiesMode
  hasSelection: boolean
  hasHeadCard: boolean
}): 'selection-card' | 'title' {
  return opts.mode === 'selection' && opts.hasSelection && opts.hasHeadCard ? 'selection-card' : 'title'
}
