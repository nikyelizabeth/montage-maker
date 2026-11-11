import { produceWithPatches, type Draft, type Patch } from 'immer'
import { parseBatch } from './oplayer/plan'
import type { Batch } from './oplayer/types'
import { Replica, type ReplicaMessage } from './replica'
import type { Project } from './types'

/**
 * What a view window sends the editor (D3 plan §1 and §6, blocker 1). A view never changes its replica: it
 * computes patches against it and sends them with the revision they were computed on. The editor applies them
 * through its own `edit()` (so `settle()` runs there), and every window, the sender included, only ever sees the
 * editor's final patches. An intent computed on any revision but the editor's current one is refused and the view
 * takes a fresh snapshot. Pure: no Electron, no React.
 */
export type Intent =
  | { kind: 'edit'; id: number; baseRev: number; label: string; patches: Patch[]; coalesce?: string }
  | { kind: 'ops'; id: number; baseRev: number; batch: Batch }
  | { kind: 'undo'; id: number; baseRev: number }
  | { kind: 'redo'; id: number; baseRev: number }
  | { kind: 'jump'; id: number; baseRev: number; stepId: number }

export type IntentResult = { ok: true } | { ok: false; reason: 'stale' | 'invalid' | 'failed' }

export const MAX_INTENT_PATCHES = 5_000
const MAX_LABEL = 200
const OPS = new Set(['add', 'replace', 'remove'])
const RESERVED = new Set(['__proto__', 'prototype', 'constructor'])

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

/** The intent if `raw` (from another process: untrusted) is well formed, else null. */
export function parseIntent(raw: unknown): Intent | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isInt(r.id) || !isInt(r.baseRev)) return null
  if (r.kind === 'undo' || r.kind === 'redo') return { kind: r.kind, id: r.id, baseRev: r.baseRev }
  if (r.kind === 'jump') return isInt(r.stepId) ? { kind: 'jump', id: r.id, baseRev: r.baseRev, stepId: r.stepId } : null
  if (r.kind === 'ops') {
    const b = parseBatch(r.batch)
    return b.ok ? { kind: 'ops', id: r.id, baseRev: r.baseRev, batch: b.batch } : null
  }
  if (r.kind !== 'edit') return null
  if (typeof r.label !== 'string' || !r.label || r.label.length > MAX_LABEL) return null
  if (r.coalesce !== undefined && (typeof r.coalesce !== 'string' || !r.coalesce || r.coalesce.length > MAX_LABEL)) return null
  if (!Array.isArray(r.patches) || !r.patches.length || r.patches.length > MAX_INTENT_PATCHES) return null
  const patches: Patch[] = []
  for (const p of r.patches as unknown[]) {
    if (!p || typeof p !== 'object') return null
    const { op, path, value } = p as { op?: unknown; path?: unknown; value?: unknown }
    if (typeof op !== 'string' || !OPS.has(op) || !Array.isArray(path) || !path.length) return null
    for (const seg of path) {
      if (typeof seg === 'number' ? !isInt(seg) : typeof seg !== 'string' || RESERVED.has(seg)) return null
    }
    patches.push(op === 'remove' ? { op, path } : ({ op, path, value } as Patch))
  }
  return { kind: 'edit', id: r.id, baseRev: r.baseRev, label: r.label, patches, ...(r.coalesce ? { coalesce: r.coalesce } : {}) }
}

/** Whether the editor may run an intent computed on `intent.baseRev` while it is on `currentRev`. */
export const isStale = (intent: Intent, currentRev: number): boolean => intent.baseRev !== currentRev

/** The editor's operations an intent can run; the store supplies them. */
export interface IntentTarget {
  /** The revision the editor last published. */
  rev(): number
  edit(label: string, recipe: (d: Draft<Project>) => void, opts: { coalesce?: string }): void
  undo(): void
  redo(): void
  jumpTo?(stepId: number): void
  /** Runs an operation batch as a view's action (source 'view', never 'assistant'); the editor re-plans it. */
  ops?(batch: Batch): IntentResult
  applyPatches(d: Draft<Project>, patches: Patch[]): void
}

