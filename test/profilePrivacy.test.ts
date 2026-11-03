import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { ProfileManager, DELETE_MARKER } from '../src/main/profileManager'
import { readPrivacy, dataPathsOk } from '../src/main/profilePrivacy'
import { NO_MATCH, signInByName } from '../src/main/usernameSignIn'
import { launchProfile, profileArgs, encodeHandoff, type HandoffMessage } from '../src/main/launcher'
import { pickerHtml, userFormHtml, parsePickerUrl } from '../src/main/pickerPage'
import { canBecomeHidden, changePrivacy, effectivePrivacy, hiddenPrivacy, listedNow, normalizePrivacy, securityRefusal, shownOption, defaultPrivacy } from '../src/shared/privacy'

const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const
const DAY = 86_400_000
const stats = (r: ProfileRegistry): { derivations: number } => (r as unknown as { stats: { derivations: number } }).stats
const exists = (p: string): Promise<boolean> => stat(p).then(() => true, () => false)

async function setup(): Promise<{ m: ProfileManager; reg: ProfileRegistry; root: string; regRoot: string; me: string; done: () => Promise<void> }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-priv-'))
  const regRoot = path.join(root, 'reg')
  const reg = new ProfileRegistry(regRoot, { kdf: CHEAP, lockTimeoutMs: 5000 })
  const mine = path.join(root, 'legacy-folder')
  await mkdir(mine, { recursive: true })
  const me = await reg.addVisible({ displayName: 'Me', location: mine, isAdmin: true })
  const m = new ProfileManager({ registry: reg, defaultParent: path.join(regRoot, 'profiles'), isLive: async () => false })
  return { m, reg, root, regRoot, me: me.id, done: () => rm(root, { recursive: true, force: true }) }
}

async function allFiles(dir: string): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(p, ...(await allFiles(p)))
    else out.push(p)
  }
  return out
}

test('listing rules: always, for a while, unlisted, and no username keeps it listed', () => {
  const now = 100 * DAY
  assert.equal(listedNow({ visibility: 'always', lastUsed: 0 }, now), true)
  assert.equal(listedNow({ visibility: 'for-a-while', visibleDays: 7, lastUsed: now - 6 * DAY, usernameHash: 'h' }, now), true)
  assert.equal(listedNow({ visibility: 'for-a-while', visibleDays: 7, lastUsed: now - 8 * DAY, usernameHash: 'h' }, now), false)
  assert.equal(listedNow({ visibility: 'for-a-while', lastUsed: now - 8 * DAY, usernameHash: 'h' }, now), false) // default 7 days
  assert.equal(listedNow({ visibility: 'for-a-while', visibleDays: 7, lastUsed: 0 }, now), true) // no username: cannot expire
  assert.equal(listedNow({ visibility: 'unlisted', lastUsed: now, usernameHash: 'h' }, now), false)
  assert.equal(listedNow({ visibility: 'unlisted', lastUsed: now }, now), true)
})

