import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createHash, createHmac } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { RegistryError, checkAvatar, cleanDisplayName, cleanLocation, normalizeUsername } from '../src/shared/profiles'

const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const
const LOC = 'C:\\Users\\x\\Profiles\\aaaaaaaaaaaaaaaa'

async function fresh(): Promise<{ reg: ProfileRegistry; root: string; stats: { derivations: number; trials: number }; done: () => Promise<void> }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-reg-'))
  const stats = { derivations: 0, trials: 0 }
  const reg = new ProfileRegistry(root, { kdf: CHEAP, stats, lockTimeoutMs: 5000 })
  return { reg, root, stats, done: () => rm(root, { recursive: true, force: true }) }
}

const png = (w: number, h: number, extra = 0): Uint8Array => {
  const b = Buffer.alloc(33 + extra)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0)
  b.writeUInt32BE(13, 8)
  b.write('IHDR', 12)
  b.writeUInt32BE(w, 16)
  b.writeUInt32BE(h, 20)
  return b
}

test('rules: names, usernames, locations, avatars', () => {
  assert.equal(cleanDisplayName('  Ana  '), 'Ana')
  assert.equal(cleanDisplayName(''), null)
  assert.equal(cleanDisplayName('x'.repeat(41)), null)
  assert.equal(cleanDisplayName('a\nb'), null)
  assert.equal(normalizeUsername('  ANA_1 '), 'ana_1')
  assert.equal(normalizeUsername('ab'), null)
  assert.equal(normalizeUsername('x'.repeat(33)), null)
  assert.equal(cleanLocation('relative\\path'), null)
  assert.equal(cleanLocation(LOC), LOC)
  assert.equal(checkAvatar(png(128, 128)), null)
  assert.notEqual(checkAvatar(png(129, 10)), null)
  assert.notEqual(checkAvatar(png(10, 10, 25 * 1024)), null)
  assert.notEqual(checkAvatar(Buffer.from('not an image at all, just text bytes')), null)
})

test('visible profiles: add, update, remove, round trip, decoys', async () => {
  const t = await fresh()
  try {
    await t.reg.init()
    const a = await t.reg.addVisible({ displayName: 'Me', location: LOC, isAdmin: true })
    const b = await t.reg.addVisible({ displayName: 'Ben', location: LOC.replace('aaaa', 'bbbb'), username: 'ben' })
    const list = await t.reg.peekVisible()
    assert.deepEqual(list.map((e) => e.displayName), ['Me', 'Ben'])
    assert.equal(list[0].isAdmin, true)
    assert.match(a.id, /^[0-9a-f]{16}$/)
    await t.reg.updateVisible(b.id, { displayName: 'Benny', isAdmin: true })
    assert.equal((await t.reg.peekVisible())[1].displayName, 'Benny')
    await assert.rejects(t.reg.addVisible({ displayName: 'Bob', location: LOC, username: 'BEN' }), (e: RegistryError) => e.code === 'duplicate')
    await assert.rejects(t.reg.addVisible({ displayName: '', location: LOC }), (e: RegistryError) => e.code === 'invalid')
    await t.reg.removeVisible(a.id)
    assert.deepEqual((await t.reg.peekVisible()).map((e) => e.displayName), ['Benny'])
    const dirs = (await readdir(t.root, { withFileTypes: true })).filter((d) => d.isDirectory())
    assert.equal(dirs.length, 3)
  } finally {
    await t.done()
  }
})

test('16 visible slots full: the 17th is refused', async () => {
  const t = await fresh()
  try {
    for (let i = 0; i < 16; i++) await t.reg.addVisible({ displayName: `P${i}`, location: LOC })
    await assert.rejects(t.reg.addVisible({ displayName: 'P16', location: LOC }), (e: RegistryError) => e.code === 'full')
    assert.equal((await t.reg.peekVisible()).length, 16)
  } finally {
    await t.done()
  }
})

