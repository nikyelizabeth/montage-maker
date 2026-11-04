import { applyProjectBatch, mayUseProtected, needsApproval, planBatch } from '../../../shared/oplayer/plan'
import { opByName } from '../../../shared/oplayer/defs'
import type { AuditCode, AuditEntry } from '../../../shared/oplayer/audit'
import type { Batch, LibFacts, OpSource, OpsContext, Plan } from '../../../shared/oplayer/types'
import type { LibraryOp } from '../../../shared/library'
import type { IntentResult } from '../../../shared/intents'
import { assetToMedia, librarySnapshot, libraryGeneration, onForgetLibrary } from './library'
import * as store from './project'

/**
 * The editor's side of the operation layer. Every operation ends in the store's own `edit()` (one undo step,
 * `settle()` runs as for any UI edit) or in the Library's own `library:op`. Library facts come from the current
 * Library snapshot, so items of a locked area simply do not exist here. See docs/spec/2026-11-02-operation-layer-design.md.
 */

/** Whether main allows the assistant protected items (the profile's `ai.allowProtected`); main re-checks at redeem. */
let aiAllowsProtected = false
onForgetLibrary(() => (aiAllowsProtected = false))
export async function refreshOpsPolicy(): Promise<void> {
  aiAllowsProtected = await window.api.ops.policy().then((p) => p?.allowProtected === true).catch(() => false)
}

const folderIsProtected = (id: string): boolean => {
  const folders = librarySnapshot()?.folders ?? []
  for (let f = folders.find((x) => x.id === id), n = 0; f && n < 64; f = f.parent ? folders.find((x) => x.id === f!.parent) : undefined, n++) if (f.protection !== 'none' || f.domain) return true
  return false
}

export function opsContext(source: OpSource): OpsContext {
  const allowProtected = mayUseProtected(source, aiAllowsProtected)
  return {
    allowProtected,
    folderProtected: folderIsProtected,
    collection: (id) => {
      const c = librarySnapshot()?.collections.find((x) => x.id === id)
      return c && (!c.domain || allowProtected) ? c.assetIds : null
    },
    mediaItem: (id) => {
      const a = librarySnapshot()?.assets.find((x) => x.id === id)
      return a ? assetToMedia(a) : null
    },
    lib: (id): LibFacts | null => {
      const a = librarySnapshot()?.assets.find((x) => x.id === id)
      if (!a) return null
      return { id: a.id, ...(a.title ? { title: a.title } : {}), tags: a.tags, favorite: a.favorite, folderId: a.folderId, protected: !!a.domain || (a.storage.type === 'object' && a.storage.encrypted) }
    },
    folderExists: (id) => !!librarySnapshot()?.folders.some((f) => f.id === id)
  }
}

export type OpsResult = { ok: true; batchId: string; plan: Plan } | { ok: false; code: AuditCode; plan: Plan | null; error: string }

/**
 * Proof that main redeemed an approval for exactly one plan. Only `redeemApproval` makes one; it works once and
 * only for the plan hash it was redeemed for.
 */
export interface Proof {
  readonly hash: string
}
const live = new WeakSet<Proof>()

/**
 * The Library state a plan was made on, as the approval binds it: every id the batch names, whether any is
 * protected, and the Library generation (changes on every lock).
 */
export function approvalBinding(raw: unknown, source: OpSource, plan: Plan): { source: OpSource; hash: string; ids: string[]; generation: number; usesProtected: boolean; ops: string[] } {
  const ids = new Set<string>()
  const ctx = opsContext(source)
  let usesProtected = false
  for (const c of (safeBatch(raw)?.ops ?? [])) {
    const a = (c.args ?? {}) as Record<string, unknown>
    for (const k of ['ids', 'assetIds']) if (Array.isArray(a[k])) for (const i of a[k] as unknown[]) if (typeof i === 'string') ids.add(i)
    for (const k of ['folderId', 'parent', 'collectionId', 'assetId']) if (typeof a[k] === 'string') ids.add(a[k] as string)
    if (typeof a.folderId === 'string' && ctx.folderProtected(a.folderId)) usesProtected = true
    if (typeof a.parent === 'string' && ctx.folderProtected(a.parent)) usesProtected = true
  }
  for (const i of ids) if (ctx.lib(i)?.protected) usesProtected = true
  return { source, hash: plan.hash, ids: [...ids].sort(), generation: libraryGeneration(), usesProtected, ops: (safeBatch(raw)?.ops ?? []).map((c) => String(c.op)) }
}

