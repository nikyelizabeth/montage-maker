/**
 * Local automation request handler (FEATURE-automation-api-phase1 cp2). No Electron and no sockets: every fact and action comes in
 * through `HandlerDeps`, so the policy (token, scope, destructive flag, lock, decoy, rate, audit) is unit-testable. Control plane only:
 * a command is dispatched to the editor window, where the same handler as the menu or shortcut runs it; undo and history are therefore
 * the normal ones. Nothing here reads a key, a password or project media.
 */
import { timingSafeEqual } from 'node:crypto'
import { commandById, commandState, type CommandContext } from '../../shared/commands'
import { commandCatalogue, commandMeta, scopeAllows } from '../../shared/automation/commandMeta'
import { fail, type AutomationRequest, type AutomationResponse, type ErrorCode } from '../../shared/automation/protocol'

export interface SessionTokens {
  /** Read-only token: `list`, `state`, `screenshot` and read-scope commands. */
  read: string
  /** Edit token: everything the read token can do plus edit-scope commands (destructive ones also need the request flag). */
  edit: string
}

/** One audit line per call. Never carries a token or params. */
export interface AuditEntry {
  /** ISO time. */
  t: string
  op: string
  command?: string
  /** Scope of the token used, when it was valid. */
  granted?: 'read' | 'edit'
  outcome: 'ok' | ErrorCode
  /** Failures from callers that never authenticated are folded: this line stands for itself plus `count` earlier ones of the same outcome that were not written. */
  count?: number
}

export interface HandlerDeps {
  tokens: SessionTokens
  /** The automation switch (Preferences > Advanced, or the test-hook env). Off: every call is refused. */
  enabled: () => boolean
  /** True on the lock screen or while a profile/project password is needed. */
  locked: () => boolean
  /** True in a hidden/decoy session: nothing is run and nothing is read. */
  decoy: () => boolean
  /**
   * True while anything protected could be on screen: the security settings surface, a protected or encrypted project, protected media,
   * or a locked section. Required (not optional) so a caller cannot forget it; `screenshot` is refused while it is true.
   */
  protectedVisible: () => boolean
  /** Send a command id to the editor window. False when there is no window to run it. */
  dispatch: (id: string) => boolean
  /** PNG of the editor window as base64, or null when unavailable. */
  screenshot: () => Promise<string | null>
  /** Plain facts about the app (no names of projects, profiles or paths). */
  facts: () => Record<string, unknown>
  /** Facts for the registry's own visibility rules; unknown fields count as met. */
  context?: () => Partial<CommandContext>
  audit: (e: AuditEntry) => void
  now: () => number
}

/** 1x1 transparent PNG: what a decoy session returns for `screenshot` (nothing is captured). */
const BLANK_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/** The window pieces the dispatcher needs; the real BrowserWindow satisfies it. */
export interface CommandTarget {
  isDestroyed: () => boolean
  webContents: { send: (channel: string, id: string) => unknown }
}

/** Send a command id to the editor window only (never every window). False when there is no live editor or the id is unknown. */
export function sendToEditor(editor: CommandTarget | null, channel: string, id: string, known: (id: string) => boolean): boolean {
  if (!editor || editor.isDestroyed() || !known(id)) return false
  editor.webContents.send(channel, id)
  return true
}

function sameToken(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function grantedScope(tokens: SessionTokens, token: string): 'read' | 'edit' | null {
  // Evaluate both so timing does not reveal which token was nearest.
  const isEdit = sameToken(token, tokens.edit)
  const isRead = sameToken(token, tokens.read)
  return isEdit ? 'edit' : isRead ? 'read' : null
}

export async function handleRequest(req: AutomationRequest, d: HandlerDeps): Promise<AutomationResponse> {
  const audit = (outcome: AuditEntry['outcome'], granted?: 'read' | 'edit'): void =>
    d.audit({ t: new Date(d.now()).toISOString(), op: req.op, ...(req.command ? { command: req.command } : {}), ...(granted ? { granted } : {}), outcome })
  const refuse = (code: ErrorCode, message: string, granted?: 'read' | 'edit'): AutomationResponse => {
    audit(code, granted)
    return fail(req.id, code, message)
  }
  const ok = (result: unknown, granted: 'read' | 'edit'): AutomationResponse => {
    audit('ok', granted)
    return { id: req.id, ok: true, result }
  }

  if (!d.enabled()) return refuse('unavailable', 'Local automation is off')
  const granted = grantedScope(d.tokens, req.token)
  if (!granted) return refuse('unauthorized', 'Invalid token')

  if (req.op === 'ping') return ok({ pong: true, protocol: 1 }, granted)
  // A hidden/decoy session answers with the same shapes as a normal one (so it cannot be told apart) while it runs, reads and captures nothing.
  const decoy = d.decoy()
  if (req.op === 'list') return ok({ commands: commandCatalogue() }, granted)

  // Everything below can touch or show profile data: not while locked.
  if (d.locked()) return refuse('locked', 'Unlock Montage Mirage first', granted)

  if (req.op === 'state') {
    if (decoy) {
      const f = d.facts()
      return ok({ locked: false, ...f, ...('focused' in f ? { focused: false } : {}) }, granted)
    }
    return ok({ locked: false, ...d.facts() }, granted)
  }

  if (req.op === 'screenshot') {
    if (decoy) return ok({ mime: 'image/png', base64: BLANK_PNG }, granted)
    // Protected content must never leave the app as pixels; refuse before any capture call.
    if (d.protectedVisible()) return refuse('disabled', 'Screenshots are not available while protected content may be visible', granted)
    const png = await d.screenshot()
    if (png === null) return refuse('unavailable', 'No window to capture', granted)
    return ok({ mime: 'image/png', base64: png }, granted)
  }

  // run
  const id = req.command ?? ''
  const def = commandById(id)
  if (!def) return refuse('unknown-command', 'Unknown command', granted)
  const meta = commandMeta(def)
  if (!meta.exposed) return refuse('command-not-exposed', meta.hiddenReason ?? 'Not available through automation', granted)
  if (!scopeAllows(granted, meta.scope)) return refuse('forbidden-scope', `This token cannot run ${meta.scope} commands`, granted)
  if (meta.scope === 'destructive' && req.destructive !== true) return refuse('destructive-flag-required', 'Send "destructive": true to run this command', granted)
  const ctx: CommandContext = {
    locked: false,
    projectLocked: false,
    projectProtected: false,
    projectEncrypted: false,
    windowsOpen: false,
    workspace: 'montage',
    capabilities: { assistant: false, aiModels: false },
    ...(decoy ? {} : (d.context?.() ?? {}))
  }
  // Only facts the main process really knows are enforced here (visibility, project lock); selection/track/bounce needs live in the
  // renderer, whose own handler re-checks them when the command arrives. A locked project must not be edited through automation.
  const writableRefused = (def.needs ?? []).includes('project-writable') && ctx.projectLocked
  if (!commandState(def, ctx).visible || writableRefused) return refuse('disabled', 'This command is not available right now', granted)
  if (decoy) return ok({ dispatched: id, scope: meta.scope }, granted)
  if (!d.dispatch(id))return refuse('unavailable', 'No window to run the command', granted)
  return ok({ dispatched: id, scope: meta.scope }, granted)
}
