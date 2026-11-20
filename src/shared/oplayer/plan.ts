import { enablePatches, produce, produceWithPatches, type Draft, type Patch } from 'immer'
import type { Project } from '../types'
import { OPS, opByName } from './defs'
import { NOTES_MAX } from '../montage/notes'
import { GENERATOR_JSON_MAX } from '../montage/generators'
import { MAX_BATCH_BYTES, MAX_BATCH_OPS, OPS_VERSION, type Args, type Batch, type OpCall, type OpOutcome, type OpSource, type OpsContext, type Plan, type Risk, type Spec } from './types'

enablePatches()

const RESERVED = new Set(['__proto__', 'prototype', 'constructor'])

/** Why `v` does not fit `spec` (plain text), or null. Unknown keys are refused by `checkArgs`. */
function checkValue(v: unknown, s: Spec, name: string): string | null {
  switch (s.t) {
    case 'str':
      if (typeof v !== 'string' || (!v.length && !s.oneOf && !s.empty)) return `${name} must be text.`
      if (s.max !== undefined && v.length > s.max) return `${name} is too long.`
      return s.oneOf && !s.oneOf.includes(v) ? `${name} must be one of: ${s.oneOf.join(', ')}.` : null
    case 'num':
      if (typeof v !== 'number' || !Number.isFinite(v)) return `${name} must be a number.`
      if (v < s.min || v > s.max) return `${name} must be between ${s.min} and ${s.max}.`
      return s.int && !Number.isInteger(v) ? `${name} must be a whole number.` : null
    case 'bool':
      return typeof v === 'boolean' ? null : `${name} must be true or false.`
    case 'strs':
      if (!Array.isArray(v) || !v.length || v.length > s.max) return `${name} must be a list of 1 to ${s.max} texts.`
      return v.every((x) => typeof x === 'string' && x.length > 0 && x.length <= 200) ? null : `${name} has an invalid entry.`
    case 'ref':
      return isRef(v) ? null : `${name} must be a clip reference {scene, panel, clip}.`
    case 'refs':
      if (!Array.isArray(v) || !v.length || v.length > s.max) return `${name} must be a list of 1 to ${s.max} clip references.`
      return v.every(isRef) ? null : `${name} has an invalid clip reference.`
    case 'obj':
      return v && typeof v === 'object' && !Array.isArray(v) ? checkArgs(v as Args, s.of, name) : `${name} must be an object.`
  }
}

function isRef(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false
  const r = v as Record<string, unknown>
  const keys = Object.keys(r)
  return keys.length === 3 && ['scene', 'panel', 'clip'].every((k) => typeof r[k] === 'string' && (r[k] as string).length > 0 && (r[k] as string).length <= 120)
}

/** Closed check: every key known, required ones present, each value in range. */
export function checkArgs(args: Args, params: Record<string, Spec>, where = 'arguments'): string | null {
  for (const k of Object.keys(args)) if (RESERVED.has(k) || !Object.prototype.hasOwnProperty.call(params, k)) return `${where}: unknown field "${k}".`
  for (const [k, s] of Object.entries(params)) {
    const v = args[k]
    if (v === undefined || v === null) {
      if (!s.optional) return `${where}: ${k} is required.`
      continue
    }
    const e = checkValue(v, s, k)
    if (e) return e
  }
  return null
}

