// Sandboxed expression interpreter (own small dialect; NOT After Effects compatible).
// Pure TypeScript: no eval/Function, no globals, no file/network/process access.
// Source text -> tokens -> AST -> tree-walking evaluator with step/depth/length budgets.

export type Expr =
  | { k: 'num'; v: number }
  | { k: 'id'; name: string }
  | { k: 'un'; op: '-' | '!'; a: Expr }
  | { k: 'bin'; op: string; a: Expr; b: Expr }
  | { k: 'cond'; c: Expr; a: Expr; b: Expr }
  | { k: 'call'; name: string; args: Expr[] }

export const BUDGETS = { maxSource: 1000, maxDepth: 32, maxSteps: 2000, maxNodes: 400 } as const

export class ExprError extends Error {
  readonly code: 'syntax' | 'budget' | 'denied' | 'unknown' | 'arity'
  constructor(code: 'syntax' | 'budget' | 'denied' | 'unknown' | 'arity', message: string) {
    super(message)
    this.code = code
  }
}

type Tok = { t: 'num' | 'id' | 'op' | 'end'; s: string; v?: number }

function lex(src: string): Tok[] {
  if (src.length > BUDGETS.maxSource) throw new ExprError('budget', `Expression longer than ${BUDGETS.maxSource} characters`)
  const out: Tok[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue }
    if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i))
      if (!m) throw new ExprError('syntax', `Bad number at ${i}`)
      out.push({ t: 'num', s: m[0], v: Number(m[0]) })
      i += m[0].length
      continue
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))!
      out.push({ t: 'id', s: m[0] })
      i += m[0].length
      continue
    }
    const two = src.slice(i, i + 2)
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) { out.push({ t: 'op', s: two }); i += 2; continue }
    if ('+-*/%<>!?:(),'.includes(c)) { out.push({ t: 'op', s: c }); i++; continue }
    throw new ExprError('syntax', `Unexpected character '${c}' at ${i}`)
  }
  out.push({ t: 'end', s: '' })
  return out
}

const PREC: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 }

export function parse(src: string): Expr {
  const toks = lex(src)
  let p = 0
  let nodes = 0
  const peek = () => toks[p]
  const take = () => toks[p++]
  const node = <T extends Expr>(e: T, depth: number): T => {
    if (++nodes > BUDGETS.maxNodes) throw new ExprError('budget', 'Expression has too many parts')
    if (depth > BUDGETS.maxDepth) throw new ExprError('budget', 'Expression is nested too deeply')
    return e
  }
  const expectOp = (s: string) => { const t = take(); if (t.t !== 'op' || t.s !== s) throw new ExprError('syntax', `Expected '${s}'`) }

  function ternary(d: number): Expr {
    const c = binary(1, d)
    if (peek().t === 'op' && peek().s === '?') {
      take()
      const a = ternary(d + 1)
      expectOp(':')
      const b = ternary(d + 1)
      return node({ k: 'cond', c, a, b }, d)
    }
    return c
  }
  function binary(min: number, d: number): Expr {
    let lhs = unary(d)
    for (;;) {
      const t = peek()
      const pr = t.t === 'op' ? PREC[t.s] : undefined
      if (pr === undefined || pr < min) return lhs
      take()
      const rhs = binary(pr + 1, d + 1)
      lhs = node({ k: 'bin', op: t.s, a: lhs, b: rhs }, d)
    }
  }
  function unary(d: number): Expr {
    const t = peek()
    if (t.t === 'op' && (t.s === '-' || t.s === '!')) { take(); return node({ k: 'un', op: t.s as '-' | '!', a: unary(d + 1) }, d) }
    return primary(d)
  }
  function primary(d: number): Expr {
    const t = take()
    if (t.t === 'num') return node({ k: 'num', v: t.v as number }, d)
    if (t.t === 'id') {
      if (peek().t === 'op' && peek().s === '(') {
        take()
        const args: Expr[] = []
        if (!(peek().t === 'op' && peek().s === ')')) {
          for (;;) {
            args.push(ternary(d + 1))
            if (peek().t === 'op' && peek().s === ',') { take(); continue }
            break
          }
        }
        expectOp(')')
        return node({ k: 'call', name: t.s, args }, d)
      }
      return node({ k: 'id', name: t.s }, d)
    }
    if (t.t === 'op' && t.s === '(') { const e = ternary(d + 1); expectOp(')'); return e }
    throw new ExprError('syntax', t.t === 'end' ? 'Unexpected end of expression' : `Unexpected '${t.s}'`)
  }

  if (toks.length === 1) throw new ExprError('syntax', 'Empty expression')
  const e = ternary(0)
  if (peek().t !== 'end') throw new ExprError('syntax', `Unexpected '${peek().s}'`)
  return e
}

/** Seeded deterministic noise in [-1, 1] (integer hash; same on every machine). */
export function hashNoise(seed: number, n: number): number {
  let h = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n | 0, 0xc2b2ae35)) | 0
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return ((h >>> 0) / 0xffffffff) * 2 - 1
}

/** Smooth value noise over time: wiggle(freq, amp) oscillates in [-amp, amp] around 0. */
export function wiggle(seed: number, time: number, freq: number, amp: number): number {
  const x = time * freq
  const i = Math.floor(x)
  const f = x - i
  const s = f * f * (3 - 2 * f)
  return (hashNoise(seed, i) * (1 - s) + hashNoise(seed, i + 1) * s) * amp
}

export interface EvalContext {
  time: number
  frame: number
  fps: number
  /** current un-expressed property value */
  value: number
  /** seed for wiggle/noise (binding id hash) */
  seed: number
  /** audio-envelope reader (universal modulation); name -> 0..1 at `time`. Missing = 0. */
  audio?: (name: string, time: number) => number
}

