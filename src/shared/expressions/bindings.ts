import { ExprError, evaluate, parse, type EvalContext, type Expr } from './interpreter'

/** A binding attaches one expression to one animatable property (`target` = "<layerId>.<prop>"). */
export interface ExprBinding {
  id: string
  target: string
  source: string
  enabled: boolean
}

export type BindingResult = { ok: true; value: number } | { ok: false; value: number; error: string }

/** Stable 32-bit seed from the binding id so wiggle/noise are deterministic per binding. */
export function seedFor(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return h | 0
}

/** Parse-check only; returns an error message or null. Never throws. */
export function checkSource(source: string): string | null {
  try { parse(source); return null } catch (e) { return e instanceof ExprError ? e.message : 'Invalid expression' }
}

const astCache = new Map<string, Expr>()

/**
 * Evaluate a binding. A disabled binding, or any error (syntax, budget, denied, unknown),
 * returns the un-expressed `base` value with the error text: a broken expression never breaks render.
 */
export function evalBinding(b: ExprBinding, base: number, ctx: Omit<EvalContext, 'value' | 'seed'>): BindingResult {
  if (!b.enabled) return { ok: true, value: base }
  try {
    let ast = astCache.get(b.source)
    if (!ast) {
      ast = parse(b.source)
      if (astCache.size > 256) astCache.clear()
      astCache.set(b.source, ast)
    }
    return { ok: true, value: evaluate(ast, { ...ctx, value: base, seed: seedFor(b.id) }) }
  } catch (e) {
    return { ok: false, value: base, error: e instanceof ExprError ? e.message : 'Expression failed' }
  }
}

// Immutable list edits; each returns a new list so the caller records ONE undo step per call.
export function putBinding(list: readonly ExprBinding[], b: ExprBinding): ExprBinding[] {
  const i = list.findIndex(x => x.id === b.id)
  return i < 0 ? [...list, b] : list.map((x, j) => (j === i ? b : x))
}
export function setBindingEnabled(list: readonly ExprBinding[], id: string, enabled: boolean): ExprBinding[] {
  return list.map(x => (x.id === id ? { ...x, enabled } : x))
}
export function removeBinding(list: readonly ExprBinding[], id: string): ExprBinding[] {
  return list.filter(x => x.id !== id)
}
