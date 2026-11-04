import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, truncate, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { Crash, migrate, pendingMigrationSync, recoverMigration, type MigrationOptions } from '../src/main/migration'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { registryRoot } from '../src/main/profileContext'

const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const

/** Real shapes: app lock (vault + backup + log), plain profile, settings, jobs, library manifest; some bytes are not text. */
const FIXTURE: Record<string, string | Buffer> = {
  'vault.json': JSON.stringify({ version: 3, wraps: { pin: 'pin-wrap-secret-marker-abc' }, recovery: 'recovery-secret-marker-def' }),
  'vault.json.bak': JSON.stringify({ version: 3, wraps: { pin: 'old' } }),
  'profile.json': JSON.stringify({ version: 1, profile: { displayName: 'Nick', autoOpen: false } }),
  'security-log.bin': Buffer.from([0, 1, 2, 3, 250, 251, 252]),
  'settings.enc': Buffer.from('encrypted-settings-bytes'),
  'jobs.json': '[]',
  'library.json': JSON.stringify({ version: 2, folders: [] })
}

async function setup(): Promise<{ dir: string; data: string; root: string; o: MigrationOptions; hashes: () => Promise<Record<string, string>>; done: () => Promise<void> }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-mig-'))
  const data = path.join(dir, 'data')
  const root = path.join(dir, 'data Profiles')
  await mkdir(data)
  for (const [n, c] of Object.entries(FIXTURE)) await writeFile(path.join(data, n), c)
  await mkdir(path.join(data, 'thumbs'))
  await writeFile(path.join(data, 'thumbs', 'a.jpg'), 'media-ish')
  const hashes = async (): Promise<Record<string, string>> => {
    const out: Record<string, string> = {}
    for (const n of (await readdir(data, { recursive: true })).sort()) {
      if (n === 'profile-meta.json') continue
      try {
        out[n] = createHash('sha256').update(await readFile(path.join(data, n))).digest('hex')
      } catch {
        // directory
      }
    }
    return out
  }
  return { dir, data, root, o: { dataDir: data, root, registry: { kdf: CHEAP, lockTimeoutMs: 5000 } }, hashes, done: () => rm(dir, { recursive: true, force: true }) }
}

const POINTS = ['after-started', 'after-backup', 'before-registry', 'mid-registry', 'after-registry', 'before-meta', 'after-meta', 'before-verify', 'after-verify', 'after-done']

test('migrate: profile 1 is slot 0, data folder bytes unchanged, backup and manifest written', async () => {
  const t = await setup()
  try {
    const before = await t.hashes()
    const r = await migrate(t.o)
    assert.equal(r.ok, true)
    if (!r.ok) return
    assert.deepEqual(await t.hashes(), before)
    const list = await new ProfileRegistry(t.root, t.o.registry).peekVisible()
    assert.equal(list.length, 1)
    assert.equal(list[0].id, r.id)
    assert.equal(list[0].displayName, 'Nick')
    assert.equal(list[0].isAdmin, true)
    assert.equal(list[0].location, t.data)
    const meta = JSON.parse(await readFile(path.join(t.data, 'profile-meta.json'), 'utf8'))
    assert.equal(meta.id, r.id)
    const manifest = JSON.parse(await readFile(path.join(r.backupDir, 'manifest.json'), 'utf8'))
    assert.deepEqual(manifest.files.map((f: { name: string }) => f.name).sort(), Object.keys(FIXTURE).sort())
    assert.equal(existsSync(path.join(r.backupDir, 'thumbs')), false, 'media is never copied')
    assert.equal(JSON.parse(await readFile(path.join(t.root, 'migration.json'), 'utf8')).step, 'done')
    assert.equal(pendingMigrationSync(t.root), null)
    assert.equal((await migrate(t.o)).ok, false, 'second set-up refused')
  } finally {
    await t.done()
  }
})

test('name falls back to "Me" without profile.json', async () => {
  const t = await setup()
  try {
    await rm(path.join(t.data, 'profile.json'))
    assert.equal((await migrate(t.o)).ok, true)
    assert.equal((await new ProfileRegistry(t.root, t.o.registry).peekVisible())[0].displayName, 'Me')
  } finally {
    await t.done()
  }
})

