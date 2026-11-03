import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  chooseStart, decodeHandoff, decodeOpenLine, encodeHandoff, encodeOpenLine, findProjectArg, launchProfile, newHandoffName,
  normalizePickerPrefs, parseHandoffName, pickerAumid, pickerArgs, profileArgs, profileAumid, readPickerPrefs, receiveHandoff,
  sendHandoff, shouldLinger, writePickerPrefs, type LaunchDeps
} from '../src/main/launcher'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { parseRole, profilesRootFor, profilesTestAllowed, resolveRole, userDataFor } from '../src/main/profileContext'
import type { VisibleEntry } from '../src/shared/profiles'

const ID = '0123456789abcdef'
const entry = (id = ID): VisibleEntry => ({ id, displayName: 'Secret Name', location: 'C:\\Users\\x\\p', isAdmin: false, visibility: 'always', lastUsed: 1 })

test('role: a registry makes a plain start the picker; flags and no registry keep their meaning', () => {
  assert.deepEqual(resolveRole(['x'], false), { kind: 'legacy' })
  assert.deepEqual(resolveRole(['x'], true), { kind: 'picker' })
  assert.deepEqual(resolveRole(['x', `--mm-profile=${ID}`], true), { kind: 'profile', folderId: ID })
  assert.deepEqual(parseRole(['x', '--mm-picker']), { kind: 'picker' })
})

test('paths: legacy unchanged, picker and profile under the registry root, override respected', () => {
  assert.equal(userDataFor({ kind: 'legacy' }, 'C:\\A', 'Montage Maker Dev'), path.join('C:\\A', 'Montage Maker Dev'))
  assert.equal(userDataFor({ kind: 'picker' }, 'C:\\A', 'Montage Maker Dev'), path.join('C:\\A', 'Montage Maker Dev Profiles', 'picker-data'))
  assert.equal(userDataFor({ kind: 'profile', folderId: ID }, 'C:\\A', 'D', 'R:\\root'), path.join('R:\\root', ID))
  assert.equal(profilesRootFor('C:\\A', 'D', { MM_PROFILES_ROOT: 'T:\\x' }), 'T:\\x')
  assert.equal(profilesRootFor('C:\\A', 'D', {}), path.join('C:\\A', 'D Profiles'))
})

test('test-run profiles: need the flag and both folders strictly under temp; never real data folders', () => {
  const tmp = path.join(os.tmpdir())
  const ok = { MM_PROFILES_TEST: '1', MONTAGE_USER_DATA: path.join(tmp, 'mm-p', 'data'), MM_PROFILES_ROOT: path.join(tmp, 'mm-p', 'root') }
  assert.equal(profilesTestAllowed(ok, tmp), true)
  assert.equal(profilesTestAllowed({ ...ok, MM_PROFILES_TEST: undefined }, tmp), false)
  assert.equal(profilesTestAllowed({ ...ok, MM_PROFILES_TEST: '0' }, tmp), false)
  assert.equal(profilesTestAllowed({ ...ok, MONTAGE_USER_DATA: 'C:\\Users\\x\\AppData\\Roaming\\Montage Maker Stable' }, tmp), false)
  assert.equal(profilesTestAllowed({ ...ok, MM_PROFILES_ROOT: 'C:\\Users\\x\\AppData\\Roaming\\Montage Maker Stable Profiles' }, tmp), false)
  assert.equal(profilesTestAllowed({ ...ok, MM_PROFILES_ROOT: path.join(tmp, '..', 'elsewhere') }, tmp), false)
  assert.equal(profilesTestAllowed({ ...ok, MM_PROFILES_ROOT: tmp }, tmp), false)
  assert.equal(profilesTestAllowed({ ...ok, MM_PROFILES_ROOT: undefined }, tmp), false)
})

