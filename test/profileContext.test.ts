import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { guardPipeName, lockEnabled, parseRole, registryRoot, sweepDeadProfileWork, userDataFor, workFolderName } from '../src/main/profileContext'

const ID = '0123456789abcdef'
const ID2 = 'fedcba9876543210'

test('role parsing: legacy by default, bad ids ignored', () => {
  assert.deepEqual(parseRole(['app.exe']), { kind: 'legacy' })
  assert.deepEqual(parseRole(['app.exe', 'C:\\p.json']), { kind: 'legacy' })
  assert.deepEqual(parseRole(['app.exe', '--mm-picker']), { kind: 'picker' })
  assert.deepEqual(parseRole(['app.exe', `--mm-profile=${ID}`]), { kind: 'profile', folderId: ID })
  assert.deepEqual(parseRole(['app.exe', '--mm-profile=..\\x']), { kind: 'legacy' })
  assert.deepEqual(parseRole(['app.exe', '--mm-profile=ABCDEF0123456789']), { kind: 'legacy' })
})

test('path table: legacy paths are exactly today\'s', () => {
  const legacy = { kind: 'legacy' } as const
  assert.equal(userDataFor(legacy, 'A', 'Montage Maker Stable'), path.join('A', 'Montage Maker Stable'))
  assert.equal(userDataFor(legacy, 'A', 'Montage Maker Dev'), path.join('A', 'Montage Maker Dev'))
  assert.equal(workFolderName('montage-maker-work-stable', legacy), 'montage-maker-work-stable')
  assert.equal(workFolderName('montage-maker-work-dev', legacy), 'montage-maker-work-dev')
})

test('path table: picker and profile roles', () => {
  const root = registryRoot('A', 'Montage Maker Stable')
  assert.equal(root, path.join('A', 'Montage Maker Stable Profiles'))
  assert.equal(userDataFor({ kind: 'picker' }, 'A', 'Montage Maker Stable'), path.join(root, 'picker-data'))
  assert.equal(userDataFor({ kind: 'profile', folderId: ID }, 'A', 'Montage Maker Stable'), path.join(root, ID))
  assert.equal(workFolderName('w', { kind: 'profile', folderId: ID }), `w-${ID}`)
  assert.equal(workFolderName('w', { kind: 'picker' }), 'w-picker')
  assert.notEqual(guardPipeName({ kind: 'profile', folderId: ID }), guardPipeName({ kind: 'profile', folderId: ID2 }))
})

test('lock enabled outside isolated runs, or when forced', () => {
  assert.equal(lockEnabled({}), true)
  assert.equal(lockEnabled({ MONTAGE_USER_DATA: 'x' }), false)
  assert.equal(lockEnabled({ MONTAGE_USER_DATA: 'x', MM_ENABLE_LOCK: '1' }), true)
})

test('sweep never touches own folder, a live other folder, legacy folder or unrelated names', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'mm-sweep-'))
  const ID3 = '1111222233334444'
  for (const n of ['w', `w-${ID}`, `w-${ID2}`, `w-${ID3}`, 'w-picker', 'w-notanid', 'other']) {
    await mkdir(path.join(tmp, n))
    await writeFile(path.join(tmp, n, 'f.txt'), 'x')
  }
  const removed = await sweepDeadProfileWork(tmp, 'w', ID, async (id) => id === ID2)
  assert.deepEqual(removed, [`w-${ID3}`])
  assert.deepEqual((await readdir(tmp)).sort(), ['other', 'w', `w-${ID}`, `w-${ID2}`, 'w-notanid', 'w-picker'].sort())
})