test('preflight failures change nothing', async () => {
  const t = await setup()
  try {
    const before = await t.hashes()
    const cases: Array<[string, Partial<MigrationOptions>]> = [
      ['in use', { inUse: async () => true }],
      ['missing library', { mustExist: [path.join(t.dir, 'no-such-library')] }],
      ['low disk', { freeBytes: async () => 10 }]
    ]
    for (const [name, extra] of cases) {
      const r = await migrate({ ...t.o, ...extra })
      assert.equal(r.ok, false, name)
      assert.equal(existsSync(path.join(t.root, 'profiles.bin')), false, name)
      assert.equal(existsSync(path.join(t.root, 'migration.json')), false, name)
      assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), false, name)
    }
    await writeFile(path.join(t.data, 'vault.json'), '{ not json')
    await rm(path.join(t.data, 'vault.json.bak'))
    const r = await migrate(t.o)
    assert.equal(r.ok, false, 'unreadable vault')
    assert.equal(existsSync(path.join(t.root, 'migration.json')), false)
    assert.notDeepEqual(await t.hashes(), before)
    assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), false)
  } finally {
    await t.done()
  }
})

for (const point of POINTS) {
  test(`error at ${point}: rolled back, data folder bytes unchanged, legacy mode again`, async () => {
    const t = await setup()
    try {
      const before = await t.hashes()
      const r = await migrate({
        ...t.o,
        fault: (p) => {
          if (p === point) throw new Error('disk full')
        }
      })
      if (point === 'after-done') {
        // past the commit point: the error leaves a finished migration
        assert.equal(r.ok, true)
        assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), true)
        return
      }
      assert.equal(r.ok, false)
      assert.equal(r.ok === false && r.rolledBack, true)
      assert.deepEqual(await t.hashes(), before)
      assert.equal(existsSync(path.join(t.root, 'profiles.bin')), false)
      assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), false)
      assert.equal(pendingMigrationSync(t.root), null)
      assert.equal(JSON.parse(await readFile(path.join(t.root, 'migration.json'), 'utf8')).step, 'rolled-back')
      assert.deepEqual((await readdir(t.root)).filter((n) => /^[0-9a-f]{16}$/.test(n)), [], 'decoys removed')
      // and a later attempt works
      assert.equal((await migrate(t.o)).ok, true)
    } finally {
      await t.done()
    }
  })

  test(`crash at ${point}: next start ends in done or rolled-back, bytes unchanged`, async () => {
    const t = await setup()
    try {
      const before = await t.hashes()
      await assert.rejects(
        migrate({
          ...t.o,
          fault: (p) => {
            if (p === point) throw new Crash(p)
          }
        }),
        Crash
      )
      const pending = pendingMigrationSync(t.root)
      const out = await recoverMigration(t.o)
      if (point === 'after-done') {
        assert.equal(pending, null)
        assert.equal(out, 'none')
      } else {
        assert.ok(pending, 'unfinished state is visible synchronously at start-up')
        assert.ok(out === 'done' || out === 'rolled-back', out)
      }
      assert.equal(pendingMigrationSync(t.root), null)
      assert.deepEqual(await t.hashes(), before)
      const hasReg = (await new ProfileRegistry(t.root, t.o.registry).peekVisible()).length === 1
      assert.equal(hasReg, existsSync(path.join(t.data, 'profile-meta.json')), 'registry and marker agree')
      if (out === 'rolled-back') assert.equal(hasReg, false)
      assert.equal(await recoverMigration(t.o), 'none')
    } finally {
      await t.done()
    }
  })
}

test('a crash before the registry exists is rolled back; after it, completed', async () => {
  for (const [point, expected] of [['before-registry', 'rolled-back'], ['after-registry', 'done'], ['after-meta', 'done']] as const) {
    const t = await setup()
    try {
      await assert.rejects(migrate({ ...t.o, fault: (p) => { if (p === point) throw new Crash(p) } }), Crash)
      assert.equal(await recoverMigration(t.o), expected, point)
    } finally {
      await t.done()
    }
  }
})

test('a live file changed during the migration is detected and the original is restored', async () => {
  const t = await setup()
  try {
    const before = await t.hashes()
    const r = await migrate({
      ...t.o,
      fault: async (p) => {
        if (p === 'before-verify') await writeFile(path.join(t.data, 'vault.json'), JSON.stringify({ tampered: true }))
      }
    })
    assert.equal(r.ok, false)
    assert.deepEqual(await t.hashes(), before)
  } finally {
    await t.done()
  }
})

