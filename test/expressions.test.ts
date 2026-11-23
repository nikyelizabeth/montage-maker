import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, evaluate, ExprError, BUDGETS, checkSource, evalBinding, putBinding, setBindingEnabled, removeBinding, hashNoise, type ExprBinding } from '../src/shared/expressions'

const ctx = { time: 2, frame: 60, fps: 30, value: 10, seed: 7 }
const ev = (s: string) => evaluate(parse(s), ctx)
const code = (s: string) => { try { ev(s); return 'ok' } catch (e) { return e instanceof ExprError ? e.code : 'other' } }

test('arithmetic, precedence, ternary, variables', () => {
  assert.equal(ev('1 + 2 * 3'), 7)
  assert.equal(ev('(1 + 2) * 3'), 9)
  assert.equal(ev('time > 1 ? value * 2 : 0'), 20)
  assert.equal(ev('clamp(frame / fps * 10, 0, 15)'), 15)
  assert.equal(ev('1 / 0'), 0)
})

test('sandbox denies file/network/process names with real error codes', () => {
  for (const s of ['process', 'require("fs")', 'fetch("http://x")', 'constructor', '__proto__', 'globalThis', 'eval("1")', 'child_process']) {
    const c = code(s)
    assert.ok(c === 'denied' || c === 'syntax', `${s} -> ${c}`)
    assert.notEqual(c, 'ok')
  }
  assert.equal(code('process'), 'denied')
  assert.equal(code('fetch(1)'), 'denied')
  assert.equal(code('toString'), 'unknown')
  assert.equal(code('foo(1)'), 'unknown')
  assert.equal(code('sin()'), 'arity')
  assert.equal(code('time.constructor'), 'syntax')
  assert.equal(code('a["b"]'), 'syntax')
})

test('budgets: length, depth, steps', () => {
  assert.throws(() => parse('1+'.repeat(600) + '1'), (e: ExprError) => e.code === 'budget')
  assert.throws(() => parse('('.repeat(200) + '1' + ')'.repeat(200)), (e: ExprError) => e.code === 'budget')
  const wide = Array(BUDGETS.maxNodes).fill('1').join('+')
  assert.ok(wide.length <= BUDGETS.maxSource)
  assert.throws(() => parse(wide + '+1'), (e: ExprError) => e.code === 'budget')
})

test('wiggle and noise are deterministic per seed', () => {
  const a = evaluate(parse('wiggle(3, 5)'), ctx)
  assert.equal(a, evaluate(parse('wiggle(3, 5)'), { ...ctx }))
  assert.notEqual(a, evaluate(parse('wiggle(3, 5)'), { ...ctx, seed: 8 }))
  assert.ok(Math.abs(a) <= 5)
  assert.equal(hashNoise(1, 2), hashNoise(1, 2))
  assert.ok(Math.abs(hashNoise(1, 99)) <= 1)
})

test('audio envelope reads through the supplied reader', () => {
  assert.equal(evaluate(parse('audio(0) * 100'), ctx), 0)
  assert.equal(evaluate(parse('audio(0) * 100'), { ...ctx, audio: (n, t) => (n === '0' ? 0.5 + t / 100 : 0) }), 52)
})

test('binding round-trip, enable/disable, error falls back to base', () => {
  const b: ExprBinding = { id: 'b1', target: 'L1.opacity', source: 'value * 0.5', enabled: true }
  let list = putBinding([], b)
  const c = { time: 0, frame: 0, fps: 30 }
  assert.deepEqual(evalBinding(list[0], 80, c), { ok: true, value: 40 })
  list = setBindingEnabled(list, 'b1', false)
  assert.deepEqual(evalBinding(list[0], 80, c), { ok: true, value: 80 })
  assert.equal(list[0].enabled === false && b.enabled === true, true) // immutable
  const bad = evalBinding({ ...b, source: 'process' }, 80, c)
  assert.equal(bad.ok, false)
  assert.equal(bad.value, 80)
  assert.equal(checkSource('1 +'), 'Unexpected end of expression')
  assert.equal(removeBinding(list, 'b1').length, 0)
})

test('fuzz: malformed source never escapes ExprError', () => {
  let seed = 12345
  const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 0
  const alphabet = '0123456789+-*/%()<>=!&|?:,. abcsinwgle_\'"`{}[];\\@#$^~'
  for (let n = 0; n < 500; n++) {
    let s = ''
    const len = rnd() % 40
    for (let i = 0; i < len; i++) s += alphabet[rnd() % alphabet.length]
    try { ev(s) } catch (e) { assert.ok(e instanceof ExprError, `non-ExprError for ${JSON.stringify(s)}: ${e}`) }
  }
})