/**
 * The person approved exactly this plan: main mints a single-use token bound to it (null if main refuses).
 * `confirmed` is true only for an explicit click on this batch; main refuses a destructive batch without it.
 */
export async function approveOps(raw: unknown, source: OpSource, confirmed = false): Promise<string | null> {
  await refreshOpsPolicy()
  const s = store.getState()
  const plan = planBatch(s.project, raw, source, opsContext(source), s.revision)
  if (!plan.ok || !plan.needsApproval) return null
  return window.api.ops.approve(approvalBinding(raw, source, plan), confirmed).catch(() => null)
}

/** Spends a token in main for the batch as it is planned right now; a proof only if main agrees. */
export async function redeemApproval(raw: unknown, source: OpSource, token: string | undefined): Promise<Proof | null> {
  if (!token) return null
  await refreshOpsPolicy()
  const s = store.getState()
  const plan = planBatch(s.project, raw, source, opsContext(source), s.revision)
  if (!plan.ok) return null
  const ok = await window.api.ops.redeem(token, approvalBinding(raw, source, plan)).catch(() => false)
  if (ok !== true) return null
  const proof: Proof = { hash: plan.hash }
  live.add(proof)
  return proof
}

const libraryUndo: { id: string; label: string; inverse: LibraryOp[] }[] = []
onForgetLibrary(() => (libraryUndo.length = 0))
let counter = 0

function audit(source: OpSource, outcome: AuditEntry['outcome'], plan: Plan | null, batch: Batch | null, code: AuditCode): void {
  const sum = plan?.outcomes.reduce((a, o) => ({ added: a.added + (o.effect?.added ?? 0), removed: a.removed + (o.effect?.removed ?? 0), changed: a.changed + (o.effect?.changed ?? 0) }), { added: 0, removed: 0, changed: 0 })
  void window.api.ops
    .audit({ source, outcome, code, target: plan?.target ?? 'project', risk: plan?.risk ?? 'safe', ops: batch?.ops.map((o) => o.op) ?? [], ...(sum ?? { added: 0, removed: 0, changed: 0 }) })
    .catch(() => {})
}

/** Dry run without an audit entry (the assistant's repair loop plans several times; only the apply is audited). */
export function previewOps(raw: unknown, source: OpSource): Plan {
  const s = store.getState()
  return planBatch(s.project, raw, source, opsContext(source), s.revision)
}

/** Dry run: validates and shows the effect; changes nothing. */
export function planOps(raw: unknown, source: OpSource = 'user'): Plan {
  const s = store.getState()
  const plan = planBatch(s.project, raw, source, opsContext(source), s.revision)
  audit(source, 'previewed', plan, safeBatch(raw), plan.ok ? 'ok' : 'invalid')
  return plan
}

const safeBatch = (raw: unknown): Batch | null => (raw && typeof raw === 'object' && Array.isArray((raw as Batch).ops) ? (raw as Batch) : null)

function refuse(source: OpSource, plan: Plan | null, raw: unknown, code: AuditCode, error: string): OpsResult {
  audit(source, 'refused', plan, safeBatch(raw), code)
  return { ok: false, code, plan, error }
}

/** Gate shared by project and Library batches: validated again now, approval checked against this exact plan. */
function gate(raw: unknown, source: OpSource, approved?: Proof): { plan: Plan; batch: Batch } | OpsResult {
  if (!store.getState().ready) return refuse(source, null, raw, 'unavailable', 'No project is open.')
  const s = store.getState()
  const plan = planBatch(s.project, raw, source, opsContext(source), s.revision)
  if (!plan.ok) return refuse(source, plan, raw, plan.errors[0]?.includes('protected') ? 'protected' : 'invalid', plan.errors[0] ?? 'The batch is not valid.')
  if (plan.needsApproval) {
    // The proof is spent whether or not it fits: a plan that changed since needs a new approval.
    const fits = !!approved && live.has(approved) && approved.hash === plan.hash
    if (approved) live.delete(approved)
    if (!fits) return refuse(source, plan, raw, 'not-approved', 'This change was not approved as shown.')
  }
  return { plan, batch: raw as Batch }
}

const isResult = (g: ReturnType<typeof gate>): g is OpsResult => 'ok' in g