/** Editor side: validates and runs one intent. Nothing changes unless it returns `ok`. */
export function runIntent(raw: unknown, t: IntentTarget): IntentResult {
  const intent = parseIntent(raw)
  if (!intent) return { ok: false, reason: 'invalid' }
  if (isStale(intent, t.rev())) return { ok: false, reason: 'stale' }
  try {
    if (intent.kind === 'ops') return t.ops ? t.ops(intent.batch) : { ok: false, reason: 'invalid' }
    if (intent.kind === 'undo') t.undo()
    else if (intent.kind === 'redo') t.redo()
    else if (intent.kind === 'jump') {
      if (!t.jumpTo) return { ok: false, reason: 'invalid' }
      t.jumpTo(intent.stepId)
    } else {
      const patches = intent.patches
      t.edit(intent.label, (d) => t.applyPatches(d, patches), intent.coalesce ? { coalesce: intent.coalesce } : {})
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

export interface ViewIo {
  /** Ask the editor for a snapshot. */
  request(): void
  sendIntent(intent: Intent): void
}

/**
 * View side: follows the editor and turns edits into intents. It asks for a snapshot when it starts and again only
 * once per wait: further deltas that cannot apply, and refused intents, don't repeat the request until a snapshot
 * arrives. While waiting (or before the first snapshot) it sends no intents.
 */
export class ViewClient {
  readonly replica = new Replica()
  private waiting = false
  private nextId = 1

  private readonly io: ViewIo
  private readonly onChange: () => void

  constructor(io: ViewIo, onChange: () => void) {
    this.io = io
    this.onChange = onChange
  }

  get ready(): boolean {
    return !!this.replica.state && !this.waiting
  }

  start(): void {
    this.resync()
  }

  /** Asks for a snapshot unless one has already been asked for and not yet received. */
  resync(): void {
    if (this.waiting) return
    this.waiting = true
    this.io.request()
  }

  message(m: ReplicaMessage): void {
    const r = this.replica.apply(m)
    if (m.kind === 'snapshot') this.waiting = false
    else if (r === 'resync') this.resync()
    this.onChange()
  }

  result(res: IntentResult): void {
    if (!res.ok && res.reason !== 'failed') this.resync()
  }

  /**
   * Computes the patches of `recipe` on the replica and sends them as one intent. Returns false when there was
   * nothing to send or the view isn't in sync. Call it on commit (pointer-up), never during a drag.
   */
  edit(label: string, recipe: (d: Draft<Project>) => void, opts: { coalesce?: string } = {}): boolean {
    const s = this.replica.state
    if (!s || this.waiting) return false
    const [, patches] = produceWithPatches(s.project, (d) => void recipe(d))
    if (!patches.length) return false
    this.io.sendIntent({ kind: 'edit', id: this.nextId++, baseRev: this.replica.rev, label, patches, ...(opts.coalesce ? { coalesce: opts.coalesce } : {}) })
    return true
  }

  /** Sends an operation batch (stale if the editor moved on since the last snapshot). */
  ops(batch: Batch): boolean {
    const s = this.replica.state
    if (!s || this.waiting) return false
    this.io.sendIntent({ kind: 'ops', id: this.nextId++, baseRev: this.replica.rev, batch })
    return true
  }

  undo(): boolean {
    return this.step('undo')
  }

  redo(): boolean {
    return this.step('redo')
  }

  /** Jump the shared undo history to `stepId` (History panel / Edit menu). */
  jumpTo(stepId: number): boolean {
    const s = this.replica.state
    if (!s || this.waiting) return false
    const known = s.historyUndo.some((h) => h.id === stepId) || s.historyRedo.some((h) => h.id === stepId)
    if (!known) return false
    this.io.sendIntent({ kind: 'jump', id: this.nextId++, baseRev: this.replica.rev, stepId })
    return true
  }

  private step(kind: 'undo' | 'redo'): boolean {
    const s = this.replica.state
    if (!s || this.waiting || !(kind === 'undo' ? s.undoLabel : s.redoLabel)) return false
    this.io.sendIntent({ kind, id: this.nextId++, baseRev: this.replica.rev })
    return true
  }
}
