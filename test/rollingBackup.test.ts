import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, utimesSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

const dir = mkdtempSync(path.join(tmpdir(), 'mm-rolling-'))
process.env.MM_STUB_USERDATA = path.join(dir, 'data')
const { rollingBackupProject, rollingBackupsDir } = await import('../src/main/storage')
const { encryptBuffer } = await import('../src/main/crypto')

const DAY = 24 * 3600 * 1000
const t0 = Date.UTC(2026, 10, 1, 12, 0, 0)
// the production gap/retention logic reads file mtimes, so stamp each backup with the simulated clock
const backup = async (file: string, now: number): Promise<string | null> => {
  const out = await rollingBackupProject(file, now)
  if (out) utimesSync(out, now / 1000, now / 1000)
  return out
}
const names =(): string[] => readdirSync(rollingBackupsDir()).sort()

test('rolling backup copies the project, never names it, and honours the 5-minute gap', async () => {
  const proj = path.join(dir, 'My Secret Holiday.mmproj')
  writeFileSync(proj, '{"version":4,"title":"v1"}')
  const a = await backup(proj, t0)
  assert.ok(a, 'first backup written')
  assert.equal(readFileSync(a!, 'utf8'), '{"version":4,"title":"v1"}')
  assert.ok(!names().join('').toLowerCase().includes('holiday'), 'file name does not leak the project name')
  assert.equal(await backup(proj, t0 + 60_000), null, 'under 5 minutes: skipped')
  writeFileSync(proj, '{"version":4,"title":"v2"}')
  assert.ok(await backup(proj, t0 + 6 * 60_000), 'after the gap: written')
})

test('rolling backup rotates to the policy limit, per project', async () => {
  const proj = path.join(dir, 'rot.mmproj')
  const other = path.join(dir, 'other.mmproj')
  writeFileSync(proj, 'x'.repeat(50))
  writeFileSync(other, 'y'.repeat(50))
  await backup(other, t0)
  for (let i = 0; i < 40; i++) await backup(proj, t0 + i * 10 * 60_000)
  assert.ok(names().length < 30, `pruned, not unbounded (got ${names().length})`)
  const keepOther = await backup(other, t0 + 30 * DAY)
  assert.ok(keepOther, 'other project unaffected by rot.mmproj pruning')
})

test('an already-sealed project file is copied as is: no plaintext appears in the backup set', async () => {
  const proj = path.join(dir, 'sealed.mmproj')
  const secret = 'TOP-SECRET-CLIP-NAME'
  const sealed = encryptBuffer(randomBytes(32), Buffer.from(JSON.stringify({ clip: secret })))
  writeFileSync(proj, sealed)
  const out = await backup(proj, t0)
  assert.ok(out)
  assert.ok(out!.endsWith('.enc'), 'sealed bytes keep the .enc extension')
  assert.deepEqual(readFileSync(out!), sealed)
  for (const n of names()) {
    if (!n.endsWith('.enc')) continue
    assert.ok(!readFileSync(path.join(rollingBackupsDir(), n)).includes(secret), 'no plaintext in sealed backups')
  }
})

test('list and restore-as-copy: newest first, never overwrites, rejects foreign names, sealed stays sealed', async () => {
  const { listRollingBackups, restoreRollingBackupCopy } = await import('../src/main/storage')
  const proj = path.join(dir, 'restore.mmproj')
  writeFileSync(proj, 'one')
  await backup(proj, t0)
  writeFileSync(proj, 'two')
  await backup(proj, t0 + 10 * 60_000)
  const list = await listRollingBackups(proj)
  assert.equal(list.length, 2)
  assert.ok(list[0].time > list[1].time, 'newest first')
  const c1 = await restoreRollingBackupCopy(proj, list[1].name)
  assert.equal(readFileSync(c1, 'utf8'), 'one')
  const c2 = await restoreRollingBackupCopy(proj, list[1].name)
  assert.notEqual(c1, c2, 'second restore makes another copy')
  assert.equal(readFileSync(proj, 'utf8'), 'two', 'original untouched')
  await assert.rejects(restoreRollingBackupCopy(proj, '../evil.json'))
  const other = path.join(dir, 'else.mmproj')
  writeFileSync(other, 'z')
  await assert.rejects(restoreRollingBackupCopy(other, list[0].name), /does not belong/)
  const sealedProj = path.join(dir, 'sealed.mmproj')
  const sl = await listRollingBackups(sealedProj)
  const sc = await restoreRollingBackupCopy(sealedProj, sl[0].name)
  assert.deepEqual(readFileSync(sc), readFileSync(sealedProj))
})

test.after(() => rmSync(dir, { recursive: true, force: true }))
