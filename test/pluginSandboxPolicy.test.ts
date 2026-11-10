// RH-2 boundary policy (src/shared/sandbox/policy.ts): trust levels, network allow bound to the binary, grants vs deny
// roots, quarantine, protected-project restriction, launch request and path containment.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  TRUSTED_WARNING, allowNetwork, brokerAllows, containerNameFor, effectiveProjectPolicy, elevateToTrusted, grantFolder,
  isPathInside, launchPolicy, loadDecision, networkAllowed, newSubject, normalizeWinPath, recordCrash, recordViolation,
  releaseQuarantine, revokeFolder, revokeNetwork, setBlocked, updateBinary, type LoadContext,
} from '../src/shared/sandbox/policy'

const DENY = ['C:\\Users\\u\\AppData\\Roaming\\Montage Maker Dev', 'D:\\Projects\\Song']
const ctx = (over: Partial<LoadContext> = {}): LoadContext => ({ protectedProject: false, projectPolicy: 'any', protectedSessionUnlocked: false, denyRoots: DENY, ...over })
const plug = () => newSubject({ id: 'vst3:acme.verb', kind: 'vst3', name: 'Verb', binaryHash: 'h1', dataRoots: ['C:\\Users\\u\\Documents\\Acme\\Presets'] })

test('new subjects are Sandboxed, offline, unquarantined', () => {
  const s = plug()
  assert.equal(s.trust, 'sandboxed')
  assert.equal(networkAllowed(s), false)
  assert.equal(s.quarantine, null)
  const d = loadDecision(s, ctx())
  assert.ok(d.load)
  assert.equal(d.launch.sandboxed, true)
  assert.deepEqual(d.launch.capabilities, [])
  assert.equal(d.launch.allowChildProcesses, false)
  assert.match(d.launch.containerName ?? '', /^MontageMirage\.Plugin\.[0-9a-f]{16}$/)
})

test('Trusted needs the exact confirmed warning', () => {
  assert.throws(() => elevateToTrusted(plug(), 'ok'))
  const t = elevateToTrusted(plug(), TRUSTED_WARNING)
  assert.equal(t.trust, 'trusted')
  const d = loadDecision(t, ctx())
  assert.ok(d.load)
  assert.equal(d.launch.sandboxed, false)
  assert.equal(d.launch.containerName, null)
  assert.equal(d.launch.allowChildProcesses, true)
})

test('Trusted is refused while a protected profile is unlocked', () => {
  const d = loadDecision(elevateToTrusted(plug(), TRUSTED_WARNING), ctx({ protectedSessionUnlocked: true }))
  assert.equal(d.load, false)
})

test('Blocked and quarantined never load; release restores the stored level', () => {
  assert.equal(loadDecision(setBlocked(plug()), ctx()).load, false)
  const crashed = recordCrash(plug(), 'access violation', '2026-11-10T00:00:00Z')
  assert.deepEqual(loadDecision(crashed, ctx()), { load: false, reason: 'quarantined after crash' })
  const viol = recordViolation(elevateToTrusted(plug(), TRUSTED_WARNING), 'broker denied', 't')
  assert.equal(loadDecision(viol, ctx()).load, false)
  assert.equal(releaseQuarantine(viol).trust, 'trusted')
})

test('network allow: per plugin, bound to the binary, revocable, never in protected projects', () => {
  const on = allowNetwork(plug())
  assert.equal(networkAllowed(on), true)
  const d = loadDecision(on, ctx())
  assert.ok(d.load)
  assert.deepEqual(d.launch.capabilities, ['internetClient'])
  assert.equal(networkAllowed(updateBinary(on, 'h2')), false, 'updated binary asks again')
  assert.equal(networkAllowed(revokeNetwork(on)), false)
  const p = loadDecision(on, ctx({ protectedProject: true, projectPolicy: 'sandboxed-only' }))
  assert.ok(p.load)
  assert.deepEqual(p.launch.capabilities, [])
})

