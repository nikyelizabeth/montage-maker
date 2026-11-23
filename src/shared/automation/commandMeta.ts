/**
 * Automation metadata for the command registry (FEATURE-automation-api-phase1 cp1). Pure data derived from `COMMANDS`; nothing here
 * runs a command. Every registered command gets: id, label, typed params schema, an `enabled` evaluation, a scope
 * (read | edit | destructive) and, for the few ids that must never be reachable from outside the app, `exposed: false`.
 */
import { COMMANDS, commandState, type CommandContext, type CommandDef, type CommandState } from '../commands'

/** read: changes no project data (views, playback, navigation). edit: changes project or app data, undoable. destructive: removes or replaces data. */
export type AutomationScope = 'read' | 'edit' | 'destructive'

/** JSON-schema subset for command params. Phase 1 commands take none; the schema is strict so a future param list is explicit. */
export interface ParamsSchema {
  type: 'object'
  properties: Record<string, { type: 'string' | 'number' | 'boolean'; description?: string }>
  required: string[]
  additionalProperties: false
}

export interface CommandMeta {
  id: string
  label: string
  description: string
  category: string
  scope: AutomationScope
  /** False: the command is listed but refused (keys, passwords, exports, anything that could surface protected plaintext). */
  exposed: boolean
  /** Why it is not exposed (generic text, no object names). */
  hiddenReason?: string
  /** Declared context requirements (`needs` of the registry), for clients that want to explain a disabled command. */
  needs: string[]
  params: ParamsSchema
}

export const NO_PARAMS: ParamsSchema = { type: 'object', properties: {}, required: [], additionalProperties: false }

/**
 * Allow-list: only these registry categories can be exposed. The default is NOT exposed, so a command added later stays hidden until it
 * is reviewed and added to docs/automation/exposed-commands.json. Security, File, Tools (Browser), Media and AI stay human actions.
 */
const EXPOSED_CATEGORIES: ReadonlySet<string> = new Set(['View', 'Window', 'Help', 'Playback', 'Timeline', 'Edit'])

/** Inside an exposed category but held back until reviewed: browser, plugin insert/relink/preset/load, recording/arming/microphone, device setup, picture output, frame capture, settings surfaces, source-monitor marks and subclip (CE-keyboard-first: held until an automation review), Cut selected words (Edit by transcript; acts on a panel selection). Documents (DOC-*) stay held until a manager automation review — do not add them to docs/automation/exposed-commands.json from an agent task. */
const HELD_ID = /^browser\.|^library\.conform$|^file\.newBrowserWindow$|^music\.(insertPlugin|plugin[A-Z]|fxOpenEditor|fxSavePreset|fxImportIr)|^music\.(record|deviceSetup|talkback|armTrack|measureRoom|punch[A-Z]\w*|addVca|addMacro|mixerResetFaders|mixerInvertPolarity|mixerExpandSections|mixerCollapseSections|mixerEqBypass|mixerFindChannel|mixerChannelNav|mixerPinSelected|monitorSpeakers|modulation|modulatePicture|audioQuantize)$|^combined\.autoMontage$|^timecodeSync\.|^output\.|^player\.captureFrame$|^prefs\.|^security\.|^source\.|^timeline\.(next|prev|new)Sequence$|^timeline\.(group|ungroup|open)Compound$|^timeline\.parentSequence$|^multicam\.|^workspace\.documents$|^documents\.|^library\.(rate|flag|color|compare|hide)|^podcast\.open$|^takeStack\.|^text\.cutTranscriptSelection$|^variation\.|^branch\.|^expr\./

/** Ids that write data out of the app or reach the network. Export dialogs can include protected media; they stay a human action. */
const HIDDEN_ID = /export|sendTimeline|saveUnencrypted|trackTransferExport|saveAndExit|checkUpdates|reportProblem|sendFeedback|^profile\./

/** Removes or replaces data (or ends the session): needs the explicit destructive flag. */
const DESTRUCTIVE_ID = /delete|remove|clear|restore|replace|overwrite|reset|^file\.(new|newMusic|open)$|freeze|bounce|revert|unlink|rippleDelete|wipe|discard|^browser\.privateToggle$/i

/** Ids under these prefixes only move playback or the view. */
const READ_PREFIX: readonly string[] = ['preview.', 'playback.', 'workspace.', 'studio.', 'view.', 'window.', 'help.', 'search.', 'notifications.']
const READ_CATEGORY: ReadonlySet<string> = new Set(['View', 'Window', 'Help'])

export function scopeFor(c: Pick<CommandDef, 'id' | 'category'>): AutomationScope {
  if (DESTRUCTIVE_ID.test(c.id)) return 'destructive'
  if (READ_CATEGORY.has(c.category) || READ_PREFIX.some((p) => c.id.startsWith(p))) return 'read'
  return 'edit'
}

export function hiddenReasonFor(c: Pick<CommandDef, 'id' | 'category'>): string | undefined {
  if (c.category === 'Security') return 'Security commands stay inside the app'
  if (HIDDEN_ID.test(c.id)) return 'Commands that write data out or use the network stay inside the app'
  if (HELD_ID.test(c.id) || !EXPOSED_CATEGORIES.has(c.category)) return 'Not available through automation until reviewed'
  return undefined
}

export function commandMeta(c: CommandDef): CommandMeta {
  const hiddenReason = hiddenReasonFor(c)
  return {
    id: c.id,
    label: c.label,
    description: c.description,
    category: c.category,
    scope: scopeFor(c),
    exposed: hiddenReason === undefined,
    ...(hiddenReason ? { hiddenReason } : {}),
    needs: [...(c.needs ?? [])],
    params: NO_PARAMS
  }
}

/** The whole catalogue, one entry per registry command, in registry order. */
export function commandCatalogue(list: readonly CommandDef[] = COMMANDS): CommandMeta[] {
  return list.map(commandMeta)
}

/** enabled(state): the registry's own evaluation with the facts the caller knows. Unknown facts count as met (registry convention). */
export function commandEnabled(c: CommandDef, ctx: CommandContext): CommandState {
  return commandState(c, ctx)
}

/** Scopes a token scope may run: `read` runs read only, `edit` runs read + edit, destructive additionally needs the explicit flag. */
export function scopeAllows(granted: 'read' | 'edit', needed: AutomationScope): boolean {
  if (needed === 'read') return true
  return granted === 'edit'
}