const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b)
type Fn = { arity: [number, number]; f: (c: EvalContext, a: number[]) => number }
const FUNCS: Record<string, Fn> = {
  sin: { arity: [1, 1], f: (_, a) => Math.sin(a[0]) },
  cos: { arity: [1, 1], f: (_, a) => Math.cos(a[0]) },
  abs: { arity: [1, 1], f: (_, a) => Math.abs(a[0]) },
  sqrt: { arity: [1, 1], f: (_, a) => Math.sqrt(a[0]) },
  floor: { arity: [1, 1], f: (_, a) => Math.floor(a[0]) },
  ceil: { arity: [1, 1], f: (_, a) => Math.ceil(a[0]) },
  round: { arity: [1, 1], f: (_, a) => Math.round(a[0]) },
  min: { arity: [2, 2], f: (_, a) => Math.min(a[0], a[1]) },
  max: { arity: [2, 2], f: (_, a) => Math.max(a[0], a[1]) },
  pow: { arity: [2, 2], f: (_, a) => Math.pow(a[0], a[1]) },
  mod: { arity: [2, 2], f: (_, a) => (a[1] === 0 ? 0 : ((a[0] % a[1]) + a[1]) % a[1]) },
  clamp: { arity: [3, 3], f: (_, a) => clamp(a[0], a[1], a[2]) },
  lerp: { arity: [3, 3], f: (_, a) => a[0] + (a[1] - a[0]) * a[2] },
  smoothstep: { arity: [3, 3], f: (_, a) => { const t = clamp((a[2] - a[0]) / (a[1] - a[0] || 1), 0, 1); return t * t * (3 - 2 * t) } },
  noise: { arity: [1, 1], f: (c, a) => hashNoise(c.seed, Math.floor(a[0])) },
  wiggle: { arity: [2, 2], f: (c, a) => wiggle(c.seed, c.time, a[0], a[1]) },
  // audio(i): i-th audio envelope slot 0..1 (universal modulation source). Name table is the caller's.
  audio: { arity: [1, 1], f: (c, a) => (c.audio ? c.audio(String(Math.floor(a[0])), c.time) : 0) },
}
const VARS: Record<string, (c: EvalContext) => number> = {
  time: c => c.time, frame: c => c.frame, fps: c => c.fps, value: c => c.value, pi: () => Math.PI,
}

/** Names the language knows; everything else (process, require, constructor, __proto__...) is 'unknown'. */
export const FUNCTION_NAMES: readonly string[] = Object.keys(FUNCS)
export const VARIABLE_NAMES: readonly string[] = Object.keys(VARS)
const DENIED = new Set(['process', 'require', 'import', 'eval', 'Function', 'constructor', 'prototype', '__proto__', 'globalThis', 'window', 'fetch', 'XMLHttpRequest', 'fs', 'child_process'])

/** Arithmetic/comparison operators (division and modulo by zero give 0; comparisons give 1/0). */
function binaryOp(op: string, a: number, b: number): number {
  switch (op) {
    case '+': return a + b
    case '-': return a - b
    case '*': return a * b
    case '/': return b === 0 ? 0 : a / b
    case '%': return b === 0 ? 0 : a % b
    case '<': return a < b ? 1 : 0
    case '>': return a > b ? 1 : 0
    case '<=': return a <= b ? 1 : 0
    case '>=': return a >= b ? 1 : 0
    case '==': return a === b ? 1 : 0
    case '!=': return a !== b ? 1 : 0
  }
  throw new ExprError('syntax', `Bad operator ${op}`)
}

export function evaluate(ast: Expr, ctx: EvalContext): number {
  let steps = 0
  const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
  const run = (e: Expr, depth: number): number => {
    if (++steps > BUDGETS.maxSteps) throw new ExprError('budget', 'Expression took too many steps')
    if (depth > BUDGETS.maxDepth) throw new ExprError('budget', 'Expression is nested too deeply')
    switch (e.k) {
      case 'num': return e.v
      case 'id':
        if (DENIED.has(e.name)) throw new ExprError('denied', `'${e.name}' is not available in expressions`)
        if (!own(VARS, e.name)) throw new ExprError('unknown', `Unknown name '${e.name}'`)
        return VARS[e.name](ctx)
      case 'un': { const a = run(e.a, depth + 1); return e.op === '-' ? -a : a ? 0 : 1 }
      case 'cond': return run(e.c, depth + 1) ? run(e.a, depth + 1) : run(e.b, depth + 1)
      case 'bin': {
        if (e.op === '&&') return run(e.a, depth + 1) && run(e.b, depth + 1) ? 1 : 0
        if (e.op === '||') return run(e.a, depth + 1) || run(e.b, depth + 1) ? 1 : 0
        const a = run(e.a, depth + 1), b = run(e.b, depth + 1)
        return binaryOp(e.op, a, b)
      }
      case 'call': {
        if (DENIED.has(e.name)) throw new ExprError('denied', `'${e.name}' is not available in expressions`)
        if (!own(FUNCS, e.name)) throw new ExprError('unknown', `Unknown function '${e.name}'`)
        const fn = FUNCS[e.name]
        if (e.args.length < fn.arity[0] || e.args.length > fn.arity[1]) throw new ExprError('arity', `${e.name} takes ${fn.arity[0]} argument(s)`)
        return fn.f(ctx, e.args.map(a => run(a, depth + 1)))
      }
    }
  }
  const v = run(ast, 0)
  return Number.isFinite(v) ? v : 0
}
