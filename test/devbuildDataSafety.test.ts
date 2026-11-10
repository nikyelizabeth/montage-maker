/**
 * Owner requirement A — data across channels (without changing storage formats).
 * Asserts existing migration `newer` read-only path + isolated-profile policy helpers.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { DATA_VERSION, readDataVersion, runDataMigrations, VERSION_FILE } from '../src/main/dataMigration'
import { resolveIsolatedDevProfile } from '../src/shared/updates'

const tmp = (): string => mkdtempSync(path.join(os.tmpdir(), 'mm-devbuild-ds-'))

test('stable build opening newer data-version leaves files untouched (read-only message)', async () => {
  const dir = tmp()
  try {
    writeFileSync(path.join(dir, 'settings.json'), '{"ok":1}')
    writeFileSync(path.join(dir, VERSION_FILE), JSON.stringify({ version: DATA_VERSION + 5 }))
    const before = readFileSync(path.join(dir, 'settings.json'), 'utf8')
    const r = await runDataMigrations({ dir, current: DATA_VERSION })
    assert.equal(r.status, 'newer')
    if (r.status === 'newer') {
      assert.match(r.message, /newer version/i)
      assert.ok(!/discard|delet|rewrit/i.test(r.message))
    }
    assert.equal(readFileSync(path.join(dir, 'settings.json'), 'utf8'), before)
    assert.equal(await readDataVersion(dir), DATA_VERSION + 5)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('compatible current data is not rewritten by a no-op migration pass', async () => {
  const dir = tmp()
  try {
    writeFileSync(path.join(dir, 'settings.json'), '{"ok":1}')
    const r = await runDataMigrations({ dir })
    assert.equal(r.status, 'current')
    assert.equal(await readDataVersion(dir), DATA_VERSION)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Schema-risk forces isolated development profile; optional otherwise', () => {
  assert.deepEqual(resolveIsolatedDevProfile({ schemaRisk: true, preference: false }).enabled, true)
  assert.equal(resolveIsolatedDevProfile({ schemaRisk: false, preference: false }).enabled, false)
  assert.equal(resolveIsolatedDevProfile({ schemaRisk: false, preference: true }).enabled, true)
})

test('synthetic profile folder can hold encrypted-looking project + recovery stub without migration touching keys', async () => {
  const dir = tmp()
  try {
    mkdirSync(path.join(dir, 'profiles', 'p1'), { recursive: true })
    writeFileSync(path.join(dir, 'profiles', 'p1', 'settings.json'), '{"theme":"mirage"}')
    writeFileSync(path.join(dir, 'project.montage.json'), '{"format":4,"protected":true,"cipher":"MMENC2-stub"}')
    writeFileSync(path.join(dir, 'recovery-snapshot.json'), '{"v":1,"note":"stub"}')
    writeFileSync(path.join(dir, VERSION_FILE), JSON.stringify({ version: DATA_VERSION }))
    const r = await runDataMigrations({ dir })
    assert.equal(r.status, 'current')
    assert.match(readFileSync(path.join(dir, 'project.montage.json'), 'utf8'), /MMENC2-stub/)
    assert.match(readFileSync(path.join(dir, 'recovery-snapshot.json'), 'utf8'), /stub/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
