/**
 * Suggest / Edit mode logic (AI plan L4a), pure. A model reply becomes a batch (`parseBatch`), the editor dry-runs it
 * (`planBatch`), and what failed goes back to the model as a short list of CODES only: never the model's own text,
 * never a title or id from the project (they are untrusted). Which batches Edit mode may apply without a click is
 * decided here, not by the model.
 */

import { OPS, opByName } from '../oplayer/defs'
import { operationSchema, parseBatch } from '../oplayer/plan'
import type { Batch, Plan, Spec } from '../oplayer/types'
import { cleanUntrusted } from './digest'

export const MAX_REPAIRS = 2
export const MAX_SUGGEST_ANSWER = 3000

/** The only things fed back to the model about a rejected batch. */
export const VALIDATION_CODES = ['shape', 'unknown-op', 'unknown-field', 'missing-field', 'out-of-range', 'wrong-type', 'not-found', 'protected', 'mixed-targets', 'too-large', 'other'] as const
export type ValidationCode = (typeof VALIDATION_CODES)[number]

export interface Finding {
  /** 1-based position of the operation in the batch; 0 for the batch as a whole. */
  at: number
  code: ValidationCode
  /** A registry name (never model text) or null. */
  op: string | null
}

const isCode = (c: unknown): c is ValidationCode => typeof c === 'string' && (VALIDATION_CODES as readonly string[]).includes(c)

/** Operations that remove or merge things: always need a click, in every mode. Declared per operation; an unknown name counts as destructive. */
export const isDestructiveOp = (name: string): boolean => opByName(name)?.destructive !== false

const classify = (message: string): ValidationCode => {
  const m = message.toLowerCase()
  if (m.includes('does not exist') && m.includes('operation')) return 'unknown-op'
  if (m.includes('unknown operation')) return 'unknown-op'
  if (m.includes('unknown field') || m.includes('forbidden key')) return 'unknown-field'
  if (m.includes('is required') || m.includes('needs a short label')) return 'missing-field'
  if (m.includes('must be between') || m.includes('too long') || m.includes('whole number')) return 'out-of-range'
  if (m.includes('protected') || m.includes('locked')) return 'protected'
  if (m.includes('project or the library')) return 'mixed-targets'
  if (m.includes('too large') || /a batch has \d+ to \d+/.test(m)) return 'too-large'
  if (m.includes('must be')) return 'wrong-type'
  if (m.includes('not found') || m.includes('not there') || m.includes('not available') || m.includes('no such') || m.includes('not in') || m.includes('no longer') || m.includes('exist')) return 'not-found'
  if (m.includes('not a batch') || m.includes('malformed') || m.includes('unsupported operations version')) return 'shape'
  return 'other'
}

/** The findings of a failed plan, as codes. A passing plan has none. */
export function findingsOf(plan: Plan): Finding[] {
  if (plan.ok) return []
  const out: Finding[] = []
  plan.outcomes.forEach((o, i) => {
    if (o.ok) return
    out.push({ at: i + 1, code: classify(o.error ?? ''), op: opByName(o.op) ? o.op : null })
  })
  if (!out.length) for (const e of plan.errors) out.push({ at: 0, code: classify(e), op: null })
  return out.slice(0, 10)
}

/** Cleans findings that came over a channel: only known codes and registry names survive. */
export function sanitizeFindings(v: unknown): Finding[] {
  if (!Array.isArray(v)) return []
  const out: Finding[] = []
  for (const f of v.slice(0, 10)) {
    if (!f || typeof f !== 'object') continue
    const r = f as Record<string, unknown>
    if (!isCode(r.code)) continue
    const at = typeof r.at === 'number' && Number.isInteger(r.at) && r.at >= 0 && r.at <= 99 ? r.at : 0
    const op = typeof r.op === 'string' && opByName(r.op) ? r.op : null
    out.push({ at, code: r.code, op })
  }
  return out
}

