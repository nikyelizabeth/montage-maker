import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

const dir = mkdtempSync(path.join(tmpdir(), 'mm-snapwire-'))
process.env.MM_STUB_USERDATA = path.join(dir, 'data')
const { snapshotOnSave, snapshotDirFor } = await import('../src/main/storage')
const { listSnapshots } = await import('../src/main/snapshots')
const { encryptBuffer } = await import('../src/main/crypto')

test('two saves list two "save" snapshots (plus one hourly), in the backups folder, without the project name', async () => {
  const proj = path.join(dir, 'Private Holiday.mmproj')
  writeFileSync(proj, '{"version":4,"title":"v1"}')
  await snapshotOnSave(proj, 20)
  writeFileSync(proj, '{"version":4,"title":"v2"}')
  await snapshotOnSave(proj, 20)
  const list = await listSnapshots(snapshotDirFor(proj))
  assert.equal(list.filter((s) => s.kind === 'save').length, 2)
  assert.equal(list.filter((s) => s.kind === 'hourly').length, 1, 'hourly only once inside the hour')
  assert.ok(!snapshotDirFor(proj).toLowerCase().includes('holiday'))
  assert.ok(list.every((s) => !s.id.toLowerCase().includes('holiday')))
})

test('a sealed project file stays sealed in its snapshot: no plaintext on disk', async () => {
  const proj = path.join(dir, 'sealed.mmproj')
  const sealed = encryptBuffer(randomBytes(32), Buffer.from('{"title":"TOPSECRETTITLE"}'))
  writeFileSync(proj, sealed)
  await snapshotOnSave(proj, 20)
  const list = await listSnapshots(snapshotDirFor(proj))
  assert.ok(list.length > 0 && list.every((s) => s.sealed))
  for (const s of list) {
    const bytes = readFileSync(path.join(snapshotDirFor(proj), s.id))
    assert.ok(bytes.equals(sealed))
    assert.ok(!bytes.toString('latin1').includes('TOPSECRETTITLE'))
  }
})

test('a missing file makes no snapshot and never throws', async () => {
  await snapshotOnSave(path.join(dir, 'nope.mmproj'), 20)
  assert.equal((await listSnapshots(snapshotDirFor(path.join(dir, 'nope.mmproj')))).length, 0)
})