test('protected projects: sandboxed-only by default, built-in-only refuses all, any is not allowed', () => {
  assert.equal(effectiveProjectPolicy(true, 'any'), 'sandboxed-only')
  assert.equal(effectiveProjectPolicy(true, undefined), 'sandboxed-only')
  assert.equal(effectiveProjectPolicy(true, 'built-in-only'), 'built-in-only')
  assert.equal(effectiveProjectPolicy(false, undefined), 'any')
  const t = elevateToTrusted(plug(), TRUSTED_WARNING)
  assert.equal(loadDecision(t, ctx({ protectedProject: true, projectPolicy: 'any' })).load, false)
  assert.equal(loadDecision(plug(), ctx({ protectedProject: true, projectPolicy: 'built-in-only' })).load, false)
  assert.equal(loadDecision(plug(), ctx({ protectedProject: true, projectPolicy: 'sandboxed-only' })).load, true)
})

test('grants: no drive roots, nothing inside or containing a deny root, revocable', () => {
  assert.throws(() => grantFolder(plug(), 'E:\\', DENY))
  assert.throws(() => grantFolder(plug(), 'D:\\Projects\\Song\\Audio', DENY))
  assert.throws(() => grantFolder(plug(), 'C:\\Users\\u', DENY), 'contains Mirage data')
  assert.throws(() => grantFolder(plug(), 'samples', DENY))
  const g = grantFolder(plug(), 'E:\\Samples\\Drums\\', DENY)
  assert.deepEqual(g.grants, ['e:\\samples\\drums'])
  const pol = launchPolicy(g, ctx())
  assert.ok(brokerAllows(pol, 'E:\\Samples\\Drums\\kick.wav'))
  assert.ok(brokerAllows(pol, 'c:/users/u/documents/acme/presets/a.fxp'))
  assert.equal(brokerAllows(pol, 'E:\\Samples\\DrumsX\\kick.wav'), false)
  assert.equal(brokerAllows(pol, 'E:\\Samples\\Drums\\..\\secret.txt'), false)
  assert.equal(brokerAllows(pol, 'E:\\Samples\\Drums\\kick.wav:hidden'), false)
  assert.equal(brokerAllows(pol, '\\\\server\\share\\x.wav'), false)
  assert.equal(brokerAllows(launchPolicy(revokeFolder(g, 'e:\\samples\\drums'), ctx()), 'E:\\Samples\\Drums\\kick.wav'), false)
})

test('deny roots win over a data root that overlaps them', () => {
  const s = newSubject({ id: 'x', kind: 'extension', name: 'x', binaryHash: 'h', dataRoots: ['D:\\Projects\\Song\\plug'] })
  const pol = launchPolicy(s, ctx())
  assert.deepEqual(pol.grantRoots, [])
  assert.equal(brokerAllows(pol, 'D:\\Projects\\Song\\plug\\a'), false)
})

test('path normalisation and separator-bounded containment', () => {
  assert.equal(normalizeWinPath('C:/A/./b/../C/'), 'c:\\a\\c')
  assert.equal(normalizeWinPath('\\\\?\\C:\\a'), 'c:\\a')
  assert.equal(normalizeWinPath('C:\\keys. '), 'c:\\keys')
  assert.equal(normalizeWinPath('C:\\..\\x'), null)
  assert.equal(normalizeWinPath('C:\\a\\...\\x'), null)
  assert.equal(normalizeWinPath('\\\\.\\pipe\\x'), null)
  assert.equal(normalizeWinPath('C:\\a\0b'), null)
  assert.equal(isPathInside('C:\\a', 'C:\\ab'), false)
  assert.equal(isPathInside('C:\\a', 'c:\\A\\b'), true)
  assert.equal(isPathInside('C:\\a', 'C:\\a'), true)
})

test('container name is per plugin and per binary', () => {
  assert.equal(containerNameFor('a', 'h'), containerNameFor('a', 'h'))
  assert.notEqual(containerNameFor('a', 'h'), containerNameFor('a', 'h2'))
  assert.notEqual(containerNameFor('a', 'h'), containerNameFor('b', 'h'))
  assert.ok(containerNameFor('a', 'h').length <= 64)
})
