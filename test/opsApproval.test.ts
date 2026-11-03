import assert from 'node:assert/strict'
import { test } from 'node:test'
import { APPROVAL_TTL_MS, createApprovals, type ApprovalBinding } from '../src/main/opsApproval'

const b = (over: Partial<ApprovalBinding> = {}): ApprovalBinding => ({ source: 'assistant', hash: 'abc123', ids: ['a1', 'a2'], generation: 1, usesProtected: false, ...over })

test('a token works once, for exactly its binding (id order does not matter)', () => {
  const a = createApprovals()
  const t = a.mint(b())!
  assert.ok(t)
  assert.equal(a.redeem(t, b({ ids: ['a2', 'a1', 'a1'] })), true)
  assert.equal(a.redeem(t, b()), false)
})

test('changed hash, ids, generation, source or protected flag fail and spend the token', () => {
  for (const over of [{ hash: 'zzz' }, { ids: ['a1'] }, { ids: ['a1', 'a2', 'a3'] }, { generation: 2 }, { source: 'index' }, { usesProtected: true }]) {
    const a = createApprovals({ policyAllowsProtected: () => true })
    const t = a.mint(b())!
    assert.equal(a.redeem(t, b(over)), false, JSON.stringify(over))
    assert.equal(a.redeem(t, b()), false, 'spent by the failed attempt')
  }
})

test('only the assistant and the index get tokens; junk bindings get none', () => {
  const a = createApprovals()
  for (const source of ['user', 'view', '', 'Assistant']) assert.equal(a.mint(b({ source })), null, source)
  assert.ok(a.mint(b({ source: 'index' })))
  assert.equal(a.mint(b({ hash: '' })), null)
  assert.equal(a.mint(b({ generation: 1.5 })), null)
  assert.equal(a.mint(b({ ids: [1 as unknown as string] })), null)
  assert.equal(a.mint(null as unknown as ApprovalBinding), null)
  assert.equal(a.redeem(undefined, b()), false)
  assert.equal(a.redeem({}, b()), false)
})

test('a token expires after the TTL', () => {
  let t = 1000
  const a = createApprovals({ now: () => t })
  const ok = a.mint(b())!
  const late = a.mint(b())!
  t += APPROVAL_TTL_MS - 1
  assert.equal(a.redeem(ok, b()), true)
  t += 2
  assert.equal(a.redeem(late, b()), false)
})

test('clear (lock, decoy, profile change) voids every open token', () => {
  const a = createApprovals()
  const t = a.mint(b())!
  a.clear()
  assert.equal(a.redeem(t, b()), false)
  assert.ok(a.mint(b()))
})

test('protected items need the profile setting at mint and at redeem', () => {
  let allow = false
  const a = createApprovals({ policyAllowsProtected: () => allow })
  assert.equal(a.mint(b({ usesProtected: true })), null)
  allow = true
  const t = a.mint(b({ usesProtected: true }))!
  assert.ok(t)
  allow = false
  assert.equal(a.redeem(t, b({ usesProtected: true })), false)
})

test('outstanding tokens are capped (the oldest goes first)', () => {
  const a = createApprovals()
  const first = a.mint(b({ hash: 'h0' }))!
  for (let i = 1; i <= 32; i++) a.mint(b({ hash: `h${i}` }))
  assert.equal(a.redeem(first, b({ hash: 'h0' })), false)
})