/** The user message of a repair round: codes and registry names only. */
export function repairMessage(findings: Finding[]): string {
  const lines = findings.length ? findings.map((f) => `- ${f.at ? `operation ${f.at}` : 'the batch'}${f.op ? ` (${f.op})` : ''}: ${f.code}`) : ['- the batch: other']
  return ['The app rejected your batch. Reasons (codes only):', ...lines, 'Reply again with the same JSON shape and a corrected "batch" (or without "batch" if it cannot be done).'].join('\n')
}

// ---- the reply -----------------------------------------------------------------------------------

/**
 * One closed alternative per operation: its name as the only allowed `op` and its own argument schema as `args`
 * (generated from the operation registry), so the server's grammar can only produce known operations with known,
 * in-range arguments. The app still validates everything afterwards.
 */
export function opCallSchemas(): Record<string, unknown>[] {
  return operationSchema().tools.map((t) => ({
    type: 'object',
    properties: { id: { type: 'string', maxLength: 20 }, op: { type: 'string', enum: [t.name] }, args: t.input_schema },
    required: ['id', 'op', 'args'],
    additionalProperties: false
  }))
}

/** The JSON shape the server is made to produce in Suggest and Edit modes (grammar-constrained, per-operation arguments). */
export const SUGGEST_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    answer: { type: 'string', maxLength: MAX_SUGGEST_ANSWER },
    batch: {
      type: 'object',
      properties: {
        v: { type: 'integer', minimum: 1, maximum: 1 },
        label: { type: 'string', maxLength: 200 },
        ops: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: { anyOf: opCallSchemas() }
        }
      },
      required: ['v', 'label', 'ops'],
      additionalProperties: false
    }
  },
  required: ['answer'],
  additionalProperties: false
} as const

export type SuggestParse = { ok: true; answer: string; batch: Batch | null } | { ok: false; code: ValidationCode }

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g

/** Content of a model reply to an answer plus an optional batch of the agreed shape; anything else is refused. */
export function parseSuggestReply(content: unknown): SuggestParse {
  if (typeof content !== 'string') return { ok: false, code: 'shape' }
  let v: unknown
  try {
    v = JSON.parse(content)
  } catch {
    return { ok: false, code: 'shape' }
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, code: 'shape' }
  const r = v as Record<string, unknown>
  if (Object.keys(r).some((k) => k !== 'answer' && k !== 'batch') || typeof r.answer !== 'string') return { ok: false, code: 'shape' }
  const answer = r.answer.replace(CONTROL, '').trim().slice(0, MAX_SUGGEST_ANSWER)
  let batch: Batch | null = null
  if (r.batch !== undefined && r.batch !== null) {
    const p = parseBatch(r.batch)
    if (!p.ok) return { ok: false, code: classify(p.error) }
    // The label becomes the undo step's name: plain, short text.
    batch = { ...p.batch, label: cleanUntrusted(p.batch.label, 120) || 'Assistant change' }
  }
  if (!answer && !batch) return { ok: false, code: 'shape' }
  return { ok: true, answer: answer || (batch ? batch.label : ''), batch }
}

// ---- the loop: ask, dry-run, ask again with codes (at most MAX_REPAIRS times) -------------------------

/** The facts of a plan, computed in code: each operation's before -> after line, then the montage length when it changed. */
export function planFacts(plan: Plan): string[] {
  const out = plan.outcomes.flatMap((o) => o.effect?.facts ?? [])
  if (plan.target === 'project' && Math.abs(plan.durationAfter - plan.durationBefore) >= 0.05) out.push(`Montage length: ${plan.durationBefore.toFixed(1)} s -> ${plan.durationAfter.toFixed(1)} s`)
  return out
}

/**
 * The confirmation text of a change card. Numbers come from the plan, not from the model: prose the model wrote
 * is kept only when it has no digits (it may have done the arithmetic wrong); otherwise the plan's facts replace it.
 */
