import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signOutAction, signOutOffer, type RunningWork, type SignOutChoice } from '../src/shared/signOut'

test('offer: question only when work is running; protected defaults to pause with a warning', () => {
  assert.deepEqual(signOutOffer('none'), { ask: false, defaultChoice: 'pause', warnKeep: false })
  assert.deepEqual(signOutOffer('unprotected'), { ask: true, defaultChoice: 'keep', warnKeep: false })
  assert.deepEqual(signOutOffer('protected'), { ask: true, defaultChoice: 'pause', warnKeep: true })
})

test('action table: job kinds x choice x warning accepted', () => {
  const rows: [RunningWork, SignOutChoice, boolean, boolean][] = [
    // work, choice, acknowledged, lingers
    ['none', 'keep', true, false],
    ['none', 'pause', false, false],
    ['unprotected', 'keep', false, true],
    ['unprotected', 'keep', true, true],
    ['unprotected', 'pause', false, false],
    ['protected', 'keep', false, false],
    ['protected', 'keep', true, true],
    ['protected', 'pause', true, false]
  ]
  for (const [work, choice, ack, linger] of rows) {
    const a = signOutAction(work, choice, ack)
    assert.equal(a.linger, linger, `${work}/${choice}/${ack}`)
    assert.equal(a.pauseAndLock, !linger, `${work}/${choice}/${ack}`)
  }
})
