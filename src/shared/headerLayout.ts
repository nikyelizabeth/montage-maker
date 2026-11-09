/**
 * Header layout (UI plan 2.3, H5). Pure: given the window width and what is shown, decide what fits on which row.
 * Replaces the measure-after-every-render logic of the old TopBar. Item widths come from the static table below
 * (CSS px at zoom 1) plus the two measured values the caller passes (project name, contextual tools).
 *
 *   row 1  brand, menus (full bar, or one compact "Menu" button when they cannot fit), project name + status, Lock
 *   row 2  workspace tabs, contextual tools, then Undo/Redo, Quick|Advanced, estimate, Export, Assistant
 *   row 3  only when the contextual tools do not fit beside the tabs: they move there instead of hiding
 *
 * Never more than 3 rows. What cannot fit even then goes into the "More" menu (`overflow`), last resort.
 */
import type { EditorMode } from './types'

export type HeaderWorkspace = 'home' | 'montage' | 'library' | 'convert' | 'split' | 'jobs' | 'browser'
export type RightItem = 'undo' | 'mode' | 'estimate' | 'export' | 'assistant'

/** Static widths in CSS px at zoom 1 (labels as drawn by Header.tsx). */
export const HEADER_WIDTHS = {
  padding: 24,
  gap: 8,
  brand: 128,
  devBadge: 36,
  menuButton: 54,
  compactMenu: 64,
  nameMin: 90,
  lock: 76,
  /** The "Search commands, Ctrl K" button in row 1. */
  search: 112,
  /** Workspace switcher (Video | Music | Combined), full segmented control or one dropdown button. */
  studio: { full: 214, menu: 104 } as Record<'full' | 'menu', number>,
  tabs: 504,
  tabsWidth: { full: 504, compact: 408, menu: 120 } as Record<'full' | 'compact' | 'menu', number>,
  divider: 17,
  more: 40,
  right: { undo: 64, mode: 152, estimate: 150, export: 72, assistant: 88 } as Record<RightItem, number>
} as const

/** Width of a contextual tool button (icon + label, 12 px text, padding 8) in CSS px at zoom 1; an estimate, the real one is not measured per render. */
export function toolButtonWidth(label: string): number {
  return 34 + Math.ceil(label.length * 7)
}

/** The order the right cluster gives way, first to go first. Undo/Redo and Export are essential and never move. */
export const RIGHT_HIDE_ORDER: readonly RightItem[] = ['estimate', 'mode', 'assistant']

export interface ToolWidth {
  id: string
  width: number
  /** Width with the icon only (labels dropped); when set the layout tries this before moving tools to row 3. */
  compact?: number
}

/** Icon-only tool button width (16 px icon + padding). */
export const TOOL_ICON_WIDTH = 30

export interface HeaderLayoutInput {
  width: number
  workspace: HeaderWorkspace
  mode: EditorMode
  /** Number of top-level menus drawn (after hiding empty ones). */
  menus: number
  dev: boolean
  assistant: boolean
  /** Measured width of the project name button + status text (0 = use the minimum). */
  nameWidth: number
  /** Room the OS caption buttons take at the right of row 1 (0 when the window has the native frame). */
  reserveRight: number
  /** Contextual tool buttons in toolbar order with their measured widths (H8 fills this; empty until then). */
  tools: readonly ToolWidth[]
  /** The Video | Music | Combined switcher is drawn on row 1 (SH-2). Unset: not drawn. */
  studioSwitch?: boolean
}

export interface HeaderLayout {
  rows: 2 | 3
  menu: 'full' | 'compact'
  /** Top-level menus drawn in the bar when `menu` is 'full'; when fewer than all, the rest are in a trailing "…" menu. */
  menusShown: number
  /** The workspace switcher: the segmented control, one dropdown, or absent. */
  studio: 'full' | 'menu' | 'none'
  /** Workspace tabs: normal, tight padding, or one "Workspace" dropdown. */
  tabs: 'full' | 'compact' | 'menu'
  showName: boolean
  /** Right-cluster items that are drawn on row 2. */
  right: RightItem[]
  /** Right-cluster items moved into the More menu. */
  rightOverflow: RightItem[]
  /** Contextual tools drawn, and on which row. */
  tools: string[]
  toolsRow: 2 | 3
  /** Tool labels are drawn (false: icon only, the label is in the tooltip). */
  toolLabels: boolean
  /** Tools that do not fit even on row 3. */
  toolsOverflow: string[]
}

/** Which right-cluster items exist for this workspace (before fitting). */
export function rightItems(workspace: HeaderWorkspace, assistant: boolean): RightItem[] {
  const out: RightItem[] = ['undo']
  if (workspace === 'montage') out.push('mode')
  if (workspace === 'montage' || workspace === 'split') out.push('estimate')
  if (workspace === 'montage') out.push('export')
  if (assistant) out.push('assistant')
  return out
}

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)