test('privacy options: hidden keeps all on, preconditions, security refusals', () => {
  const cur = { ...defaultPrivacy(), hidden: false }
  const none = { lockMode: 'off', encrypted: false } as const
  assert.equal(changePrivacy(cur, 'noWindowsRecents', true, none).ok, true)
  assert.equal(changePrivacy(cur, 'passwordOnly', true, { lockMode: 'pin', encrypted: false }).ok, false)
  assert.equal(changePrivacy(cur, 'passwordOnly', true, { lockMode: 'password', encrypted: false }).ok, true)
  assert.equal(changePrivacy(cur, 'encryptAppFiles', true, none).ok, false)
  assert.equal(changePrivacy(cur, 'encryptAppFiles', true, { lockMode: 'password', encrypted: true }).ok, true)
  const hid = { ...hiddenPrivacy(), hidden: true }
  assert.equal(changePrivacy(hid, 'passwordOnly', false, none).ok, false)
  assert.deepEqual(effectivePrivacy({ ...defaultPrivacy(), hidden: true }), hid)
  assert.deepEqual(normalizePrivacy({ hidden: true }), hid) // stored options do not matter when hidden
  assert.deepEqual(normalizePrivacy('junk'), { ...defaultPrivacy(), hidden: false })
  assert.ok(securityRefusal({ ...cur, passwordOnly: true }, { kind: 'lock', mode: 'pin' }))
  assert.ok(securityRefusal({ ...cur, passwordOnly: true }, { kind: 'lock', mode: 'off' }))
  assert.equal(securityRefusal({ ...cur, passwordOnly: true }, { kind: 'lock', mode: 'password' }), null)
  assert.ok(securityRefusal({ ...cur, encryptAppFiles: true }, { kind: 'encrypt', on: false }))
  assert.equal(securityRefusal(cur, { kind: 'encrypt', on: false }), null)
  // The page shows what is true: a hidden profile whose lock is off does not show passwordOnly/encryptAppFiles as on.
  assert.equal(shownOption(hid, 'passwordOnly', none), false)
  assert.equal(shownOption(hid, 'encryptAppFiles', none), false)
  assert.equal(shownOption(hid, 'passwordOnly', { lockMode: 'pin', encrypted: true }), false)
  assert.equal(shownOption(hid, 'passwordOnly', { lockMode: 'password', encrypted: true }), true)
  assert.equal(shownOption(hid, 'encryptAppFiles', { lockMode: 'password', encrypted: true }), true)
  assert.equal(shownOption(hid, 'outputsOutOfNames', none), true)
  assert.equal(shownOption({ ...defaultPrivacy(), hidden: false }, 'outputsOutOfNames', none), false)
})

test('hidden preconditions: profile 1 refused, password lock, encryption, data location', () => {
  const ok = { folderIsOwn: true, folderIsDefaultPlace: true, lockMode: 'password', encrypted: true, dataInside: true } as const
  assert.equal(canBecomeHidden(ok).ok, true)
  assert.equal(canBecomeHidden({ ...ok, folderIsOwn: false }).ok, false)
  assert.equal(canBecomeHidden({ ...ok, folderIsDefaultPlace: false }).ok, false)
  assert.equal(canBecomeHidden({ ...ok, lockMode: 'pin' }).ok, false)
  assert.equal(canBecomeHidden({ ...ok, encrypted: false }).ok, false)
  assert.equal(canBecomeHidden({ ...ok, dataInside: false }).ok, false)
})

test('dataPathsOk: only outside paths that carry the display name are refused', () => {
  const folder = path.join(os.tmpdir(), 'mmx', 'abcd')
  assert.equal(dataPathsOk(folder, 'Sam', [undefined, null]), true)
  assert.equal(dataPathsOk(folder, 'Sam', [path.join(folder, 'Sam', 'Library')]), true) // inside the own folder
  assert.equal(dataPathsOk(folder, 'Sam', [path.join(os.tmpdir(), 'Documents', 'Montage Maker Profiles', 'Sam', 'Library')]), false)
  assert.equal(dataPathsOk(folder, 'Sam', [path.join(os.tmpdir(), 'Videos', 'Montage Maker')]), true)
})

test('setVisibility needs a username; profile 1 can be unlisted and is reached by username', async () => {
  const { m, reg, me, done } = await setup()
  try {
    assert.equal((await m.setVisibility(me, 'unlisted')).ok, false) // no username yet
    assert.equal((await m.setUsername(me, 'Boss')).ok, true)
    assert.equal((await m.setVisibility(me, 'unlisted')).ok, true)
    const e = (await reg.peekVisible())[0]
    assert.equal(e.visibility, 'unlisted')
    assert.equal(listedNow(e, Date.now()), false)
    assert.equal((await m.setVisibility(me, 'for-a-while', 3)).ok, true)
    assert.equal((await reg.peekVisible())[0].visibleDays, 3)
    assert.equal((await reg.findVisibleByUsername('  boss '))?.id, me)
    assert.equal(await reg.findVisibleByUsername('nobody'), null)
    assert.equal((await m.setVisibility(me, 'always')).ok, true)
    assert.equal((await reg.peekVisible())[0].visibleDays, undefined)
  } finally {
    await done()
  }
})

