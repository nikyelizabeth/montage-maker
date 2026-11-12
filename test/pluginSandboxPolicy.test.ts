// RH-2 boundary policy (src/shared/sandbox/policy.ts): trust levels, network allow bound to the binary, grants vs deny
// roots, quarantine, protected-project restriction, launch request and path containment.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  NETWORK_ALLOW_WARNING, TRUSTED_WARNING, allowNetwork, loopbackStatusText, brokerAllows, containerNameFor, effectiveProjectPolicy, elevateToTrusted, grantFolder,
  isPathInside, launchPolicy, loadDecision, networkAllowed, newSubject, normalizeWinPath, recordCrash, recordViolation,
  releaseQuarantine, revokeFolder, revokeNetwork, setBlocked, updateBinary, type LoadContext,
  MAX_KNOWN_CONTAINERS, MAX_ROOTS_PER_SUBJECT, MAX_STORE_CHARS, MAX_SUBJECTS, normalizeStore, normalizeSubjects,
  rememberContainerNames, staleContainerNames,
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

test('network allow needs the exact confirmed prompt, which says local services are reachable (RH-2c)', () => {
  assert.throws(() => allowNetwork(plug(), 'ok'))
  assert.throws(() => allowNetwork(plug(), TRUSTED_WARNING))
  assert.match(NETWORK_ALLOW_WARNING, /anywhere on the internet/)
  assert.match(NETWORK_ALLOW_WARNING, /services running on this computer/)
  assert.doesNotMatch(NETWORK_ALLOW_WARNING, /incognito/i)
  assert.match(loopbackStatusText(false), /reachable/)
  assert.match(loopbackStatusText(true), /blocked/)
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
  const on = allowNetwork(plug(), NETWORK_ALLOW_WARNING)
  assert.equal(networkAllowed(on), true)
  const d = loadDecision(on, ctx())
  assert.ok(d.load)
  assert.deepEqual(d.launch.capabilities, ['internetClient'])
  // Measured: LPAC cannot create a socket even with internetClient, so network-allowed runs as plain AppContainer.
  assert.equal(d.launch.lessPrivileged, false)
  const off = loadDecision(plug(), ctx())
  assert.ok(off.load)
  assert.equal(off.launch.lessPrivileged, true)
  assert.equal(networkAllowed(updateBinary(on, 'h2')), false, 'updated binary asks again')
  assert.equal(networkAllowed(revokeNetwork(on)), false)
  const p = loadDecision(on, ctx({ protectedProject: true, projectPolicy: 'sandboxed-only' }))
  assert.ok(p.load)
  assert.deepEqual(p.launch.capabilities, [])
  assert.equal(p.launch.lessPrivileged, true, 'protected project: offline LPAC even with an allow')
  const t = loadDecision(elevateToTrusted(on, TRUSTED_WARNING), ctx())
  assert.ok(t.load)
  assert.equal(t.launch.lessPrivileged, false)
  assert.deepEqual(t.launch.capabilities, [])
})

test('LPAC named capability registryRead: sandboxed offline vst3 only (DAW-E3c2, threat model 5.3)', () => {
  const d = loadDecision(plug(), ctx())
  assert.ok(d.load)
  assert.deepEqual(d.launch.lpacCapabilities, ['registryRead'], 'sandboxed vst3 runs LPAC + registryRead')
  assert.equal(d.launch.lessPrivileged, true)
  const p = loadDecision(allowNetwork(plug(), NETWORK_ALLOW_WARNING), ctx({ protectedProject: true, projectPolicy: 'sandboxed-only' }))
  assert.ok(p.load)
  assert.deepEqual(p.launch.lpacCapabilities, ['registryRead'], 'protected project: offline LPAC keeps registryRead')
  const net = loadDecision(allowNetwork(plug(), NETWORK_ALLOW_WARNING), ctx())
  assert.ok(net.load)
  assert.deepEqual(net.launch.lpacCapabilities, [], 'plain AppContainer network mode: no LPAC named capability')
  const t = loadDecision(elevateToTrusted(plug(), TRUSTED_WARNING), ctx())
  assert.ok(t.load)
  assert.deepEqual(t.launch.lpacCapabilities, [], 'Trusted: no container, no capability')
  for (const kind of ['ofx', 'extension', 'browser-source'] as const) {
    const o = launchPolicy(newSubject({ id: `${kind}:x`, kind, name: 'X', binaryHash: 'h' }), ctx())
    assert.deepEqual(o.lpacCapabilities, [], `${kind}: no capability until measured for that kind`)
  }
})

test('stale containers: an update makes the old hash name stale, an uninstall makes its name stale', () => {
  const a = plug()
  const b = newSubject({ id: 'vst3:acme.delay', kind: 'vst3', name: 'Delay', binaryHash: 'd1' })
  let known = rememberContainerNames([a, b], [])
  assert.equal(known.length, 2)
  assert.deepEqual(staleContainerNames([a, b], known), [])
  // Update: Verb gets a new binary.
  const a2 = updateBinary(a, 'h2')
  known = rememberContainerNames([a2, b], known)
  assert.equal(known.length, 3)
  assert.deepEqual(staleContainerNames([a2, b], known), [containerNameFor(a.id, 'h1')])
  // Uninstall: Delay is gone.
  assert.deepEqual(staleContainerNames([a2], known).sort(), [containerNameFor(a.id, 'h1'), containerNameFor(b.id, 'd1')].sort())
  // Blocked / quarantined subjects keep their container (their storage holds the plugin's settings).
  assert.deepEqual(staleContainerNames([setBlocked(a2), recordCrash(b, 'x', 't')], known), [containerNameFor(a.id, 'h1')])
  // Foreign / malformed names are never offered for deletion.
  assert.deepEqual(staleContainerNames([], ['Other.App', 'MontageMirage.bad name', '']), [])
})