/** Applies a project batch as exactly one undo step. Synchronous, so a lock cannot slip in between check and edit. */
export function applyProjectOps(raw: unknown, source: OpSource, approved?: Proof, group?: string): OpsResult {
  const g = gate(raw, source, approved)
  if (isResult(g)) return g
  if (g.plan.target !== 'project') return refuse(source, g.plan, raw, 'invalid', 'Not a project batch.')
  const ctx = opsContext(source)
  try {
    // No coalesce key: an operation batch never merges with other edits. Only the parts of one guided plan share a unique `group`, so they undo together.
    store.edit(g.batch.label, (d) => applyProjectBatch(d, g.batch, ctx), group ? { coalesce: group, sticky: true } : {})
  } catch (e) {
    return refuse(source, g.plan, raw, 'failed', (e as Error).message)
  }
  audit(source, 'applied', g.plan, g.batch, 'ok')
  return { ok: true, batchId: `b${++counter}`, plan: g.plan }
}

/** Applies a Library batch operation by operation, taking each inverse just before it runs; rolls back on failure. */
export async function applyLibraryOps(raw: unknown, source: OpSource, approved?: Proof): Promise<OpsResult> {
  const g = gate(raw, source, approved)
  if (isResult(g)) return g
  if (g.plan.target !== 'library') return refuse(source, g.plan, raw, 'invalid', 'Not a Library batch.')
  const done: LibraryOp[][] = []
  for (const call of g.batch.ops) {
    const def = opByName(call.op)!
    const ctx = opsContext(source)
    const bad = def.libCheck?.(call.args, ctx)
    const inverse = def.inverse?.(call.args, ctx) ?? []
    const res: { error?: string; created?: string } = bad ? { error: bad } : await window.api.library.op(def.toLibrary!(call.args))
    if (res.error) {
      for (const inv of done.reverse().flat()) await window.api.library.op(inv).catch(() => {})
      return refuse(source, g.plan, raw, 'failed', res.error)
    }
    done.push(res.created && def.undoCreated ? [...inverse, def.undoCreated(res.created)] : inverse)
  }
  const id = `b${++counter}`
  libraryUndo.push({ id, label: g.batch.label, inverse: done.reverse().flat() })
  if (libraryUndo.length > 20) libraryUndo.shift()
  audit(source, 'applied', g.plan, g.batch, 'ok')
  return { ok: true, batchId: id, plan: g.plan }
}

/** `token` is the approval from `approveOps` (assistant and index batches only); it is redeemed in main first. */
export async function applyOps(raw: unknown, source: OpSource = 'user', token?: string, group?: string): Promise<OpsResult> {
  const proof = needsApproval(source) ? await redeemApproval(raw, source, token) : null
  return isLibraryBatch(raw) ? applyLibraryOps(raw, source, proof ?? undefined) : applyProjectOps(raw, source, proof ?? undefined, group)
}

const isLibraryBatch = (raw: unknown): boolean => String((raw as Batch)?.ops?.[0]?.op).startsWith('library.')

/** Takes back the newest Library batch (project batches are undone with the normal Undo). */
export async function undoLibraryOps(): Promise<boolean> {
  const e = libraryUndo.pop()
  if (!e) return false
  let failed = false
  for (const inv of e.inverse) {
    const r = await window.api.library.op(inv).catch(() => ({ error: 'failed' }))
    if (r.error) failed = true
  }
  if (failed) {
    void window.api.ops.audit({ source: 'user', outcome: 'refused', code: 'failed', target: 'library', risk: 'safe', ops: [], added: 0, removed: 0, changed: 0 }).catch(() => {})
    return false
  }
  void window.api.ops.audit({ source: 'user', outcome: 'undone', code: 'ok', target: 'library', risk: 'safe', ops: [], added: 0, removed: 0, changed: 0 }).catch(() => {})
  return true
}

/** A view's ops intent (editor side): always source 'view', project batches only. */
export function runViewOps(batch: Batch): IntentResult {
  const r = applyProjectOps(batch, 'view')
  return r.ok ? { ok: true } : { ok: false, reason: r.code === 'failed' ? 'failed' : 'invalid' }
}

if (typeof window !== 'undefined') (window as unknown as { __mmOps?: unknown }).__mmOps = { plan: planOps, approve: approveOps, apply: applyOps, undoLibrary: undoLibraryOps, audit: () => window.api.ops.auditList() }