/** Whether `raw` (untrusted) has the shape of a batch within the caps; returns it or an error. */
export function parseBatch(raw: unknown): { ok: true; batch: Batch } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Not a batch.' }
  let size = 0
  try {
    size = JSON.stringify(raw).length
  } catch {
    return { ok: false, error: 'Not a batch.' }
  }
  const r = raw as Record<string, unknown>
  // A batch that only sets the project notes may carry the whole text (up to 6 bytes per character once escaped); the text itself is capped by the operation's own limit.
  const onlyOp = Array.isArray(r.ops) && r.ops.length === 1 ? (r.ops[0] as { op?: unknown } | null)?.op : undefined
  const notesOnly = onlyOp === 'project.notes.set'
  // Likewise one generator op may carry a full credits list (its JSON is escaped once more here: ×2).
  const generatorOnly = onlyOp === 'clip.insertGenerator' || onlyOp === 'clip.setGenerator'
  const cap = notesOnly ? NOTES_MAX * 6 + MAX_BATCH_BYTES : generatorOnly ? GENERATOR_JSON_MAX * 2 + MAX_BATCH_BYTES : MAX_BATCH_BYTES
  if (size > cap) return { ok: false, error: 'The batch is too large.' }
  if (r.v !== OPS_VERSION) return { ok: false, error: 'Unsupported operations version.' }
  if (typeof r.label !== 'string' || !r.label || r.label.length > 200) return { ok: false, error: 'The batch needs a short label.' }
  if (!Array.isArray(r.ops) || !r.ops.length || r.ops.length > MAX_BATCH_OPS) return { ok: false, error: `A batch has 1 to ${MAX_BATCH_OPS} operations.` }
  const seen = new Set<string>()
  const ops: OpCall[] = []
  for (const o of r.ops as unknown[]) {
    const c = o as Record<string, unknown> | null
    if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id || c.id.length > 60 || seen.has(c.id) || typeof c.op !== 'string') return { ok: false, error: 'An operation is malformed.' }
    if (!c.args || typeof c.args !== 'object' || Array.isArray(c.args)) return { ok: false, error: 'An operation is malformed.' }
    if (hasReserved(c.args)) return { ok: false, error: 'An operation has a forbidden key.' }
    seen.add(c.id)
    ops.push({ id: c.id, op: c.op, args: c.args as Args })
  }
  return { ok: true, batch: { v: OPS_VERSION, label: r.label, ops } }
}

function hasReserved(v: unknown, depth = 0): boolean {
  if (!v || typeof v !== 'object') return false
  if (depth > 6) return true
  for (const [k, x] of Object.entries(v)) if (RESERVED.has(k) || hasReserved(x, depth + 1)) return true
  return false
}

