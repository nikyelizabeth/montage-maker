import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile, stat, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { ProfileManager, DELETE_MARKER } from '../src/main/profileManager'
import { checkAdminAction, adminLockRequired, confirmMatches, removalSummary } from '../src/shared/profileAdmin'
import { canCreateProfile, profileLimit } from '../src/shared/entitlements'

const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const

const exists = (p: string): Promise<boolean> => stat(p).then(() => true, () => false)

async function setup(live: Set<string> = new Set()): Promise<{ m: ProfileManager; reg: ProfileRegistry; root: string; me: string; done: () => Promise<void> }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-mgr-'))
  const reg = new ProfileRegistry(path.join(root, 'reg'), { kdf: CHEAP, lockTimeoutMs: 5000 })
  const mine = path.join(root, 'legacy-folder')
  await mkdir(mine, { recursive: true })
  const me = await reg.addVisible({ displayName: 'Me', location: mine, isAdmin: true })
  const m = new ProfileManager({ registry: reg, defaultParent: path.join(root, 'profiles'), isLive: async (id) => live.has(id) })
  return { m, reg, root, me: me.id, done: () => rm(root, { recursive: true, force: true }) }
}

test('admin rules table', () => {
  const a = { id: 'a', isAdmin: true }
  const b = { id: 'b', isAdmin: false }
  const c = { id: 'c', isAdmin: true }
  const all = [a, b]
  const ok = (v: { ok: boolean }): boolean => v.ok
  assert.equal(ok(checkAdminAction('create', a, null, all)), true)
  assert.equal(ok(checkAdminAction('create', b, null, all)), false)
  assert.equal(ok(checkAdminAction('rename-other', a, b, all)), true)
  assert.equal(ok(checkAdminAction('rename-other', b, a, all)), false)
  assert.equal(ok(checkAdminAction('grant', a, b, all)), true)
  assert.equal(ok(checkAdminAction('grant', a, a, all)), false) // already admin
  assert.equal(ok(checkAdminAction('grant', b, b, all)), false) // cannot grant oneself
  assert.equal(ok(checkAdminAction('revoke', a, a, all)), false) // last admin
  assert.equal(ok(checkAdminAction('revoke', a, a, [a, b, c])), true)
  assert.equal(ok(checkAdminAction('revoke', b, a, all)), false)
  assert.equal(ok(checkAdminAction('remove-other', a, b, all)), true)
  assert.equal(ok(checkAdminAction('remove-other', a, a, all)), false)
  assert.equal(ok(checkAdminAction('remove-other', b, a, all)), false)
  assert.equal(ok(checkAdminAction('delete-self', a, null, all)), false) // last admin with others
  assert.equal(ok(checkAdminAction('delete-self', a, null, [a])), true) // alone
  assert.equal(ok(checkAdminAction('delete-self', b, null, all)), true)
  assert.equal(ok(checkAdminAction('delete-self', a, null, [a, c])), true)
  assert.equal(ok(checkAdminAction('create', { id: 'x', isAdmin: true }, null, all)), false) // actor not listed
})

test('admin lock requirement, limit hook and confirmation texts', () => {
  assert.equal(adminLockRequired(1, false).ok, false)
  assert.equal(adminLockRequired(1, true).ok, true)
  assert.equal(profileLimit(), Infinity)
  assert.equal(canCreateProfile(15).ok, true)
  assert.equal(canCreateProfile(2, 2).ok, false)
  assert.equal(canCreateProfile(1, 2).ok, true)
  assert.equal(confirmMatches('  sam ', 'Sam'), true)
  assert.equal(confirmMatches('Sa', 'Sam'), false)
  assert.equal(confirmMatches('', ''), false)
  assert.equal(confirmMatches(5, 'Sam'), false)
  assert.ok(removalSummary(true).deletes.length > 0 && removalSummary(true).keeps.some((k) => /shared/i.test(k)))
  assert.ok(removalSummary(false).keeps.some((k) => /stays/i.test(k)))
})

test('create needs an admin with a lock; the limit hook only blocks creation', async () => {
  const { m, me, done } = await setup()
  try {
    assert.equal((await m.create(me, { displayName: 'Sam' }, false)).ok, false) // no lock
    const lim = new ProfileManager({ registry: (m as unknown as { d: { registry: ProfileRegistry } }).d.registry, defaultParent: os.tmpdir(), isLive: async () => false, limit: () => 1 })
    const r1 = await lim.create(me, { displayName: 'Sam' }, true)
    assert.equal(r1.ok, false)
    const r = await m.create(me, { displayName: 'Sam' }, true)
    assert.ok(r.ok)
    if (!r.ok) return
    assert.match(path.basename(r.location), /^[0-9a-f]{16}$/)
    assert.equal(await exists(r.location), true)
    // The new profile's own profile.json carries the name the admin gave (the first-run wizard prefills it).
    const pj = JSON.parse(await readFile(path.join(r.location, 'profile.json'), 'utf8')) as { profile: { displayName: string } }
    assert.equal(pj.profile.displayName, 'Sam')
    // A non-admin cannot create.
    assert.equal((await m.create(r.id, { displayName: 'Kim' }, true)).ok, false)
    assert.equal((await m.create(me, { displayName: '' }, true)).ok, false)
    assert.equal((await m.create(me, { displayName: 'Kim', parent: 'relative/path' }, true)).ok, false)
  } finally {
    await done()
  }
})

