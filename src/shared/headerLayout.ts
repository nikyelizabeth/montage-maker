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
import { BAR_HIDE_ITEMS, studioDescriptor, type BarHideItem } from './studioRegistry'

export type HeaderWorkspace = 'home' | 'montage' | 'library' | 'convert' | 'split' | 'jobs' | 'browser' | 'player' | 'documents' | 'live' | 'image'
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
  /** Primary Export labels name the output (F3): "Export video" / "Export mix", not the short "Export" tab. */
  right: { undo: 64, mode: 152, estimate: 150, export: 118, assistant: 48 } as Record<RightItem, number>,
  /** Music Video docked transport (F2): full Reverse…Next, or Play+Stop only. */
  transport: { full: 188, playStop: 72 } as Record<'full' | 'playStop', number>,
  /** Timecode (and optional bar|beat|tick) beside the combined transport. */
  transportTimecode: 118,
  /**
   * Music Video bar with a song (FIX-ARCH-B2 / POLISH-B5): measured CSS px at zoom 1 from
   * planning/app/checks/arch-b2-song-bar.mjs (Demo Combined). Left cluster + centre slot + right actions use these so
   * TIMECODE can stay on at 1440 when it fits; Export / More / AI never clip. F9 Undo sits in the residual spacer and is
   * not double-counted here (same as test/studioRegistry.test.ts drawnSongBar).
   */
  songCentre: {
    mark: 22,
    pill: 173,
    tabs: 224,
    /** F9 Undo/Redo icon pair in the Music Video bar (icon-btn min 28 × 2 + gap + padding). */
    undo: 72,
    margin: 12,
    transportFull: 259,
    transportPlayStop: 70,
    rate: 39,
    timecode: 129,
    bars: 148,
    estimate: 128,
    /** Short chip ("~4–17 s"); Music Video with a song uses this at width ≤ 1440 so TIMECODE can stay. */
    estimateShort: 69,
    export: 103,
    more: 68,
    assistant: 37,
    /** Slack so Export / More never clip; at 1440 with TIMECODE on, AI may move into More. */
    safety: 24
  },
  /** Studio-bar left cluster: mark + page pill + Video|Music|Music Video tabs. */
  studioBarMark: 30,
  studioBarPill: 168,
  studioBarTabs: 268,
  /** Music Arrange | Mix | Edit page tabs. */
  musicPages: 220,
  /** Music studio-bar Search (duplicate of the top-bar Ctrl K). */
  studioSearch: 112,
  /** FIX-NOTES-panel-review #1: the Primary "Notes" button (Button, 12 px label + padding) before Export on every studio bar. */
  notes: 66
} as const

/** Width of a contextual tool button (icon + label, 12 px text, padding 8) in CSS px at zoom 1; an estimate, the real one is not measured per render. */
export function toolButtonWidth(label: string): number {
  return 34 + Math.ceil(label.length * 7)
}

/** The order the right cluster gives way, first to go first. Undo/Redo and Export are essential and never move. */
export const RIGHT_HIDE_ORDER: readonly RightItem[] = ['mode', 'assistant', 'estimate']
/** From this window width up the export-estimate chip is never moved into More. */
export const ESTIMATE_MIN_WIDTH = 1024
/** Studio-bar Quick|Advanced leaves the bar below this width (same threshold Header used before F2). */
export const STUDIO_MODE_MIN_WIDTH = 1100

/** Studio the Advanced/Music studio bar is drawing for (F2/F3). */
export type StudioBarStudio = 'video' | 'music' | 'combined'
export type StudioBarOverflow = 'mode' | 'timecode' | 'assistant' | 'search' | 'notes'
export type StudioTransportFit = 'full' | 'playStop' | 'none'

export interface StudioBarLayoutInput {
  width: number
  studio: StudioBarStudio
  assistant: boolean
  /** Measured project-name block width (0 = use nameMin). */
  nameWidth: number
  /**
   * The project has a song (music clips, so a tempo map): the Music Video centre slot also shows BAR|BEAT|TICK and, when
   * the slot is wide enough, the « 1x » rate buttons. Unset/false: the bar is fitted exactly as before (no-song parity).
   */
  song?: boolean
  /** The Notes button is drawn (project unlocked). Primary: budgeted first, never moves into More. */
  notes?: boolean
}