test('hidden profile: create, sign in, indistinguishable failures, profile 1 cannot be hidden', async () => {
  const { m, reg, regRoot, me, done } = await setup()
  try {
    assert.equal((await m.createHidden(me, { displayName: 'Secret Sam', username: 'sam_x', password: 'short' }, true)).ok, false)
    assert.equal((await m.createHidden(me, { displayName: 'Secret Sam', username: 'sam_x', password: 'longenough1' }, false)).ok, false) // admin needs a lock
    const c = await m.createHidden(me, { displayName: 'Secret Sam', username: 'sam_x', password: 'longenough1' }, true)
    assert.equal(c.ok, true)
    if (!c.ok) return
    // Folder is exactly <registry root>\<id>, flagged hidden on disk, and not in the visible list.
    assert.equal(await exists(path.join(regRoot, c.id)), true)
    assert.equal((await readPrivacy(path.join(regRoot, c.id))).hidden, true)
    assert.deepEqual((await reg.peekVisible()).map((e) => e.id), [me])
    // Sign in: right credentials start that id only.
    const started: Array<{ id: string; location?: string }> = []
    const start = async (t: { id: string; location?: string }): Promise<void> => void started.push(t)
    assert.equal(await signInByName(reg, 'SAM_X', 'longenough1', start), null)
    assert.deepEqual(started, [{ id: c.id }])
    // Wrong password, unknown name and unusable input all give the same text and the same amount of key derivation.
    const d0 = stats(reg).derivations
    const a = await signInByName(reg, 'sam_x', 'wrongwrong', start)
    const d1 = stats(reg).derivations
    const b = await signInByName(reg, 'nobody', 'longenough1', start)
    const d2 = stats(reg).derivations
    const z = await signInByName(reg, '', '', start)
    const d3 = stats(reg).derivations
    assert.equal(a, NO_MATCH)
    assert.equal(b, NO_MATCH)
    assert.equal(z, NO_MATCH)
    assert.equal(d1 - d0, d2 - d1)
    assert.equal(d2 - d1, d3 - d2)
    assert.equal(started.length, 1)
    // A duplicate login is refused without saying which part clashed.
    assert.equal((await m.createHidden(me, { displayName: 'Other', username: 'sam_x', password: 'longenough1' }, true)).ok, false)
    // Profile 1 (the original folder) cannot be made hidden.
    const r = await m.makeHidden(me, 'bossman', 'longenough1', { lockMode: 'password', encrypted: true, dataInside: true })
    assert.equal(r.ok, false)
  } finally {
    await done()
  }
})

test('makeHidden / makeVisible round trip and hidden self-delete', async () => {
  const { m, reg, regRoot, me, done } = await setup()
  try {
    const id = 'aaaaaaaaaaaaaaaa'
    const loc = path.join(regRoot, id)
    await mkdir(loc, { recursive: true })
    await reg.addVisible({ id, displayName: 'Casey', location: loc })
    const facts = { lockMode: 'password', encrypted: true, dataInside: true } as const
    assert.equal((await m.makeHidden(id, 'casey', 'longenough1', { ...facts, dataInside: false })).ok, false)
    assert.equal((await m.makeHidden(me, 'bossman', 'longenough1', facts)).ok, false) // admin
    assert.equal((await m.makeHidden(id, 'casey', 'longenough1', facts)).ok, true)
    assert.deepEqual((await reg.peekVisible()).map((e) => e.id), [me])
    assert.equal((await readPrivacy(loc)).hidden, true)
    assert.equal((await readPrivacy(loc)).noNamesInNotifications, true)
    // Back to visible needs the credentials of that slot and the same id.
    assert.equal((await m.makeVisible(id, 'casey', 'wrongwrong1')).ok, false)
    assert.equal((await m.makeVisible(id, 'casey', 'longenough1')).ok, true)
    assert.equal((await readPrivacy(loc)).hidden, false)
    assert.equal((await reg.peekVisible()).some((e) => e.id === id), true)
    // Hide again, then the hidden profile deletes itself.
    const again = await m.makeHidden(id, 'casey', 'longenough1', facts)
    assert.deepEqual(again, { ok: true })
    assert.equal((await m.deleteHiddenSelf('bbbbbbbbbbbbbbbb', 'casey', 'longenough1')).ok, false) // wrong actor
    assert.equal((await m.deleteHiddenSelf(id, 'casey', 'nope-nope-1')).ok, false)
    const del = await m.deleteHiddenSelf(id, 'casey', 'longenough1')
    assert.equal(del.ok, true)
    assert.equal(await exists(path.join(loc, DELETE_MARKER)), true)
    assert.equal(await reg.openHidden('casey', 'longenough1'), null)
    assert.equal(await m.sweepPending(), 1)
    assert.equal(await exists(loc), false)
  } finally {
    await done()
  }
})