test('command lines carry only id, handoff name and a project path; nothing else is accepted', () => {
  const h = newHandoffName()
  const args = profileArgs(ID, h, 'C:\\p\\a.json')
  assert.deepEqual(args, [`--mm-profile=${ID}`, `--mm-handoff=${h}`, 'C:\\p\\a.json'])
  assert.equal(parseHandoffName(['x', ...args]), h)
  assert.deepEqual(pickerArgs(), ['--mm-picker'])
  assert.throws(() => profileArgs('Secret Name', h, null))
  assert.throws(() => profileArgs(ID, 'my-password', null))
  assert.throws(() => profileArgs(ID, h, 'C:\\p\\a.txt'))
  assert.equal(parseHandoffName(['--mm-handoff=hunter2']), null)
  assert.equal(findProjectArg(['exe', '--mm-picker', 'D:\\m.JSON']), 'D:\\m.JSON')
})

test('launch arguments and environment never contain a name, location or secret', async () => {
  const seen: string[][] = []
  const secretLocation = 'D:\\hidden-place\\Zed'
  const d = deps({ spawn: (a) => seen.push(a) })
  const before = JSON.stringify(process.env)
  assert.equal(await launchProfile(d, { id: ID, location: secretLocation }, 'C:\\q\\m.json'), 'started')
  const all = JSON.stringify(seen)
  assert.ok(!all.includes('Secret Name') && !all.includes(secretLocation) && !all.includes('hidden-place'))
  assert.ok(!all.includes('slotKey'))
  assert.equal(JSON.stringify(process.env), before)
  for (const a of seen[0]) assert.match(a, /^--mm-(profile|handoff)=/)
  assert.equal(seen[0].length, 2) // id + handoff only; the project path travels over the pipe
})

test('handoff messages: strict decoding', () => {
  const key = Buffer.from('abc')
  const m = decodeHandoff(encodeHandoff({ location: 'C:\\x', projectPath: 'C:\\a.json', slotKey: key }))
  assert.equal(m?.location, 'C:\\x')
  assert.equal(m?.projectPath, 'C:\\a.json')
  assert.deepEqual(m?.slotKey, key)
  assert.equal(decodeHandoff('not json'), null)
  assert.equal(decodeHandoff(JSON.stringify({ v: 2 })), null)
  assert.equal(decodeHandoff(JSON.stringify({ v: 1, location: 'relative' })), null)
  assert.equal(decodeHandoff(JSON.stringify({ v: 1, projectPath: 'a.exe' })), null)
  assert.equal(decodeHandoff(JSON.stringify({ v: 1, slotKey: '***' })), null)
  assert.equal(decodeHandoff('x'.repeat(5000)), null)
})

test('handoff over a real pipe: child receives once, sender gets the ack and its key buffer is zeroed', async () => {
  const name = newHandoffName()
  const got = receiveHandoff(name, 5000)
  const key = Buffer.from('secret-key-material')
  const ok = await sendHandoff(name, { location: 'C:\\somewhere', projectPath: 'C:\\m.json', slotKey: key }, 5000, 20)
  assert.equal(ok, true)
  assert.ok(key.every((b) => b === 0))
  const m = await got
  assert.equal(m?.projectPath, 'C:\\m.json')
  // one-shot: the pipe is gone afterwards
  assert.equal(await sendHandoff(name, { projectPath: 'C:\\n.json' }, 300, 20), false)
})

test('handoff: a malformed message is refused with failed; the child times out when nobody comes', async () => {
  const name = newHandoffName()
  const got = receiveHandoff(name, 400)
  const { ask } = await import('../src/main/ipcLock')
  assert.equal(await ask(name, 'garbage'), 'failed')
  assert.equal(await got, null)
  assert.equal(await receiveHandoff('hunter2', 100), null)
  assert.equal(await sendHandoff('hunter2', {}, 100, 10), false)
})

test('running profile: the picker reaches it and starts nothing; cap blocks a new process', async () => {
  const spawned: string[][] = []
  const reached: Array<string | null> = []
  const running = deps({ running: true, spawn: (a) => spawned.push(a), reach: (_i, p) => (reached.push(p), true) })
  assert.equal(await launchProfile(running, { id: ID }, 'C:\\m.json'), 'reached')
  assert.deepEqual(reached, ['C:\\m.json'])
  assert.equal(spawned.length, 0)

  const full = deps({ live: 4, spawn: (a) => spawned.push(a) })
  assert.equal(await launchProfile(full, { id: ID }, null), 'cap')
  assert.equal(spawned.length, 0)

  assert.equal(await launchProfile(deps({ running: true, reach: () => false }), { id: ID }, null), 'failed')
  assert.equal(await launchProfile(deps({ ack: false }), { id: ID }, null), 'failed')
})