test('hidden: create, find, wrong password equals no such profile (same work, same answer)', async () => {
  const t = await fresh()
  try {
    const h = await t.reg.createHidden('Secret_User', 'correct horse', { displayName: 'Hidden One', location: LOC })
    assert.equal(h.entry.username, 'secret_user')
    h.zero()
    const ok = await t.reg.openHidden('secret_user', 'correct horse')
    assert.equal(ok?.entry.displayName, 'Hidden One')
    ok?.zero()
    // Case-insensitive username
    assert.ok(await t.reg.openHidden('SECRET_user', 'correct horse'))
    t.stats.derivations = 0
    t.stats.trials = 0
    const wrongPw = await t.reg.openHidden('secret_user', 'wrong password')
    const d1 = t.stats.derivations, r1 = t.stats.trials
    t.stats.derivations = 0
    t.stats.trials = 0
    const noUser = await t.reg.openHidden('nobody_here', 'wrong password')
    const d2 = t.stats.derivations, r2 = t.stats.trials
    t.stats.derivations = 0
    t.stats.trials = 0
    const junk = await t.reg.openHidden('', '')
    assert.equal(wrongPw, null)
    assert.equal(noUser, null)
    assert.equal(junk, null)
    assert.deepEqual([d1, r1], [d2, r2])
    assert.deepEqual([t.stats.derivations, t.stats.trials], [d1, r1])
    assert.equal(d1, 1)
    assert.equal(r1, 3)
    // Hidden profiles never show in the visible list
    assert.deepEqual(await t.reg.peekVisible(), [])
  } finally {
    await t.done()
  }
})

test('hidden: rules (password length, duplicate credentials, username clash with visible)', async () => {
  const t = await fresh()
  try {
    await assert.rejects(t.reg.createHidden('abc', 'short', { displayName: 'X', location: LOC }), (e: RegistryError) => e.code === 'invalid')
    await t.reg.createHidden('abc', 'longenough', { displayName: 'X', location: LOC })
    await assert.rejects(t.reg.createHidden('abc', 'longenough', { displayName: 'Y', location: LOC }), (e: RegistryError) => e.code === 'duplicate')
    await t.reg.addVisible({ displayName: 'Vis', location: LOC, username: 'vis_user' })
    await assert.rejects(t.reg.createHidden('VIS_user', 'longenough2', { displayName: 'Z', location: LOC }), (e: RegistryError) => e.code === 'duplicate')
  } finally {
    await t.done()
  }
})

test('hidden: update, lastUsed rewrite, remove, survives loss of one or two copies', async () => {
  const t = await fresh()
  try {
    const h = await t.reg.createHidden('someone', 'password-1', { displayName: 'Some One', location: LOC })
    await t.reg.updateHidden(h, { displayName: 'Renamed', location: LOC.replace('aaaa', 'cccc') })
    const again = await t.reg.openHidden('someone', 'password-1')
    assert.equal(again?.entry.displayName, 'Renamed')
    // Overwrite two of the three copies with random bytes: still found, and healed by the sign-in rewrite
    const file = path.join(t.root, 'profiles.bin')
    const buf = await readFile(file)
    const base = 64 + 16 * 36864
    for (const i of h.indexes.slice(0, 2)) buf.fill(7, base + i * 2048, base + (i + 1) * 2048)
    // Re-seal the keyless checksum (an overwrite by another profile's creation would do the same)
    const salt = buf.subarray(28, 44)
    const macKey = createHash('sha256').update('mm:registry:mac:v1').update(salt).digest()
    createHmac('sha256', macKey).update(buf.subarray(0, buf.length - 32)).digest().copy(buf, buf.length - 32)
    await writeFile(file, buf)
    await writeFile(path.join(t.root, 'profiles.bin.bak'), buf)
    const viaBak = await t.reg.openHidden('someone', 'password-1')
    assert.equal(viaBak?.entry.displayName, 'Renamed')
    await t.reg.removeHidden(viaBak!)
    assert.equal(await t.reg.openHidden('someone', 'password-1'), null)
  } finally {
    await t.done()
  }
})

test('visible to hidden leaves no old visible bytes in main or backup; and back', async () => {
  const t = await fresh()
  try {
    const marker = 'UNIQUE-VISIBLE-NAME'
    const v = await t.reg.addVisible({ displayName: marker, location: LOC.replace('aaaa', 'dddd') })
    await t.reg.addVisible({ displayName: 'Other', location: LOC })
    const has = async (s: string): Promise<boolean> => {
      for (const f of ['profiles.bin', 'profiles.bin.bak']) {
        const b = await readFile(path.join(t.root, f)).catch(() => Buffer.alloc(0))
        if (b.includes(Buffer.from(s))) return true
      }
      return false
    }
    assert.equal(await has(marker), true)
    const h = await t.reg.makeHidden(v.id, 'moved_user', 'pass-word-1')
    assert.equal(await has(marker), false)
    assert.equal(await has('dddd'), false)
    assert.deepEqual((await t.reg.peekVisible()).map((e) => e.displayName), ['Other'])
    assert.equal(h.entry.id, v.id)
    const back = await t.reg.makeVisible(h)
    assert.equal(back.id, v.id)
    assert.equal(await t.reg.openHidden('moved_user', 'pass-word-1'), null)
    assert.equal((await t.reg.peekVisible()).length, 2)
  } finally {
    await t.done()
  }
})