test('no trace of a hidden profile in the picker, command line, handoff, registry or file names', async () => {
  const { m, reg, regRoot, me, done } = await setup()
  try {
    const NAME = 'Zebulon Quux'
    const USER = 'quux_login'
    const PASS = 'p4ssw0rd-quux!'
    const c = await m.createHidden(me, { displayName: NAME, username: USER, password: PASS }, true)
    assert.equal(c.ok, true)
    if (!c.ok) return
    const secrets = [NAME, USER, PASS, 'quux', 'zebulon']
    const holds = (hay: Buffer | string, needle: string): boolean => Buffer.from(hay).toString('latin1').toLowerCase().includes(needle.toLowerCase())
    // Registry folder: the registry file(s) and every file name.
    for (const f of await allFiles(regRoot)) {
      for (const s of secrets) assert.equal(holds(path.relative(regRoot, f), s), false, `file name ${f}`)
      if ((await stat(f)).isFile()) {
        const bytes = await readFile(f)
        for (const s of secrets) {
          assert.equal(holds(bytes, s), false, `bytes of ${f}`)
          assert.equal(Buffer.from(bytes).includes(Buffer.from(s, 'utf16le')), false, `utf16 bytes of ${f}`)
        }
      }
    }
    // Picker page lists only visible profiles; the form carries no stored value.
    const shown = (await reg.peekVisible()).filter((e) => listedNow(e, Date.now()))
    const page = pickerHtml(shown, { offerAuto: false }) + userFormHtml(null)
    for (const s of secrets) assert.equal(holds(page, s), false)
    // Launch of the hidden profile: the arguments and the handoff carry the folder id and nothing else.
    const spawned: string[][] = []
    const sent: HandoffMessage[] = []
    const r = await launchProfile(
      { isRunning: async () => false, liveCount: async () => 0, cap: 4, deliverToRunning: async () => true, spawn: (a) => void spawned.push(a), send: async (_n, msg) => (sent.push(msg), true) },
      { id: c.id },
      null
    )
    assert.equal(r, 'started')
    assert.deepEqual(spawned[0].slice(0, 1), [`--mm-profile=${c.id}`])
    for (const s of secrets) {
      assert.equal(holds(spawned[0].join(' '), s), false)
      assert.equal(holds(encodeHandoff(sent[0]), s), false)
    }
    assert.equal(sent[0].location, undefined) // no location travels for a hidden profile
    assert.equal(holds(profileArgs(c.id, null, null).join(' '), NAME), false)
    // The form's own navigation parses to a credential pair and nothing else; unknown schemes are ignored.
    assert.deepEqual(parsePickerUrl('mm-user://go?u=a%20b&p=c%26d', 0), { kind: 'user', username: 'a b', password: 'c&d' })
    assert.equal(parsePickerUrl('mm-user://form', 0)?.kind, 'form')
    assert.equal(parsePickerUrl('https://example.com/', 0), null)
  } finally {
    await done()
  }
})