export function replyFromPlan(modelAnswer: string, plan: Plan): string {
  const facts = planFacts(plan)
  if (!facts.length) return modelAnswer
  const prose = /\d/.test(modelAnswer) ? '' : modelAnswer.trim()
  return [prose, ...facts].filter(Boolean).join('\n')
}

export type Wire = { ok: true; answer: string; batch: unknown | null } | { ok: false; code: string; message: string; repairable?: boolean }
export interface LoopDeps {
  first(): Promise<Wire>
  repair(findings: Finding[]): Promise<Wire>
  /** The editor's dry run (`planBatch` against the open project and Library). */
  plan(batch: Batch): Plan
}
export type LoopResult = { ok: true; answer: string; batch: Batch | null; plan: Plan | null; repairs: number } | { ok: false; message: string; repairs: number }

export async function runSuggestLoop(d: LoopDeps): Promise<LoopResult> {
  let r = await d.first()
  for (let n = 0; ; n++) {
    let findings: Finding[]
    if (!r.ok) {
      if (!r.repairable || n >= MAX_REPAIRS) return { ok: false, message: r.message, repairs: n }
      findings = [{ at: 0, code: 'shape', op: null }]
    } else if (r.batch === null || r.batch === undefined) {
      return { ok: true, answer: r.answer, batch: null, plan: null, repairs: n }
    } else {
      // The wire batch came from main's parser; the planner checks it again, so a doubtful one is just a failed plan.
      const parsed = parseBatch(r.batch)
      const plan = parsed.ok ? d.plan(parsed.batch) : null
      if (parsed.ok && plan?.ok) return { ok: true, answer: replyFromPlan(r.answer, plan), batch: parsed.batch, plan, repairs: n }
      if (n >= MAX_REPAIRS) return { ok: false, message: 'The assistant could not produce a change that works.', repairs: n }
      findings = plan ? findingsOf(plan) : [{ at: 0, code: 'shape', op: null }]
    }
    r = await d.repair(findings)
  }
}

// ---- what Edit mode may do alone -----------------------------------------------------------------

export const MAX_AUTO_OPS = 10

/**
 * A plan is applied without a click only when the person switched on "Apply small, safe changes automatically"
 * (off by default) AND it is valid, low risk, small and touches no destructive operation. Everything else waits for Approve.
 */
export function mayAutoApply(plan: Plan, batch: Batch, autoApply: boolean): boolean {
  if (autoApply !== true || !plan.ok || plan.risk !== 'safe') return false
  if (batch.ops.length > MAX_AUTO_OPS) return false
  return !batch.ops.some((o) => isDestructiveOp(o.op))
}

/** The batch with only the operations the person left ticked (order kept). Null when nothing is ticked. */
export function subsetBatch(batch: Batch, keep: ReadonlySet<string>): Batch | null {
  const ops = batch.ops.filter((o) => keep.has(o.id))
  return ops.length === 0 ? null : { ...batch, ops }
}

// ---- prompt text ---------------------------------------------------------------------------------

const typeOf = (s: Spec): string => {
  switch (s.t) {
    case 'str':
      return s.oneOf ? s.oneOf.map((x) => `"${x}"`).join('|') : 'text'
    case 'num':
      return s.int ? `int ${s.min}..${s.max}` : `number ${s.min}..${s.max}`
    case 'bool':
      return 'bool'
    case 'strs':
      return 'texts[]'
    case 'ref':
      return '{scene,panel,clip}'
    case 'refs':
      return '{scene,panel,clip}[]'
    case 'obj':
      return `{${Object.entries(s.of).map(([k, x]) => `${k}${x.optional ? '?' : ''}:${typeOf(x)}`).join(', ')}}`
  }
}

/** One line per operation with typed arguments (`?` = optional): what the model may put in a batch. */
export function describeToolsTyped(): string {
  return OPS.map((o) => `- ${o.name}(${Object.entries(o.params).map(([k, s]) => `${k}${s.optional ? '?' : ''}:${typeOf(s)}`).join(', ')}): ${o.description}`).join('\n')
}