test('remembered container names are bounded and never forget a live container', () => {
  const live = plug()
  const many = Array.from({ length: MAX_KNOWN_CONTAINERS + 50 }, (_, i) => `MontageMirage.Plugin.old${i}`)
  const r = rememberContainerNames([live], many)
  assert.equal(r.length, MAX_KNOWN_CONTAINERS)
  assert.ok(r.includes(containerNameFor(live.id, live.binaryHash)))
  assert.ok(r.includes(`MontageMirage.Plugin.old${MAX_KNOWN_CONTAINERS + 49}`), 'newest remembered kept')
})

test('stored subjects: valid entries round-trip, unknown fields kept', () => {
  const s = JSON.parse(JSON.stringify({ ...grantFolder(allowNetwork(plug(), NETWORK_ALLOW_WARNING),'E:\\Samples', DENY), vendor: 'Acme', futureField: { x: 1 } }))
  const store = normalizeStore(JSON.stringify({ version: 1, subjects: [s], knownContainers: ['MontageMirage.Plugin.0123456789abcdef'], ui: { sort: 'name' } }))
  assert.equal(store.version, 1)
  assert.deepEqual(store.subjects, [s])
  assert.deepEqual(store.knownContainers, ['MontageMirage.Plugin.0123456789abcdef'])
  assert.deepEqual(store.ui, { sort: 'name' })
  assert.deepEqual(normalizeSubjects([s]), [s])
})

test('stored subjects: malformed entries are dropped or fall back to Sandboxed defaults', () => {
  const out = normalizeSubjects([
    null, 7, 'x', [], {},
    { id: 'no-hash', kind: 'vst3' },
    { id: 'bad-kind', kind: 'dll', binaryHash: 'h' },
    { id: '', kind: 'vst3', binaryHash: 'h' },
    { id: 'ok', kind: 'ofx', binaryHash: 'h', trust: 'TRUSTED', network: 'yes', dataRoots: 'C:\\x', grants: [5, 'relative', 'E:\\', 'E:\\ok\\..\\ok2'], quarantine: null, memoryLimitMb: 1e12, name: 42 },
    { id: 'ok', kind: 'vst3', binaryHash: 'dup' },
  ])
  assert.equal(out.length, 1)
  const s = out[0]
  assert.equal(s.trust, 'sandboxed', 'unknown trust string never becomes Trusted')
  assert.equal(s.network, null)
  assert.deepEqual(s.dataRoots, [])
  assert.deepEqual(s.grants, ['e:\\ok2'], 'drive root and non-path grants dropped')
  assert.equal(s.memoryLimitMb, 16384)
  assert.equal(s.name, 'ok')
  assert.equal(s.kind, 'ofx', 'first entry for a duplicated id wins')
  assert.deepEqual(normalizeSubjects('not json'), [])
  assert.deepEqual(normalizeSubjects({ subjects: 'nope' }), [])
  assert.deepEqual(normalizeStore(undefined), { version: 1, subjects: [], knownContainers: [] })
})

test('stored subjects: hostile input never upgrades trust or keeps a foreign network allow', () => {
  const [q, n, b, p] = normalizeSubjects([
    { id: 'q', kind: 'vst3', binaryHash: 'h', trust: 'trusted', quarantine: { reason: 'unknown' } },
    { id: 'n', kind: 'vst3', binaryHash: 'h2', network: { binaryHash: 'h1' } },
    { id: 'b', kind: 'vst3', binaryHash: 'h', trust: 'blocked', network: {} },
    JSON.parse('{"id":"p","kind":"vst3","binaryHash":"h","__proto__":{"trust":"trusted"}}'),
  ])
  assert.ok(q.quarantine, 'an unreadable quarantine record stays a quarantine')
  assert.equal(loadDecision(q, ctx()).load, false)
  assert.equal(n.network, null, 'allow for another binary dropped')
  assert.equal(b.trust, 'blocked')
  assert.equal(b.network, null, 'allow without a hash dropped')
  assert.equal(p.trust, 'sandboxed')
  assert.equal(Object.getPrototypeOf(p), Object.prototype, 'no prototype pollution')
  assert.equal(({} as Record<string, unknown>).trust, undefined)
})

test('stored subjects: oversized input is bounded', () => {
  assert.deepEqual(normalizeSubjects(' '.repeat(MAX_STORE_CHARS + 1)), [])
  const many = Array.from({ length: MAX_SUBJECTS + 10 }, (_, i) => ({ id: `p${i}`, kind: 'vst3', binaryHash: 'h' }))
  assert.equal(normalizeSubjects(many).length, MAX_SUBJECTS)
  const roots = Array.from({ length: MAX_ROOTS_PER_SUBJECT + 10 }, (_, i) => `E:\\s\\${i}`)
  const [s] = normalizeSubjects([{ id: 'r', kind: 'vst3', binaryHash: 'h', grants: roots, dataRoots: roots }])
  assert.equal(s.grants.length, MAX_ROOTS_PER_SUBJECT)
  assert.equal(s.dataRoots.length, MAX_ROOTS_PER_SUBJECT)
  const [long] = normalizeSubjects([{ id: 'l', kind: 'vst3', binaryHash: 'h', name: 'x'.repeat(5000), vendor: 'v'.repeat(5000) }])
  assert.equal(long.name, 'l')
  assert.equal(long.vendor, undefined)
  assert.deepEqual(normalizeSubjects([{ id: 'x'.repeat(5000), kind: 'vst3', binaryHash: 'h' }]), [])
  assert.deepEqual(normalizeSubjects([{ id: 'y', kind: 'vst3', binaryHash: 'h'.repeat(200) }]), [])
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
