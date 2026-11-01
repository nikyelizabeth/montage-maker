import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { newManifest, type Folder, type LibrarySnapshot } from '../src/shared/library'
import { BACKUP_MANIFEST, backupLibrary, copyLibraryTo, isInside, libraryFiles, readBackup, restoreBackup, verifyBackup } from '../src/main/library/backup'
import { NO_LIBRARY, defaultTarget, libraryChoice, outputPlaces, targetProblem, targetResult } from '../src/shared/outputTarget'

const AREA = 'ab'.repeat(16)

/** A small Library folder: manifest with one protected area, both indexes, objects, a removed copy and leftovers. */
async function makeLibrary(root: string): Promise<void> {
  const m = newManifest('mixed')
  m.domains.push({
    id: AREA,
    label: 'Protected folder',
    visibleName: false,
    record: {
      id: AREA,
      kind: 'shared',
      parent: null,
      wrap: { kdf: 'scrypt', salt: 'AA', n: 16384, r: 8, p: 1, iv: 'AA', tag: 'AA', wrapped: 'AA' },
      createdAt: '2026-01-01T00:00:00.000Z',
      changedAt: '2026-01-01T00:00:00.000Z'
    }
  } as never)
  await mkdir(path.join(root, 'objects', 'aa'), { recursive: true })
  await mkdir(path.join(root, 'removed'), { recursive: true })
  await mkdir(path.join(root, 'cache', AREA, 'thumbs'), { recursive: true })
  await writeFile(path.join(root, 'library.json'), JSON.stringify(m))
  await writeFile(path.join(root, 'index-plain.json'), '{"version":1}')
  await writeFile(path.join(root, `index-${AREA}.bin`), randomBytes(300))
  await writeFile(path.join(root, 'objects', 'aa', 'aa01.mp4'), randomBytes(5000))
  await writeFile(path.join(root, 'objects', 'aa', 'aa02'), randomBytes(7000))
  await writeFile(path.join(root, 'objects', 'aa', 'aa03.part'), randomBytes(10))
  await writeFile(path.join(root, 'removed', 'bb01'), randomBytes(100))
  await writeFile(path.join(root, 'cache', AREA, 'thumbs', 'x.bin'), randomBytes(100))
  await writeFile(path.join(root, 'library.json.123.tmp'), 'x')
}

const sameFiles = async (a: string, b: string, rels: string[]): Promise<void> => {
  for (const r of rels) assert.deepEqual(await readFile(path.join(a, r)), await readFile(path.join(b, r)), r)
}