test('rename, username, admin grant/revoke and the last-admin rule', async () => {
  const { m, me, done } = await setup()
  try {
    const r = await m.create(me, { displayName: 'Sam', username: 'sam1' }, true)
    assert.ok(r.ok)
    if (!r.ok) return
    assert.equal((await m.rename(r.id, me, 'Boss')).ok, false) // non-admin renames another
    assert.equal((await m.rename(r.id, r.id, 'Samuel')).ok, true)
    assert.equal((await m.rename(me, r.id, 'Sam W')).ok, true)
    assert.equal((await m.setUsername(me, 'SAM1')).ok, false) // duplicate, case-insensitive
    assert.equal((await m.setUsername(me, 'me-user')).ok, true)
    assert.equal((await m.setAdmin(r.id, r.id, true)).ok, false)
    assert.equal((await m.setAdmin(me, me, false)).ok, false) // last admin
    assert.equal((await m.setAdmin(me, r.id, true)).ok, true)
    assert.equal((await m.setAdmin(r.id, me, false)).ok, true) // now two admins; one steps the other down
    const rows = await m.list(r.id)
    assert.equal(rows.find((x) => x.id === r.id)?.isSelf, true)
    assert.equal(rows.find((x) => x.id === me)?.isAdmin, false)
    assert.equal((await m.setAvatar(me, r.id, 'not base64!')).ok, false)
  } finally {
    await done()
  }
})

test('remove another profile: confirmation, live check, folder deleted, adopted folder kept', async () => {
  const live = new Set<string>()
  const { m, me, root, done } = await setup(live)
  try {
    const r = await m.create(me, { displayName: 'Sam' }, true)
    assert.ok(r.ok)
    if (!r.ok) return
    await writeFile(path.join(r.location, 'x.txt'), 'x')
    assert.equal((await m.removeOther(me, r.id, 'wrong')).ok, false)
    live.add(r.id)
    assert.equal((await m.removeOther(me, r.id, 'sam')).ok, false) // open
    live.delete(r.id)
    assert.equal((await m.removeOther(r.id, me, 'me')).ok, false) // non-admin
    const out = await m.removeOther(me, r.id, 'Sam')
    assert.equal(out.ok, true)
    assert.equal(await exists(r.location), false)
    assert.equal((await m.list(me)).length, 1)
    // The adopted profile (folder not named by its id) is never deleted from disk.
    const s = await m.create(me, { displayName: 'Kim' }, true)
    assert.ok(s.ok)
    if (!s.ok) return
    assert.equal((await m.deleteSelf(me)).ok, false) // last admin with another profile
    assert.equal((await m.setAdmin(me, s.id, true)).ok, true)
    const d = await m.deleteSelf(me)
    assert.deepEqual(d, { ok: true, folderKept: true })
    assert.equal(await exists(path.join(root, 'legacy-folder')), true)
  } finally {
    await done()
  }
})

test('delete self queues the folder; the sweep deletes it only when marked and not live', async () => {
  const live = new Set<string>()
  const { m, me, root, done } = await setup(live)
  try {
    const r = await m.create(me, { displayName: 'Sam' }, true)
    assert.ok(r.ok)
    if (!r.ok) return
    const del = await m.deleteSelf(r.id)
    assert.deepEqual(del, { ok: true, folderKept: false })
    assert.equal(await exists(path.join(r.location, DELETE_MARKER)), true)
    live.add(r.id)
    assert.equal(await m.sweepPending(), 0)
    assert.equal(await exists(r.location), true)
    live.clear()
    assert.equal(await m.sweepPending(), 1)
    assert.equal(await exists(r.location), false)
    // A queued path whose folder lost its marker is forgotten, not deleted.
    const other = path.join(root, '0123456789abcdef')
    await mkdir(other)
    await writeFile(path.join(root, 'reg', 'pending-delete.json'), JSON.stringify([other]))
    assert.equal(await m.sweepPending(), 0)
    assert.equal(await exists(other), true)
  } finally {
    await done()
  }
})
