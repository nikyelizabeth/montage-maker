import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { backupPath, chooseVault, loadVault, saveVault } from '../src/main/vaultFile'

const dir = (): string => mkdtempSync(path.join(os.tmpdir(), 'mm-vault-'))

test('a damaged vault falls back to its backup and never counts as no lock', () => {
  const good = JSON.stringify({ version: 2, mode: 'pin' })
  assert.deepEqual(chooseVault(good, null), { kind: 'ok', value: { version: 2, mode: 'pin' }, fromBackup: false })
  assert.deepEqual(chooseVault('{"version": 2, "mo', good), { kind: 'ok', value: { version: 2, mode: 'pin' }, fromBackup: true })
  assert.deepEqual(chooseVault('', good), { kind: 'ok', value: { version: 2, mode: 'pin' }, fromBackup: true })
  assert.deepEqual(chooseVault(null, good), { kind: 'ok', value: { version: 2, mode: 'pin' }, fromBackup: true })
  assert.deepEqual(chooseVault(null, null), { kind: 'missing' })
  assert.deepEqual(chooseVault('{"trunc', null), { kind: 'damaged' })
  assert.deepEqual(chooseVault('', '[]'), { kind: 'damaged' })
  assert.deepEqual(chooseVault(null, 'null'), { kind: 'damaged' })
  assert.deepEqual(chooseVault(undefined, null), { kind: 'damaged' }, 'an unreadable file is not a missing one')
})

test('saving keeps the previous good copy as the backup', async () => {
  const d = dir()
  try {
    const file = path.join(d, 'vault.json')
    assert.deepEqual(loadVault(file), { kind: 'missing' })
    await saveVault(file, JSON.stringify({ n: 1 }))
    assert.equal(existsSync(backupPath(file)), false)
    await saveVault(file, JSON.stringify({ n: 2 }))
    assert.deepEqual(JSON.parse(readFileSync(backupPath(file), 'utf8')), { n: 1 })
    writeFileSync(file, '{"n": 3, "trunc')
    assert.deepEqual(loadVault(file), { kind: 'ok', value: { n: 1 }, fromBackup: true })
    // A damaged main file is not rotated over the good backup.
    await saveVault(file, JSON.stringify({ n: 4 }))
    assert.deepEqual(JSON.parse(readFileSync(backupPath(file), 'utf8')), { n: 1 })
    assert.deepEqual(loadVault(file), { kind: 'ok', value: { n: 4 }, fromBackup: false })
    writeFileSync(file, '')
    writeFileSync(backupPath(file), '{')
    assert.deepEqual(loadVault(file), { kind: 'damaged' })
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})