const canon = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join(',')}}`
  return JSON.stringify(v) ?? 'null'
}

/** 53-bit FNV-style hash of the canonical batch and the revision: staleness detection, not a secret. */
export function planHash(batch: Batch, revision: number): string {
  const s = `${revision}|${canon(batch)}`
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)
}

const RANK: Record<Risk, number> = { safe: 0, review: 1 }

/** A person's own actions and view windows need no approval; the assistant always does. */
export const needsApproval = (source: OpSource): boolean => source === 'assistant' || source === 'index'

/**
 * Protected items are usable for the person's own actions in the editor, and for the assistant only when the
 * profile's `ai.allowProtected` is on (`aiAllowsProtected`, supplied by main; false by default). Views and the index never.
 */
export const mayUseProtected = (source: OpSource, aiAllowsProtected = false): boolean => source === 'user' || (source === 'assistant' && aiAllowsProtected)

/**
 * Validates a batch and previews its effect without changing anything. Project operations are checked
 * and applied in order on a discarded copy, so later operations see earlier ones.
 */
export function planBatch(project: Project, raw: unknown, source: OpSource, ctx: OpsContext, revision = 0): Plan {
  const empty: Plan = { ok: false, target: null, outcomes: [], risk: 'safe', needsApproval: needsApproval(source), hash: '', durationBefore: project.arrangement.duration, durationAfter: project.arrangement.duration, errors: [] }
  const parsed = parseBatch(raw)
  if (!parsed.ok) return { ...empty, errors: [parsed.error] }
  const { batch } = parsed
  const hash = planHash(batch, revision)
  const defs = batch.ops.map((o) => opByName(o.op))
  const targets = new Set(defs.map((d) => d?.target))
  if (defs.some((d) => !d)) return { ...empty, hash, errors: ['The batch has an operation that does not exist.'], outcomes: batch.ops.map((o, i) => ({ id: o.id, op: o.op, ok: !!defs[i], ...(defs[i] ? {} : { error: 'Unknown operation.' }) })) }
  if (targets.size > 1) return { ...empty, hash, errors: ['A batch changes either the project or the Library, not both.'] }
  const target = defs[0]!.target
  const outcomes: OpOutcome[] = []
  let risk: Risk = 'safe'
  let draftProject = project
  let durationAfter = project.arrangement.duration
  for (const [i, call] of batch.ops.entries()) {
    const def = defs[i]!
    const bad = checkArgs(call.args, def.params, call.op)
    const arg = bad ?? null
    let error: string | null = arg
    let effect
    if (!error) {
      const r = def.risk(call.args)
      if (RANK[r] > RANK[risk]) risk = r
      if (target === 'library') error = def.libCheck?.(call.args, ctx) ?? null
      else {
        error = def.check?.(draftProject, call.args, ctx) ?? null
        if (!error) {
          try {
            draftProject = produce(draftProject, (d) => {
              effect = def.apply!(d, call.args, ctx)
            })
          } catch (e) {
            error = (e as Error).message || 'It could not be done.'
          }
        }
      }
    }
    outcomes.push({ id: call.id, op: call.op, ok: !error, ...(error ? { error } : {}), ...(effect ? { effect } : {}) })
    if (error) break
  }
  if (target === 'project') durationAfter = draftProject.arrangement.duration
  const failed = outcomes.find((o) => !o.ok)
  return {
    ok: !failed && outcomes.length === batch.ops.length,
    target,
    outcomes,
    risk,
    needsApproval: needsApproval(source),
    hash,
    durationBefore: project.arrangement.duration,
    durationAfter,
    errors: failed ? [`${failed.op}: ${failed.error}`] : []
  }
}

/** Runs the project operations of an already planned batch on a draft (inside the store's single edit). */
export function applyProjectBatch(d: Draft<Project>, batch: Batch, ctx: OpsContext): void {
  for (const call of batch.ops) {
    const def = opByName(call.op)
    if (!def?.apply) throw new Error('Unknown operation.')
    def.apply(d, call.args, ctx)
  }
}

/** The patches a batch would make (for tests and previews of exact changes). */
export function batchPatches(project: Project, batch: Batch, ctx: OpsContext): Patch[] {
  return produceWithPatches(project, (d) => applyProjectBatch(d, batch, ctx))[1]
}

// ---- JSON schema for tool calls -------------------------------------------------------------

type Json = Record<string, unknown>
function schemaOf(s: Spec): Json {
  switch (s.t) {
    case 'str':
      return { type: 'string', ...(s.max ? { maxLength: s.max } : {}), ...(s.oneOf ? { enum: [...s.oneOf] } : {}) }
    case 'num':
      return { type: s.int ? 'integer' : 'number', minimum: s.min, maximum: s.max }
    case 'bool':
      return { type: 'boolean' }
    case 'strs':
      return { type: 'array', items: { type: 'string', maxLength: 200 }, minItems: 1, maxItems: s.max }
    case 'ref':
      return REF
    case 'refs':
      return { type: 'array', items: REF, minItems: 1, maxItems: s.max }
    case 'obj':
      return paramsSchema(s.of)
  }
}
const REF: Json = { type: 'object', properties: { scene: { type: 'string' }, panel: { type: 'string' }, clip: { type: 'string' } }, required: ['scene', 'panel', 'clip'], additionalProperties: false }
function paramsSchema(p: Record<string, Spec>): Json {
  return {
    type: 'object',
    properties: Object.fromEntries(Object.entries(p).map(([k, s]) => [k, schemaOf(s)])),
    required: Object.entries(p).filter(([, s]) => !s.optional).map(([k]) => k),
    additionalProperties: false
  }
}

/** Tool definitions for a language model: one per operation, closed schemas, version included. */
export function operationSchema(): { version: number; tools: { name: string; description: string; target: string; input_schema: Json }[] } {
  return { version: OPS_VERSION, tools: OPS.map((o) => ({ name: o.name, description: o.description, target: o.target, input_schema: paramsSchema(o.params) })) }
}
