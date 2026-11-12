import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  avatarHue,
  cleanDisplayName,
  displayNameProblem,
  initials,
  needsNamePrompt,
  normalizeProfile,
  signInMethods,
  startRoute,
  tileAction,
  unlockMethodOf
} from '../src/shared/profile'
import { initialSetup, normalizeSetup, startupPrompt } from '../src/shared/setup'

test('display names are trimmed, 1–40 characters, and anything else is refused', () => {
  assert.equal(cleanDisplayName('  Sam  '), 'Sam')
  assert.equal(cleanDisplayName('Sam\t  Lee'), 'Sam Lee')
  assert.equal(cleanDisplayName('a'), 'a')
  assert.equal(cleanDisplayName('x'.repeat(40)), 'x'.repeat(40))
  assert.equal(cleanDisplayName('x'.repeat(41)), null)
  assert.equal(cleanDisplayName('   '), null)
  assert.equal(cleanDisplayName(''), null)
  assert.equal(cleanDisplayName(42), null)
  assert.equal(cleanDisplayName(null), null)
  // Control and direction-override characters are removed, not counted.
  assert.equal(cleanDisplayName('Al‮ex\u0007'), 'Alex')
  assert.equal(cleanDisplayName('​'), null)
  // Counted in characters, not UTF-16 units.
  assert.equal(cleanDisplayName('😀'.repeat(40)), '😀'.repeat(40))
  assert.match(displayNameProblem('')!, /Type a name/)
  assert.match(displayNameProblem('y'.repeat(41))!, /40/)
  assert.equal(displayNameProblem(' Jo '), null)
})

test('saved profiles are checked field by field', () => {
  assert.deepEqual(normalizeProfile(undefined), { displayName: null, autoOpen: false })
  assert.deepEqual(normalizeProfile({ displayName: ' Kim ', autoOpen: true, pin: '1234' }), { displayName: 'Kim', autoOpen: true })
  assert.deepEqual(normalizeProfile({ displayName: 'z'.repeat(80), autoOpen: 'yes' }), { displayName: null, autoOpen: false })
})

test('avatar initials and colour come from the name', () => {
  assert.equal(initials('sam'), 'S')
  assert.equal(initials('Sam Lee'), 'SL')
  assert.equal(initials('Ana Maria de Souza'), 'AS')
  assert.equal(initials('  '), '?')
  assert.equal(avatarHue('Sam'), avatarHue(' sam '))
  for (const n of ['A', 'Sam', 'Zoë Ng']) assert.ok(avatarHue(n) >= 0 && avatarHue(n) < 360)
})

const base = { mode: 'pin' as const, hasMaster: false, hasRecoveryKey: false, questions: [] as string[], lockedOut: false }

test('only configured sign-in methods are offered, primary first', () => {
  assert.deepEqual(signInMethods(base), ['pin'])
  assert.deepEqual(signInMethods({ ...base, mode: 'password' }), ['password'])
  assert.deepEqual(signInMethods({ ...base, hasMaster: true, hasRecoveryKey: true }), ['pin', 'master', 'recovery'])
  assert.deepEqual(signInMethods({ ...base, mode: 'password', hasRecoveryKey: true, questions: ['a', 'b', 'c'] }), ['password', 'recovery', 'questions'])
  // No lock: nothing to sign in with.
  assert.deepEqual(signInMethods({ ...base, mode: 'off' }), [])
})

test('a due password rule takes the PIN away', () => {
  assert.deepEqual(signInMethods({ ...base, hasMaster: true, hasRecoveryKey: true, passwordRequired: true }), ['master', 'recovery'])
  assert.deepEqual(signInMethods({ ...base, mode: 'password', hasMaster: true, passwordRequired: true }), ['password', 'master'])
})

test('after a lockout only the master password and recovery key are offered', () => {
  const all = { ...base, hasMaster: true, hasRecoveryKey: true, questions: ['a', 'b', 'c'] }
  assert.deepEqual(signInMethods({ ...all, lockedOut: true }), ['master', 'recovery'])
  assert.deepEqual(signInMethods({ ...base, lockedOut: true }), [])
  assert.deepEqual(signInMethods({ ...all, mode: 'password', lockedOut: true }), ['master', 'recovery'])
  assert.deepEqual(signInMethods({ ...base, mode: 'password', hasRecoveryKey: true, lockedOut: true }), ['recovery'])
})

test('PIN and password use the primary wrap; the others their own', () => {
  assert.equal(unlockMethodOf('pin'), 'primary')
  assert.equal(unlockMethodOf('password'), 'primary')
  assert.equal(unlockMethodOf('master'), 'master')
  assert.equal(unlockMethodOf('recovery'), 'recovery')
  assert.equal(unlockMethodOf('questions'), 'questions')
})

test('home page routing: lock, no lock, open automatically, no name yet', () => {
  const r = (o: Partial<Parameters<typeof startRoute>[0]>): string =>
    startRoute({ hasLock: false, hasName: true, autoOpen: false, setupWillAsk: false, ...o })
  assert.equal(r({}), 'home')
  assert.equal(r({ autoOpen: true }), 'app')
  // With a lock the unlock screen (which already lists the profile tiles) comes first: one picker, never two.
  assert.equal(r({ hasLock: true }), 'unlock')
  assert.equal(r({ hasLock: true, autoOpen: true }), 'unlock')
  // Upgraded without a lock: the name first; a locked one is asked after unlocking.
  assert.equal(r({ hasName: false }), 'name')
  assert.equal(r({ hasName: false, autoOpen: true }), 'name')
  assert.equal(r({ hasName: false, hasLock: true }), 'unlock')
  // A new install goes straight to setup, which asks the name.
  assert.equal(r({ hasName: false, setupWillAsk: true }), 'app')
  assert.equal(tileAction(true), 'unlock')
  assert.equal(tileAction(false), 'open')
})

test('the name prompt is shown once, for upgraded settings without a name', () => {
  // Settings from 1.2.x have no setup record: an existing install, which gets the intro, not the setup.
  const upgraded = normalizeSetup(undefined, null)
  assert.equal(upgraded.kind, 'existing')
  assert.equal(startupPrompt(upgraded), 'intro')
  const ask = (hasName: boolean, setup = upgraded, setupOpen = false, unlocked = true): boolean =>
    needsNamePrompt({ hasName, unlocked, setupOpen, setupWillOpen: startupPrompt(setup) === 'setup' })
  assert.equal(ask(false), true)
  // Once the name is saved it isn't asked again (also after the intro was dismissed).
  assert.equal(ask(true), false)
  assert.equal(ask(true, { ...upgraded, status: 'skipped' }), false)
  // Not while locked: asked after unlocking.
  assert.equal(ask(false, upgraded, false, false), false)
  // A new install: setup asks it on its first page, so no separate prompt.
  assert.equal(ask(false, initialSetup('new')), false)
  assert.equal(ask(false, { ...initialSetup('new'), status: 'done' }, true), false)
  // Setup closed (finished or skipped) without a name: asked then.
  assert.equal(ask(false, { ...initialSetup('new'), status: 'skipped' }), true)
})