test('open line carries only a project path', () => {
  assert.deepEqual(decodeOpenLine(encodeOpenLine('C:\\m.json')), { project: 'C:\\m.json' })
  assert.deepEqual(decodeOpenLine(encodeOpenLine(null)), { project: null })
  assert.deepEqual(decodeOpenLine('open:C:\\evil.exe'), { project: null })
  assert.equal(decodeOpenLine('ping'), null)
})

test('picker starts without a window only for one listed profile, auto-open on and no hidden profile possible', () => {
  const one = [entry()]
  assert.equal(chooseStart(one, { openAutomatically: true, hiddenPossible: false }).kind, 'auto')
  assert.equal(chooseStart(one, { openAutomatically: false, hiddenPossible: false }).kind, 'show')
  assert.equal(chooseStart(one, { openAutomatically: true, hiddenPossible: true }).kind, 'show')
  assert.equal(chooseStart([entry(), entry('fedcba9876543210')], { openAutomatically: true, hiddenPossible: false }).kind, 'show')
  assert.equal(chooseStart([], { openAutomatically: true, hiddenPossible: false }).kind, 'show')
})

test('picker preferences: defaults, junk ignored, round trip', async () => {
  assert.deepEqual(normalizePickerPrefs('x'), { openAutomatically: false, hiddenPossible: false })
  assert.deepEqual(normalizePickerPrefs({ openAutomatically: 'yes' }), { openAutomatically: false, hiddenPossible: false })
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-pp-'))
  try {
    assert.deepEqual(await readPickerPrefs(dir), { openAutomatically: false, hiddenPossible: false })
    await writePickerPrefs(dir, { openAutomatically: true, hiddenPossible: false })
    assert.deepEqual(await readPickerPrefs(dir), { openAutomatically: true, hiddenPossible: false })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('AUMID: per profile, distinct from the picker, never contains the folder id', () => {
  const a = profileAumid('com.montagemaker.app.dev', ID)
  const b = profileAumid('com.montagemaker.app.dev', 'fedcba9876543210')
  assert.notEqual(a, b)
  assert.equal(a, profileAumid('com.montagemaker.app.dev', ID))
  assert.ok(!a.includes(ID))
  assert.equal(pickerAumid('com.montagemaker.app.dev'), 'com.montagemaker.app.dev.picker')
})

test('a signed-out process lingers only while it still has work and the user chose keep-running', () => {
  assert.equal(shouldLinger({ keepRunning: true, jobsRunning: true }), true)
  assert.equal(shouldLinger({ keepRunning: true, jobsRunning: false }), false)
  assert.equal(shouldLinger({ keepRunning: false, jobsRunning: true }), false)
})

test('start-up reads the visible profiles synchronously (location of profile 1 comes from the registry)', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-sync-'))
  try {
    const reg = new ProfileRegistry(root, { kdf: { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 }, lockTimeoutMs: 5000 })
    assert.deepEqual(reg.peekVisibleSync(), [])
    await reg.init()
    const e = await reg.addVisible({ displayName: 'Me', location: 'C:\\Users\\x\\AppData\\Roaming\\Montage Maker Dev', isAdmin: true })
    const got = reg.peekVisibleSync()
    assert.equal(got.length, 1)
    assert.equal(got[0].id, e.id)
    assert.equal(got[0].location, 'C:\\Users\\x\\AppData\\Roaming\\Montage Maker Dev')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

function deps(o: { running?: boolean; live?: number; ack?: boolean; spawn?: (a: string[]) => void; reach?: (id: string, p: string | null) => boolean } = {}): LaunchDeps {
  return {
    isRunning: async () => o.running === true,
    liveCount: async () => o.live ?? 0,
    cap: 4,
    deliverToRunning: async (id, p) => (o.reach ? o.reach(id, p) : true),
    spawn: (a) => o.spawn?.(a),
    send: async () => o.ack !== false
  }
}
