import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { removeVerifiedOriginal } from '../src/main/library/copy'

const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

async function fixture(): Promise<{ dir: string; file: string; data: Buffer }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-rmorig-'))
  const file = path.join(dir, 'a.bin')
  const data = Buffer.from('original bytes 1234567890')
  await writeFile(file, data)
  return { dir, file, data }
}

test('verified original is deleted (delete mode)', async () => {
  const { dir, file, data } = await fixture()
  try {
    assert.equal(await removeVerifiedOriginal(file, { sha256: sha(data), size: data.length }, 'delete', async () => assert.fail('no trash')), true)
    assert.equal(existsSync(file), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('trash mode uses the trash function', async () => {
  const { dir, file, data } = await fixture()
  const trashed: string[] = []
  try {
    assert.equal(await removeVerifiedOriginal(file, { sha256: sha(data), size: data.length }, 'trash', async (f) => void trashed.push(f)), true)
    assert.deepEqual(trashed, [file])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('failed verify (content differs) keeps the original', async () => {
  const { dir, file, data } = await fixture()
  try {
    assert.equal(await removeVerifiedOriginal(file, { sha256: sha(Buffer.from('other')), size: data.length }, 'delete', async () => {}), false)
    assert.equal(existsSync(file), true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('size mismatch and missing file keep / do not throw', async () => {
  const { dir, file, data } = await fixture()
  try {
    assert.equal(await removeVerifiedOriginal(file, { sha256: sha(data), size: data.length + 1 }, 'delete', async () => {}), false)
    assert.equal(existsSync(file), true)
    assert.equal(await removeVerifiedOriginal(path.join(dir, 'missing'), { sha256: sha(data), size: data.length }, 'delete', async () => {}), false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a refused trash keeps the original', async () => {
  const { dir, file, data } = await fixture()
  try {
    assert.equal(await removeVerifiedOriginal(file, { sha256: sha(data), size: data.length }, 'trash', async () => { throw new Error('no') }), false)
    assert.equal(existsSync(file), true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