export function headerLayout(inp: HeaderLayoutInput): HeaderLayout {
  const W = HEADER_WIDTHS
  const width = Math.max(0, inp.width)
  const inner = width - W.padding

  // ---- row 1
  const brand = W.brand + (inp.dev ? W.devBadge : 0)
  const name = Math.max(W.nameMin, inp.nameWidth)
  const fullMenus = inp.menus * W.menuButton
  let studio: 'full' | 'menu' | 'none' = inp.studioSwitch ? 'full' : 'none'
  const switcher = (): number => (studio === 'none' ? 0 : W.studio[studio] + W.gap)
  const row1 = (menus: number, withName: boolean): number =>
    brand + W.gap + menus + W.gap + switcher() + W.lock + (withName ? W.gap + name : 0) + inp.reserveRight
  let menu: 'full' | 'compact' = 'full'
  let showName = true
  const fit1 = (): void => {
    menu = 'full'
    showName = true
    if (row1(fullMenus, true) > inner) showName = false
    if (row1(fullMenus, false) > inner) menu = 'compact'
    if (menu === 'compact' && row1(W.compactMenu, true) <= inner) showName = true
  }
  fit1()
  // Give-way order on row 1 (the full menu bar was there before the switcher, so it outranks the switcher's width):
  // 1 whole switcher + menu bar + name, 2 dropdown + menu bar + name, 3 whole switcher + menu bar, 4 dropdown + menu bar,
  // and only then the existing rules (name hidden, compact menu) with the dropdown.
  if (studio === 'full') {
    const tries: ['full' | 'menu', boolean][] = [['full', true], ['menu', true], ['full', false], ['menu', false]]
    let found = false
    for (const [s, needName] of tries) {
      studio = s
      fit1()
      if (menu === 'full' && (showName || !needName)) {
        found = true
        break
      }
    }
    if (!found) {
      studio = 'menu'
      fit1()
    }
  }

  // ---- row 2
  const exists = rightItems(inp.workspace, inp.assistant)
  const right = [...exists]
  const rightOverflow: RightItem[] = []
  const rightWidth = (): number => sum(right.map((k) => W.right[k] + W.gap)) + (rightOverflow.length ? W.more + W.gap : 0)
  let tabs: 'full' | 'compact' | 'menu' = 'full'
  const fixed = (): number => W.tabsWidth[tabs] + W.gap + rightWidth()
  // Give way in priority order until row 2 fits: estimate, mode, then narrower tabs (tight padding, then one Workspace menu),
  // then Assistant. Undo/Redo and Export stay.
  const steps: (() => void)[] = []
  for (const k of RIGHT_HIDE_ORDER.filter((x) => x !== 'assistant'))
    steps.push(() => {
      const i = right.indexOf(k)
      if (i >= 0) {
        right.splice(i, 1)
        rightOverflow.push(k)
      }
    })
  steps.push(() => (tabs = 'compact'))
  steps.push(() => (tabs = 'menu'))
  steps.push(() => {
    const i = right.indexOf('assistant')
    if (i >= 0) {
      right.splice(i, 1)
      rightOverflow.push('assistant')
    }
  })
  // The tools need the More button when they cannot all sit beside the tabs; reserve its room before row 2 counts as fitting.
  const toolsMin = sum(inp.tools.map((t) => (t.compact ?? t.width) + W.gap))
  const moreNeeded = (): boolean => rightOverflow.length === 0 && inp.tools.length > 0 && toolsMin > inner - fixed() - W.divider
  for (const step of steps) {
    // Tools that would not all fit as icons also make the estimate (first to go, one click away in More) give way before any tool does.
    const toolsWait = moreNeeded() && right.includes('estimate')
    if (!toolsWait && fixed() + (moreNeeded() ? W.more + W.gap : 0) <= inner) break
    step()
  }

  // ---- contextual tools: beside the tabs if they all fit, else on row 3, else the rest into More
  const room2 = inner - fixed() - W.divider
  // Labels first; when they do not fit beside the tabs but icons alone do, drop the labels before using a third row.
  const labelled = sum(inp.tools.map((t) => t.width + W.gap))
  // Icons alone are used as soon as the labels do not fit (what still does not fit then goes into More).
  const iconOnly = inp.tools.every((t) => t.compact !== undefined)
  const toolLabels = !(inp.tools.length > 0 && labelled > room2 && iconOnly)
  const toolW = (t: ToolWidth): number => (toolLabels ? t.width : t.compact ?? t.width) + W.gap
  const total = sum(inp.tools.map(toolW))
  // UI-2: never a third row (header <= 56 px). Tools that do not fit beside the tabs go into the More menu from the right
  // (the toolbar model lists them in priority order, so the last ones leave first).
  const rows: 2 | 3 = 2
  const toolsRow: 2 | 3 = 2
  let tools = inp.tools.map((t) => t.id)
  const toolsOverflow: string[] = []
  if (inp.tools.length && total > room2) {
    // Leave room for the More button (unless it is already shown for the right cluster), then keep tools in order while they fit.
    const budget = room2 - (rightOverflow.length ? 0 : W.more + W.gap)
    let used = 0
    const keep: string[] = []
    for (const t of inp.tools) {
      if (toolsOverflow.length === 0 && used + toolW(t) <= budget) {
        used += toolW(t)
        keep.push(t.id)
      } else toolsOverflow.push(t.id)
    }
    tools = keep
  }
  // The menu row is never replaced by one button while at least two menus fit: the trailing menus go into a "…" menu instead.
  // Row 1 also holds the search button (not part of row1() above), so its width is reserved here.
  let menusShown = inp.menus
  if (inp.menus > 0) {
    const room = inner - (row1(0, false) - W.gap) - W.search
    const fits = Math.floor(room / W.menuButton)
    if (fits < inp.menus) menusShown = Math.max(0, fits - 1)
    if (menusShown >= 2) menu = 'full'
    else if (menusShown < inp.menus) menu = 'compact'
  }
  return { rows, menu, menusShown, studio, tabs, showName, right, rightOverflow, tools, toolsRow, toolLabels, toolsOverflow }
}
