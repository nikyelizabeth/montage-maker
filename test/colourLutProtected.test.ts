import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

// QA-1.6.19c cp2: behavioural check that a LUT held in an encrypted (protected) Library area is only
// ever written as plaintext into a disposable staging dir, never the shared cache, and that `dispose`
// removes it. Isolated data under %TEMP%.
test('protected LUT: plain copy only in a disposable staging dir; shared cache stays empty; dispose removes it', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mm-lutprot-'))
  process.env['MM_STUB_USERDATA'] = root
  process.env['MONTAGE_USER_DATA'] = root
  try {
    const { keyring } = await import('../src/main/keyring')
    const { encryptChunked } = await import('../src/main/chunked')
    const { cubeToText } = await import('../src/shared/colour/cubeParse')
    const { identityCubeFixture } = await import('../src/shared/colour/bake')
    const { parseCube } = await import('../src/shared/colour/cubeParse')
    const { ensureUserLutCube } = await import('../src/main/library/lutStore')

    keyring.setKdf({ N: 1024, r: 8, p: 1 })
    const { record } = await keyring.create('folder', 'pw')
    const key = keyring.handleFor(record.id, 'area')
    assert.ok(key, 'protected area unlocked')

    const text = cubeToText(parseCube(identityCubeFixture()))
    const id = `mmlut:${randomBytes(8).toString('hex')}`
    const object = 'ab/protected.cube'
    const lutsRoot = path.join(root, 'library', 'luts')
    await mkdir(path.join(lutsRoot, 'objects', 'ab'), { recursive: true })
    await writeFile(
      path.join(lutsRoot, 'objects', object),
      encryptChunked(key, Buffer.from(record.id, 'hex'), Buffer.from(text, 'utf8'))
    )
    const entry = { id, title: 'Protected', kind: '3d', size: 2, sha256: 'x', encrypted: true, object, domain: record.id }
    await writeFile(path.join(lutsRoot, 'index.json'), JSON.stringify({ version: 1, entries: [entry] }))
    // the stored object really is ciphertext
    assert.ok(!(await readFile(path.join(lutsRoot, 'objects', object), 'utf8')).includes('LUT_3D_SIZE'))

    const cacheDir = path.join(root, 'cache')
    await mkdir(cacheDir, { recursive: true })
    const out = await ensureUserLutCube(cacheDir, id, 1)
    assert.ok(out.file && out.dispose, 'protected LUT returns a staged file and a dispose hook')
    assert.ok(!path.resolve(out.file).startsWith(path.resolve(cacheDir)), 'not in the shared cache')
    assert.ok(path.basename(path.dirname(out.file)).startsWith('mm-lut-'), 'in a per-render staging dir')
    assert.ok(existsSync(out.file), 'staged while the encode runs')
    assert.deepEqual(await readdir(cacheDir), [], 'shared cache untouched')

    await out.dispose!()
    assert.equal(existsSync(out.file), false, 'staged plaintext removed')
    assert.equal(existsSync(path.dirname(out.file)), false, 'staging dir removed')
    assert.deepEqual(await readdir(cacheDir), [], 'shared cache still empty')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