export interface StudioBarLayout {
  /** Quick|Advanced on the bar (Video / Music Video only). */
  mode: boolean
  assistant: boolean
  estimate: boolean
  /** One primary export button ("Export video" / "Export mix"); never a second Export page tab. */
  exportBtn: boolean
  /** The Notes button (Primary; drawn whenever asked, except the tight song-loaded Music Video bar, where it moves into More). */
  notes: boolean
  transport: StudioTransportFit
  /** Timecode / bar counters beside the combined transport. */
  timecode: boolean
  /** BAR|BEAT|TICK beside the timecode; present only when the input has `song` (it gives way before the timecode). */
  bars?: boolean
  /**
   * Music studio-bar Search (F16: always false — top-bar Ctrl K only).
   * Kept on the layout type so callers do not branch on a removed field.
   */
  search: boolean
  /** Items moved into More (or simply omitted when Music has no More yet). */
  overflow: StudioBarOverflow[]
}

/**
 * Fit the Advanced / Music studio bar (F2 + F3). Pure: Export and the estimate stay Primary;
 * the combined transport collapses (timecode first, then Play+Stop only) before AI leaves.
 */
export function studioBarLayout(inp: StudioBarLayoutInput): StudioBarLayout {
  const W = HEADER_WIDTHS
  const width = Math.max(0, inp.width)
  const inner = width - W.padding
  const name = Math.max(W.nameMin, inp.nameWidth)
  const gap = W.gap
  const overflow: StudioBarOverflow[] = []
  // B2 (ADR-001): a studio with a registered descriptor (Music Video) declares its centre slot and the order items give way;
  // Video and Music have none yet and keep today's behaviour (no transport, same order).
  const desc = studioDescriptor(inp.studio)
  let mode = inp.studio !== 'music'
  let assistant = !!inp.assistant
  let estimate = true
  // F16: drop the Music bar's second Search; the top-bar Ctrl K stays on every screen.
  let search = false
  let transport: StudioTransportFit = desc?.bar.centre.kind === 'transport' ? 'full' : 'none'
  let timecode = transport === 'full'
  // FIX-ARCH-B2 #1: with a song the centre slot also holds BAR|BEAT|TICK and (both counters shown) the « 1x » rate buttons;
  // they are budgeted with measured widths so Export, More and AI never overflow. Without a song nothing changes.
  const song = !!inp.song && transport !== 'none'
  let bars = song
  const S = W.songCentre
  let notes = !!inp.notes
  const notesW = (): number => (notes ? W.notes + gap : 0)
  // Below 1440 both bars draw the short estimate chip (ToolbarEstimate / MusicToolbarEstimate `short`); with Notes on the bar
  // the fit budgets that measured width instead of the full chip so Notes does not push AI off the Music bar at 1366.
  // Without Notes the budget is unchanged (pre-B2 parity).
  const estimateW = !!inp.notes && width < 1440 ? S.estimateShort : W.right.estimate

  const centre = (): number => {
    if (song) {
      if (transport === 'none') return 0
      let slot = transport === 'full' ? S.transportFull : S.transportPlayStop
      if (timecode) slot += gap + S.timecode
      if (bars) slot += gap + S.bars
      // Both counters push the slot past TransportBar's 560 px, so it draws « 1x » instead of the speed select.
      if (transport === 'full' && timecode && bars) slot += S.rate
      return S.margin + slot + gap
    }
    let n = 0
    if (transport === 'full') n += W.transport.full + gap
    else if (transport === 'playStop') n += W.transport.playStop + gap
    if (timecode) n += W.transportTimecode + gap
    return n
  }

  const used = (): number => {
    if (song) {
      // Measured song chrome (POLISH-B5): mark + page pill + studio tabs + name + undo + centre + estimate/export/(mode|more)/AI.
      let n = S.mark + gap + S.pill + gap + S.tabs + gap + name + gap + S.undo + gap
      n += centre()
      if (estimate) n += (width <= 1440 ? S.estimateShort : S.estimate) + gap
      n += S.export + gap
      if (mode) n += W.right.mode + gap
      else if (overflow.length) n += S.more + gap
      if (assistant) n += S.assistant + gap
      return n + notesW() + S.safety
    }
    let n = W.studioBarMark + gap + W.studioBarPill + gap + W.studioBarTabs + gap + name + gap
    // F9: Undo/Redo sit next to the project name on every studio bar (Primary; never leave).
    n += W.right.undo + gap
    if (inp.studio === 'music') n += W.musicPages + gap
    n += centre()
    if (estimate) n += estimateW + gap
    // Export is always drawn for every studio bar that uses this layout.
    n += W.right.export + gap
    if (search) n += W.studioSearch + gap
    if (mode) n += W.right.mode + gap
    if (assistant) n += W.right.assistant + gap
    if (overflow.length) n += W.more + gap
    return n + notesW()
  }

  const giveWay: Record<BarHideItem | 'notes', () => void> = {
    notes() {
      // Song-loaded Music Video only: its measured bar has ~1 px slack at 1440 (TIMECODE kept, POLISH-B5), so Notes moves
      // into More (still Tools > Notes and Ctrl K) before the counters or the transport give way.
      if (notes && used() > inner) {
        notes = false
        overflow.push('notes')
      }
    },
    mode() {
      if (mode && (width < STUDIO_MODE_MIN_WIDTH || used() > inner)) {
        mode = false
        overflow.push('mode')
      }
    },
    bars() {
      if (bars && used() > inner) bars = false
    },
    timecode() {
      if (timecode && used() > inner) {
        timecode = false
        // The bar counter is drawn inside the timecode group (CSS hides both): it never shows without the timecode.
        bars = false
        overflow.push('timecode')
      }
    },
    transport() {
      if (transport === 'full' && used() > inner) transport = 'playStop'
    },
    search() {
      if (search && used() > inner) {
        search = false
        overflow.push('search')
      }
    },
    assistant() {
      if (assistant && used() > inner) {
        assistant = false
        overflow.push('assistant')
      }
    },
    estimate() {
      if (width < ESTIMATE_MIN_WIDTH && estimate && used() > inner) estimate = false
    }
  }
  // With a song at laptop widths, prefer moving AI into More before dropping TIMECODE (POLISH-B5 / 1440 fit).
  const hideOrder: readonly (BarHideItem | 'notes')[] = song
    ? ['mode', 'bars', 'assistant', 'notes', 'timecode', 'transport', 'search', 'estimate']
    : ((desc?.bar.hideOrder ?? BAR_HIDE_ITEMS) as readonly BarHideItem[])
  for (const item of hideOrder) giveWay[item]()

  const out: StudioBarLayout = { mode, assistant, estimate, exportBtn: true, notes, transport, timecode, search, overflow }
  if (song) out.bars = bars
  return out
}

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
  // F9: Undo/Redo only on editing studio bars (montage Quick uses this cluster; Advanced/Music use studioBarLayout).
  const out: RightItem[] = []
  if (workspace === 'montage') out.push('undo', 'mode')
  if (workspace === 'montage' || workspace === 'split') out.push('estimate')
  if (workspace === 'montage') out.push('export')
  if (assistant) out.push('assistant')
  return out
}