test('libraryFiles carries the Library and leaves out caches and leftovers', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-bk-'))
  try {
    await makeLibrary(dir)
    const rels = (await libraryFiles(dir)).map((f) => f.rel).sort()
    assert.deepEqual(rels, ['index-plain.json', `index-${AREA}.bin`, 'library.json', 'objects/aa/aa01.mp4', 'objects/aa/aa02', 'removed/bb01'].sort())
    await assert.rejects(libraryFiles(path.join(dir, 'objects')), /no Library/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a backup is checked, complete and restores into a new folder byte for byte', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-bk-'))
  try {
    const lib = path.join(dir, 'lib')
    await mkdir(lib)
    await makeLibrary(lib)
    const out = path.join(dir, 'out')
    await mkdir(out)
    let last = 0
    const r = await backupLibrary(lib, out, undefined, (p) => (last = p.done))
    assert.equal(r.files, 6)
    assert.equal(last, r.bytes)
    assert.ok(!(await readdir(out)).some((n) => n.endsWith('.partial')))
    const m = await readBackup(r.dir)
    assert.equal(m.mode, 'mixed')
    assert.equal(m.areas, 1)
    const rels = m.files.map((f) => f.path)
    await sameFiles(lib, r.dir, rels)
    assert.ok(!existsSync(path.join(r.dir, 'cache')))
    const v = await verifyBackup(r.dir, undefined, () => {})
    assert.deepEqual(v.problems, [])

    const into = path.join(dir, 'restore')
    await mkdir(into)
    const back = await restoreBackup(r.dir, into, undefined, () => {})
    await sameFiles(lib, back.dir, rels)
    assert.ok(!existsSync(path.join(back.dir, BACKUP_MANIFEST)))
    // A second restore never reuses the first folder.
    const again = await restoreBackup(r.dir, into, undefined, () => {})
    assert.notEqual(again.dir, back.dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('damaged, incomplete or foreign backups are refused and nothing is restored', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-bk-'))
  try {
    const lib = path.join(dir, 'lib')
    await mkdir(lib)
    await makeLibrary(lib)
    const out = path.join(dir, 'out')
    await mkdir(out)
    const r = await backupLibrary(lib, out, undefined, () => {})
    // One flipped byte in an encrypted object.
    const obj = path.join(r.dir, 'objects', 'aa', 'aa02')
    const bytes = await readFile(obj)
    bytes[10] ^= 1
    await writeFile(obj, bytes)
    await rm(path.join(r.dir, 'removed', 'bb01'))
    const v = await verifyBackup(r.dir, undefined, () => {})
    assert.ok(v.problems.some((p) => /aa02 is damaged/.test(p)))
    assert.ok(v.problems.some((p) => /bb01 is missing/.test(p)))
    const into = path.join(dir, 'restore')
    await mkdir(into)
    await assert.rejects(restoreBackup(r.dir, into, undefined, () => {}), /can’t be restored/)
    assert.deepEqual(await readdir(into), [])

    // An index for an area with no key record.
    const r2 = await backupLibrary(lib, out, undefined, () => {})
    const lm = JSON.parse(await readFile(path.join(r2.dir, 'library.json'), 'utf8'))
    lm.domains = []
    await writeFile(path.join(r2.dir, 'library.json'), JSON.stringify(lm))
    const bm = JSON.parse(await readFile(path.join(r2.dir, BACKUP_MANIFEST), 'utf8'))
    const { createHash } = await import('node:crypto')
    const entry = bm.files.find((f: { path: string }) => f.path === 'library.json')
    const text = await readFile(path.join(r2.dir, 'library.json'))
    entry.size = text.length
    entry.sha256 = createHash('sha256').update(text).digest('hex')
    await writeFile(path.join(r2.dir, BACKUP_MANIFEST), JSON.stringify(bm))
    const v2 = await verifyBackup(r2.dir, undefined, () => {})
    assert.ok(v2.problems.some((p) => /no key record/.test(p)))

    await assert.rejects(readBackup(lib), /isn’t a Library backup/)
    await assert.rejects(readBackup(r.dir + '.partial'), /interrupted/)
    // A record pointing outside the backup is refused before anything is read.
    const bad = JSON.parse(await readFile(path.join(r.dir, BACKUP_MANIFEST), 'utf8'))
    bad.files.push({ path: '../evil', size: 1, sha256: 'a'.repeat(64) })
    await writeFile(path.join(r.dir, BACKUP_MANIFEST), JSON.stringify(bad))
    await assert.rejects(readBackup(r.dir), /damaged/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('an interrupted backup leaves no backup behind and the Library unchanged', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-bk-'))
  try {
    const lib = path.join(dir, 'lib')
    await mkdir(lib)
    await makeLibrary(lib)
    const before = await libraryFiles(lib)
    const out = path.join(dir, 'out')
    await mkdir(out)
    const ac = new AbortController()
    await assert.rejects(
      backupLibrary(lib, out, ac.signal, (p) => {
        if (p.done > 0) ac.abort()
      })
    )
    assert.deepEqual(await readdir(out), [])
    assert.deepEqual(await libraryFiles(lib), before)
    await assert.rejects(backupLibrary(lib, path.join(lib, 'objects'), undefined, () => {}), /outside the Library/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('moving copies and checks everything and keeps the original folder', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-bk-'))
  try {
    const lib = path.join(dir, 'Lib')
    await mkdir(lib)
    await makeLibrary(lib)
    const before = await libraryFiles(lib)
    const dest = path.join(dir, 'dest')
    await mkdir(dest)
    const r = await copyLibraryTo(lib, dest, undefined, () => {})
    assert.equal(r.dir, path.join(dest, 'Lib'))
    await sameFiles(lib, r.dir, before.map((f) => f.rel))
    assert.deepEqual(await libraryFiles(lib), before)
    // The name is taken now: a second copy gets its own folder.
    const r2 = await copyLibraryTo(lib, dest, undefined, () => {})
    assert.equal(r2.dir, path.join(dest, 'Lib (2)'))
    await assert.rejects(copyLibraryTo(lib, lib, undefined, () => {}), /outside the current Library/)
    assert.ok(isInside(path.join(lib, 'a'), lib) && !isInside(dest, lib))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ---------- output destinations ----------

const folder = (id: string, domain: string | null, parent: string | null = null, protection: Folder['protection'] = domain ? 'shared' : 'none'): Folder => ({
  id,
  name: id.toUpperCase(),
  parent,
  protection,
  domain,
  createdAt: ''
})
type Lib = Pick<LibrarySnapshot, 'exists' | 'mode' | 'strict' | 'folders'> & { protection: Pick<LibrarySnapshot['protection'], 'areas'> }
const area = (id: string, unlocked: boolean, kind: 'shared' | 'separate' = 'shared') => ({ id, label: 'P', kind, unlocked, recovery: false, parent: null, folderId: null })
const snap = (extra: Partial<Lib> = {}): Lib => ({
  exists: true,
  mode: 'mixed',
  strict: false,
  folders: [folder('plain', null), folder('enc', AREA), folder('sep', 'cd'.repeat(16), null, 'separate')],
  protection: { areas: [area(AREA, true), area('cd'.repeat(16), false, 'separate')] },
  ...extra
})

test('output places show protection and what is locked', () => {
  const p = outputPlaces(snap())
  assert.deepEqual(
    p.map((x) => [x.id, x.encrypted, x.locked]),
    [
      [null, false, false],
      ['enc', true, false],
      ['plain', false, false],
      ['sep', true, true]
    ]
  )
  const c = outputPlaces(snap({ mode: 'encrypted' }))
  assert.deepEqual([c[0].encrypted, c[0].locked], [true, false])
  const locked = outputPlaces(snap({ mode: 'encrypted', protection: { areas: [area(AREA, false)] } }))
  assert.equal(locked[0].locked, true)
})

test('output destination defaults and refusals', () => {
  const lib = snap()
  assert.deepEqual(defaultTarget(lib, true, false), { keepFile: true, library: true, folderId: null })
  assert.deepEqual(defaultTarget(lib, false, false), NO_LIBRARY)
  assert.deepEqual(defaultTarget(lib, true, true), NO_LIBRARY)
  assert.deepEqual(defaultTarget(snap({ mode: 'encrypted' }), true, false), NO_LIBRARY)
  assert.deepEqual(defaultTarget(null, true, false), NO_LIBRARY)

  assert.match(targetProblem({ keepFile: false, library: false, folderId: null }, lib, false)!, /at least one/)
  assert.equal(targetProblem(NO_LIBRARY, null, false), null)
  assert.match(targetProblem({ keepFile: true, library: true, folderId: null }, null, false)!, /no Library/)
  assert.match(targetProblem({ keepFile: true, library: true, folderId: 'sep' }, lib, false)!, /locked/)
  assert.match(targetProblem({ keepFile: true, library: true, folderId: 'gone' }, lib, false)!, /no longer exists/)
  assert.match(targetProblem({ keepFile: true, library: true, folderId: 'plain' }, lib, true)!, /only to encrypted/)
  assert.equal(targetProblem({ keepFile: true, library: true, folderId: 'enc' }, lib, true), null)
  assert.equal(targetProblem({ keepFile: false, library: true, folderId: 'enc' }, lib, false), null)
  assert.match(targetProblem({ keepFile: false, library: true, folderId: 'enc' }, snap({ strict: true }), false)!, /Strict mode/)

  assert.equal(libraryChoice(NO_LIBRARY), null)
  assert.deepEqual(libraryChoice({ keepFile: false, library: true, folderId: 'enc' }), { folderId: 'enc', keepFile: false })
})

test('the resulting protection is described for each combination', () => {
  const plain = { id: null, label: '', encrypted: false, locked: false }
  const enc = { id: 'enc', label: '', encrypted: true, locked: false }
  assert.match(targetResult(NO_LIBRARY, undefined, 'X'), /unencrypted files in X/)
  assert.match(targetResult({ keepFile: true, library: true, folderId: null }, plain, 'X'), /lists them where they are/)
  assert.match(targetResult({ keepFile: false, library: true, folderId: null }, plain, 'X'), /Unencrypted copies kept inside the Library/)
  assert.match(targetResult({ keepFile: true, library: true, folderId: 'enc' }, enc, 'X'), /encrypted copy in the Library, and a normal unencrypted file/)
  assert.match(targetResult({ keepFile: false, library: true, folderId: 'enc' }, enc, 'X'), /Only an encrypted copy/)
})

test('a backup whose Library files name paths outside the Library is refused', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-bk-'))
  try {
    const out = path.join(dir, 'out')
    await mkdir(out)
    const cases: [string, (lib: string) => Promise<void>, RegExp][] = [
      [
        'object',
        (lib) =>
          writeFile(
            path.join(lib, 'index-plain.json'),
            JSON.stringify({ version: 1, assets: [{ id: 'x', originalName: 'x.docx', storage: { type: 'object', object: '../../../Users/v/x.docx', encrypted: false } }] })
          ),
        /index-plain\.json lists items/
      ],
      [
        'folder domain',
        (lib) => writeFile(path.join(lib, 'index-plain.json'), JSON.stringify({ version: 1, folders: [{ id: 'f', name: 'f', parent: null, protection: 'separate', domain: '../../Users/v/Documents' }] })),
        /index-plain\.json lists items/
      ]
    ]
    for (const [name, spoil, why] of cases) {
      const lib = path.join(dir, `lib-${name.replace(/ /g, '-')}`)
      await mkdir(lib)
      await makeLibrary(lib)
      await spoil(lib)
      const bk = (await backupLibrary(lib, out, undefined, () => {})).dir
      const v = await verifyBackup(bk, undefined, () => {})
      assert.ok(v.problems.some((p) => why.test(p)), `${name}: ${v.problems.join(' | ')}`)
      const target = path.join(dir, `restore-${name.replace(/ /g, '-')}`)
      await mkdir(target)
      await assert.rejects(restoreBackup(bk, target, undefined, () => {}), /can.t be restored/, name)
      assert.deepEqual(await readdir(target), [], name)
    }

    // An area id that is a path: the backup's own Library file is refused.
    const lib = path.join(dir, 'lib-area')
    await mkdir(lib)
    await makeLibrary(lib)
    const bk = (await backupLibrary(lib, out, undefined, () => {})).dir
    const m = JSON.parse(await readFile(path.join(bk, 'library.json'), 'utf8'))
    m.domains[0].id = m.domains[0].record.id = '../../Users/v/Documents'
    const text = JSON.stringify(m)
    await writeFile(path.join(bk, 'library.json'), text)
    // Keep the backup's record consistent, as a crafted backup would.
    const { createHash } = await import('node:crypto')
    const rec = JSON.parse(await readFile(path.join(bk, BACKUP_MANIFEST), 'utf8'))
    const entry = rec.files.find((f: { path: string }) => f.path === 'library.json')
    entry.size = Buffer.byteLength(text)
    entry.sha256 = createHash('sha256').update(text).digest('hex')
    await writeFile(path.join(bk, BACKUP_MANIFEST), JSON.stringify(rec))
    const v = await verifyBackup(bk, undefined, () => {})
    assert.ok(v.problems.some((p) => /Library file can.t be read: .*damaged/.test(p)), v.problems.join(' | '))
    await assert.rejects(restoreBackup(bk, out, undefined, () => {}), /can.t be restored/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