test('truncated registry after a crash: rolled back, nothing left half-done', async () => {
  const t = await setup()
  try {
    const before = await t.hashes()
    await assert.rejects(migrate({ ...t.o, fault: (p) => { if (p === 'after-meta') throw new Crash(p) } }), Crash)
    await truncate(path.join(t.root, 'profiles.bin'), 100)
    await truncate(path.join(t.root, 'profiles.bin.bak'), 100).catch(() => {})
    assert.equal(await recoverMigration(t.o), 'rolled-back')
    assert.deepEqual(await t.hashes(), before)
    assert.equal(existsSync(path.join(t.root, 'profiles.bin')), false)
    assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), false)
  } finally {
    await t.done()
  }
})

test('an unreadable state file before any registry exists is rolled back from the newest backup', async () => {
  const t = await setup()
  try {
    const before = await t.hashes()
    await assert.rejects(migrate({ ...t.o, fault: (p) => { if (p === 'after-backup') throw new Crash(p) } }), Crash)
    await writeFile(path.join(t.root, 'migration.json'), '{ broken')
    assert.ok(pendingMigrationSync(t.root))
    assert.equal(await recoverMigration(t.o), 'rolled-back')
    assert.deepEqual(await t.hashes(), before)
    assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), false)
  } finally {
    await t.done()
  }
})

test('an unreadable state file next to a live registry never rolls back (security review)', async () => {
  const t = await setup()
  try {
    assert.equal((await migrate(t.o)).ok, true)
    const after = await t.hashes()
    await writeFile(path.join(t.root, 'migration.json'), '{ broken')
    assert.equal(pendingMigrationSync(t.root), null)
    assert.equal(await recoverMigration(t.o), 'none')
    assert.equal(existsSync(path.join(t.root, 'profiles.bin')), true)
    assert.equal(existsSync(path.join(t.data, 'profile-meta.json')), true)
    assert.deepEqual(await t.hashes(), after)
    assert.equal(JSON.parse(await readFile(path.join(t.root, 'migration.json'), 'utf8')).step, 'done')
  } finally {
    await t.done()
  }
})

test('a legacy (no profiles) start writes nothing: probing a missing registry creates no file or folder', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-legacy-'))
  try {
    const root = path.join(dir, 'data Profiles')
    assert.equal(pendingMigrationSync(root), null)
    assert.deepEqual(new ProfileRegistry(root, { kdf: CHEAP }).peekVisibleSync(), [])
    assert.equal(existsSync(root), false)
    assert.deepEqual(await readdir(dir), [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('the registry holds no profile secrets: an admin\'s registry has no vault or key bytes of another profile', async () => {
  const t = await setup()
  try {
    const r = await migrate(t.o)
    assert.equal(r.ok, true)
    const reg = new ProfileRegistry(t.root, t.o.registry)
    await reg.addVisible({ displayName: 'Other', location: path.join(t.dir, 'other'), isAdmin: false } as never)
    for (const f of await readdir(t.root)) {
      let bytes: Buffer
      try {
        bytes = await readFile(path.join(t.root, f))
      } catch {
        continue
      }
      for (const marker of ['pin-wrap-secret-marker-abc', 'recovery-secret-marker-def', 'encrypted-settings-bytes', 'wraps']) assert.equal(bytes.includes(marker), false, `${f} must not contain ${marker}`)
    }
  } finally {
    await t.done()
  }
})

test('Stable and Dev use different registry roots and never create files in each other', async () => {
  const appData = await mkdtemp(path.join(os.tmpdir(), 'mm-mig-ch-'))
  try {
    const stable = registryRoot(appData, 'Montage Maker Stable')
    const dev = registryRoot(appData, 'Montage Maker Dev')
    assert.notEqual(stable.toLowerCase(), dev.toLowerCase())
    const data = path.join(appData, 'Montage Maker Dev')
    await mkdir(data)
    await writeFile(path.join(data, 'profile.json'), JSON.stringify({ version: 1, profile: { displayName: 'D', autoOpen: false } }))
    assert.equal((await migrate({ dataDir: data, root: dev, registry: { kdf: CHEAP } })).ok, true)
    assert.equal(existsSync(stable), false)
    assert.deepEqual((await readdir(appData)).sort(), ['Montage Maker Dev', 'Montage Maker Dev Profiles'])
  } finally {
    await rm(appData, { recursive: true, force: true })
  }
})