test('every use rewrites the whole file (bytes differ, nothing in the header leaks which slot changed)', async () => {
  const t = await fresh()
  try {
    await t.reg.createHidden('someone', 'password-1', { displayName: 'S', location: LOC })
    const f = path.join(t.root, 'profiles.bin')
    const a = await readFile(f)
    await t.reg.touch()
    const b = await readFile(f)
    assert.equal(a.length, b.length)
    assert.equal(b.readBigUInt64BE(8), a.readBigUInt64BE(8) + 1n)
    // The empty visible region is fresh random on each write
    assert.notDeepEqual(a.subarray(64, 64 + 36864), b.subarray(64, 64 + 36864))
  } finally {
    await t.done()
  }
})

test('tamper: damaged main falls back to backup; both damaged is an error, not an empty list', async () => {
  const t = await fresh()
  try {
    await t.reg.addVisible({ displayName: 'Keep', location: LOC })
    await t.reg.touch()
    const main = path.join(t.root, 'profiles.bin')
    const b = await readFile(main)
    b[100] ^= 0xff
    await writeFile(main, b)
    assert.deepEqual((await t.reg.peekVisible()).map((e) => e.displayName), ['Keep'])
    const bak = path.join(t.root, 'profiles.bin.bak')
    const c = await readFile(bak)
    c[100] ^= 0xff
    await writeFile(bak, c)
    assert.deepEqual(await t.reg.peekVisible(), [])
    await assert.rejects(t.reg.addVisible({ displayName: 'New', location: LOC }), (e: RegistryError) => e.code === 'corrupt')
  } finally {
    await t.done()
  }
})

test('a leftover .new from a crash is used, and stale temp files are scrubbed', async () => {
  const t = await fresh()
  try {
    await t.reg.addVisible({ displayName: 'First', location: LOC })
    const main = path.join(t.root, 'profiles.bin')
    const good = await readFile(main)
    await t.reg.addVisible({ displayName: 'Second', location: LOC })
    const newer = await readFile(main)
    // Simulate: crash after .new was made durable but before the rename (main/bak are the older generation)
    await writeFile(main, good)
    await writeFile(path.join(t.root, 'profiles.bin.bak'), good)
    await writeFile(path.join(t.root, 'profiles.bin.new'), newer)
    await writeFile(path.join(t.root, 'profiles.bin.1234.tmp'), 'OLD VISIBLE BYTES')
    assert.deepEqual((await t.reg.peekVisible()).map((e) => e.displayName), ['First', 'Second'])
    await t.reg.touch()
    assert.equal((await readdir(t.root)).some((n) => n.endsWith('.tmp') || n.endsWith('.new')), false)
  } finally {
    await t.done()
  }
})

test('concurrent writers (two registry objects, one folder) lose no update', async () => {
  const t = await fresh()
  const other = new ProfileRegistry(t.root, { kdf: CHEAP, lockTimeoutMs: 15000 })
  try {
    await t.reg.init()
    const jobs: Promise<unknown>[] = []
    for (let i = 0; i < 6; i++) {
      jobs.push(t.reg.addVisible({ displayName: `A${i}`, location: LOC }))
      jobs.push(other.addVisible({ displayName: `B${i}`, location: LOC }))
    }
    await Promise.all(jobs)
    const names = (await t.reg.peekVisible()).map((e) => e.displayName).sort()
    assert.equal(names.length, 12)
    assert.equal(new Set(names).size, 12)
  } finally {
    await t.done()
  }
})

test('avatars: only valid small PNG/JPEG on visible entries', async () => {
  const t = await fresh()
  try {
    const ok = await t.reg.addVisible({ displayName: 'Pic', location: LOC, avatar: Buffer.from(png(64, 64)).toString('base64') })
    assert.ok(ok.avatar)
    await assert.rejects(t.reg.addVisible({ displayName: 'Big', location: LOC, avatar: Buffer.from(png(500, 500)).toString('base64') }), (e: RegistryError) => e.code === 'invalid')
    await assert.rejects(t.reg.addVisible({ displayName: 'Bad', location: LOC, avatar: 'AAAA' }), (e: RegistryError) => e.code === 'invalid')
  } finally {
    await t.done()
  }
})