/**
 * U1 (3490z1): the studio-bar action cluster is drawn in this order in Quick, Advanced and Music Video, so the
 * Quick|Advanced switch never changes sides when clicked: switch, estimate, Export (last primary action), More, AI.
 * Give-way may move the switch into More, but it never draws anywhere else.
 */
export const STUDIO_BAR_ACTION_ORDER = ['mode', 'estimate', 'notes', 'export', 'more', 'assistant'] as const
export type StudioBarAction = (typeof STUDIO_BAR_ACTION_ORDER)[number]

/** Drawn studio-bar actions in drawing order (pure; both bar components render from this). */
export function studioBarActions(shown: Partial<Record<StudioBarAction, boolean>>): StudioBarAction[] {
  return STUDIO_BAR_ACTION_ORDER.filter((a) => !!shown[a])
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
  // Give way in priority order until row 2 fits: mode, then narrower tabs (tight padding, then one Workspace menu),
  // then Assistant. Undo/Redo and Export stay. The estimate chip is Primary (owner rule): at 1024 px and wider it never moves
  // (tools go into More first); below that it is the very last resort.
  const hide = (k: RightItem): void => {
    const i = right.indexOf(k)
    if (i >= 0) {
      right.splice(i, 1)
      rightOverflow.push(k)
    }
  }
  const steps: (() => void)[] = []
  steps.push(() => hide('mode'))
  steps.push(() => (tabs = 'compact'))
  steps.push(() => (tabs = 'menu'))
  steps.push(() => hide('assistant'))
  if (width < ESTIMATE_MIN_WIDTH) steps.push(() => hide('estimate'))
  // The tools need the More button when they cannot all sit beside the tabs; reserve its room before row 2 counts as fitting.
  const toolsMin = sum(inp.tools.map((t) => (t.compact ?? t.width) + W.gap))
  const moreNeeded = (): boolean => rightOverflow.length === 0 && inp.tools.length > 0 && toolsMin > inner - fixed() - W.divider
  for (const step of steps) {
    if (fixed() + (moreNeeded() ? W.more + W.gap : 0) <= inner) break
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

/**
 * Windows caption-button strip width (CSS px at zoom 1) reserved on integrated-chrome title rows.
 * Matches Electron's typical minimize/maximize/close strip (~138 px); the CSS env(titlebar-area-*)
 * pad is preferred when the Window Controls Overlay API is live.
 */
export const CAPTION_RESERVE_PX = 140

/** Home menu-row hint ("every command is also in Ctrl K") at zoom 1. */
export const HOME_MENU_HINT_WIDTH = 220

export interface HomeMenuRowLayoutInput {
  /** Full window / header width in CSS px. */
  width: number
  /** Top-level menus after empty ones are dropped. */
  menus: number
  /** Caption-button strip (0 when the OS draws the frame). */
  reserveRight: number
  /** Measured hint width; defaults to HOME_MENU_HINT_WIDTH. */
  hintWidth?: number
}

export interface HomeMenuRowLayout {
  /** Hint stays on the row only when it clears the caption strip. */
  showHint: boolean
  menu: 'full' | 'compact'
  /** Menus drawn before a trailing "…" overflow menu (0 when compact). */
  menusShown: number
  /** Max CSS px from the left that any item's right edge may reach. */
  contentRightMax: number
}

/**
 * Home's slim File/Edit/… row: same caption reserve as studio `.header-row1`. When the hint cannot
 * sit left of the caption strip it is omitted (callers move its text into the "…" overflow menu).
 * Menus that do not fit become a trailing "…" menu, never draw under the caption buttons.
 */
export function homeMenuRowLayout(inp: HomeMenuRowLayoutInput): HomeMenuRowLayout {
  const W = HEADER_WIDTHS
  const width = Math.max(0, inp.width)
  const reserve = Math.max(0, inp.reserveRight)
  const contentRightMax = Math.max(0, width - reserve)
  const inner = Math.max(0, contentRightMax - W.padding)
  const hintW = Math.max(0, inp.hintWidth ?? HOME_MENU_HINT_WIDTH)

  let menu: 'full' | 'compact' = 'full'
  let menusShown = Math.max(0, inp.menus)
  const fullMenus = menusShown * W.menuButton
  if (menusShown > 0 && fullMenus > inner) {
    const fits = Math.floor(inner / W.menuButton)
    if (fits < 2) {
      menu = 'compact'
      menusShown = 0
    } else {
      menusShown = Math.max(1, fits - 1)
    }
  }

  const overflowChip = menu === 'full' && menusShown < inp.menus ? W.menuButton : 0
  const menusW = menu === 'compact' ? W.compactMenu : menusShown * W.menuButton + overflowChip
  const showHint = menusW + W.gap + hintW <= inner
  return { showHint, menu, menusShown, contentRightMax }
}

/** True when a laid-out item's right edge stays clear of the caption-button strip. */
export function clearsCaptionButtons(itemRight: number, windowWidth: number, reserveRight: number): boolean {
  return itemRight <= Math.max(0, windowWidth - Math.max(0, reserveRight))
}
