/**
 * Contextual toolbar model (UI plan 3, H8). Pure data + rules: which tools each workspace shows in header row 2/3, which of them the
 * user may hide, and the per-profile preference (`UiPrefs.toolbar`).
 *
 * Every tool IS a registry command (`shared/commands.ts`), so a tool can never do something a menu row cannot, and the state rules
 * (locked, project password, capabilities) are the registry's. A tool is drawn only when its command has a bound handler.
 * Only the Montage workspace has a toolbar: the other pages already carry their own buttons and lifting them would duplicate
 * controls (requirement 1). AI Enhance and Transitions are not built / have no section of their own, so they are not here.
 */
import type { EditorMode } from './types'

export type ToolIcon = 'save' | 'importFiles' | 'importFolder' | 'text' | 'effects' | 'mixer' | 'focus'

export interface ToolDef {
  /** A command id from `COMMANDS`. */
  id: string
  /** Short label drawn beside the icon. */
  label: string
  icon: ToolIcon
  /** Dividers are drawn between groups. */
  group: 'file' | 'media' | 'tools' | 'view'
  /** Cannot be hidden by the user. */
  essential?: boolean
  /** Modes in which the tool is shown by default. */
  defaultIn: readonly EditorMode[]
  /** Overflow tier; see `toolPriority` for the default. */
  priority?: ToolPriority
}

/**
 * Extension point: a new studio/feature registers its tools for a workspace (every id must be a registry command; ids unique).
 * Re-registering the same workspace replaces its list. Returns false (and registers nothing) if an id is duplicated.
 */
export function registerToolbar(workspace: string, tools: readonly ToolDef[]): boolean {
  if (new Set(tools.map((t) => t.id)).size !== tools.length) return false
  TOOLBARS[workspace] = tools
  return true
}

const BOTH: readonly EditorMode[] = ['quick', 'advanced']
const ADV: readonly EditorMode[] = ['advanced']

/** Priority tier: primary tools stay longest when the bar is narrow; advanced ones go to "More" first. Default: essential = primary, shown in Quick = secondary, else advanced. */
export type ToolPriority = 'primary' | 'secondary' | 'advanced'
const PRIORITY_RANK: Record<ToolPriority, number> = { primary: 0, secondary: 1, advanced: 2 }

export function toolPriority(t: ToolDef): ToolPriority {
  return t.priority ?? (t.essential ? 'primary' : t.defaultIn.includes('quick') ? 'secondary' : 'advanced')
}

/** Ids from most to least important (stable within a tier): the order in which `headerLayout` callers should keep tools when space runs out. */
export function overflowOrder(tools: readonly ToolDef[]): string[] {
  return tools.map((t, i) => ({ id: t.id, r: PRIORITY_RANK[toolPriority(t)], i })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.id)
}

export const TOOLBARS: Record<string, readonly ToolDef[]> = {
  montage: [
    { id: 'file.save', label: 'Save', icon: 'save', group: 'file', essential: true, defaultIn: BOTH },
    { id: 'media.importFiles', label: 'Import', icon: 'importFiles', group: 'media', defaultIn: BOTH },
    { id: 'media.importFolder', label: 'Folder', icon: 'importFolder', group: 'media', defaultIn: ADV },
    { id: 'section.text', label: 'Text', icon: 'text', group: 'tools', defaultIn: BOTH },
    { id: 'section.effects', label: 'Effects', icon: 'effects', group: 'tools', defaultIn: BOTH },
    { id: 'view.mixer', label: 'Audio', icon: 'mixer', group: 'tools', defaultIn: BOTH },
    { id: 'view.focusPreview', label: 'Focus', icon: 'focus', group: 'view', defaultIn: ADV }
  ]
}

export interface ToolbarPrefs {
  /** Tool ids the user switched off (never essentials). */
  hidden: string[]
}

/** Every tool id that may appear in some workspace's toolbar, hideable or not. */
export function allToolIds(): string[] {
  return [...new Set(Object.values(TOOLBARS).flatMap((l) => l.map((t) => t.id)))]
}

/** The tools the user can switch on and off (everything except the essentials), in model order. */
export function optionalTools(workspace: string): ToolDef[] {
  return (TOOLBARS[workspace] ?? []).filter((t) => !t.essential)
}

/** Reads the saved preference: unknown ids and essentials are dropped, duplicates removed. `undefined` = defaults. */
export function parseToolbarPrefs(v: unknown): ToolbarPrefs | undefined {
  if (!v || typeof v !== 'object') return undefined
  const raw = (v as { hidden?: unknown }).hidden
  if (!Array.isArray(raw)) return undefined
  const hideable = new Set(Object.values(TOOLBARS).flatMap((l) => l.filter((t) => !t.essential).map((t) => t.id)))
  const hidden = [...new Set(raw.filter((x): x is string => typeof x === 'string' && hideable.has(x)))]
  return hidden.length ? { hidden } : undefined
}

/**
 * The tools to draw, in order. Defaults come from the mode (Quick shows the essentials and the basic tools, Advanced all);
 * `prefs.hidden` removes optional tools in either mode. Essentials are always kept.
 */
export function visibleTools(workspace: string, mode: EditorMode, prefs?: ToolbarPrefs): ToolDef[] {
  const hidden = new Set(prefs?.hidden ?? [])
  return (TOOLBARS[workspace] ?? []).filter((t) => t.essential || (t.defaultIn.includes(mode) && !hidden.has(t.id)))
}

/** Toggle one optional tool in the saved preference (returns `undefined` when nothing is hidden any more). */
export function setToolHidden(prefs: ToolbarPrefs | undefined, id: string, hidden: boolean): ToolbarPrefs | undefined {
  return parseToolbarPrefs({ hidden: [...(prefs?.hidden ?? []).filter((x) => x !== id), ...(hidden ? [id] : [])] })
}
