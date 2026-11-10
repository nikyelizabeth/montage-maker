import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createSnapshot, listSnapshots, pruneSnapshots, restoreSnapshot, hourlyDue } from '../src/main/snapshots'
import { writeAtomic } from '../src/main/atomic'

const setup = (): { file: string; dir: string } => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-snap-'))
  const file = path.join(root, 'a.montage.json')
  writeFileSync(file, '{"v":1}')
  return { file, dir: path.join(root, 'snaps') }
}

test('manual snapshot keeps label, bytes verbatim, name has no project text', async () => {
  const { file, dir } = setup()
  const s = await createSnapshot(file, dir, 'manual', { label: ' Before colour pass ', now: 1_000 })
  assert.ok(s)
  assert.equal(s.label, 'Before colour pass')
  assert.equal(readFileSync(path.join(dir, s.id), 'utf8'), '{"v":1}')
  assert.ok(!s.id.includes('montage'))
  const list = await listSnapshots(dir)
  assert.equal(list.length, 1)
  assert.equal(list[0].label, 'Before colour pass')
})

test('same-millisecond snapshots never overwrite each other', async () => {
  const { file, dir } = setup()
  await createSnapshot(file, dir, 'save', { now: 5 })
  writeFileSync(file, '{"v":2}')
  await createSnapshot(file, dir, 'save', { now: 5 })
  assert.equal((await listSnapshots(dir)).length, 2)
})

test('sealed bytes stay sealed; plain bytes are wrapped by seal()', async () => {
  const { file, dir } = setup()
  const a = await createSnapshot(file, dir, 'save', { isSealed: () => true })
  assert.equal(a?.sealed, true)
  const b = await createSnapshot(file, dir, 'save', { seal: () => Buffer.from('SEALED') })
  assert.equal(b?.sealed, true)
  assert.equal(readFileSync(path.join(dir, b!.id), 'utf8'), 'SEALED')
})

test('restore is copy-forward: current file is snapshotted first, snapshots kept', async () => {
  const { file, dir } = setup()
  const old = await createSnapshot(file, dir, 'manual', { now: 10 })
  writeFileSync(file, '{"v":2}')
  const r = await restoreSnapshot(file, dir, old!.id, { now: 20 })
  assert.equal(readFileSync(file, 'utf8'), '{"v":1}')
  assert.equal(r.undo?.kind, 'before-restore')
  assert.equal(readFileSync(path.join(dir, r.undo!.id), 'utf8'), '{"v":2}')
  assert.ok(existsSync(path.join(dir, old!.id)))
  // the restore can itself be undone
  await restoreSnapshot(file, dir, r.undo!.id, { now: 30 })
  assert.equal(readFileSync(file, 'utf8'), '{"v":2}')
})

test('restoring a plain snapshot while encryption is on writes sealed bytes, never plaintext', async () => {
  const { file, dir } = setup()
  const old = await createSnapshot(file, dir, 'manual', { now: 10 }) // taken before encryption: plain
  assert.equal(old?.sealed, false)
  const seal = (b: Buffer): Buffer => Buffer.concat([Buffer.from('SEALED:'), b])
  await restoreSnapshot(file, dir, old!.id, { now: 20, seal, isSealed: (b) => b.subarray(0, 7).toString() === 'SEALED:' })
  assert.equal(readFileSync(file, 'utf8'), 'SEALED:{"v":1}')
  // an already sealed snapshot is restored as is (not double-sealed)
  const again = await createSnapshot(file, dir, 'manual', { now: 30, seal, isSealed: (b) => b.subarray(0, 7).toString() === 'SEALED:' })
  await restoreSnapshot(file, dir, again!.id, { now: 40, seal, isSealed: (b) => b.subarray(0, 7).toString() === 'SEALED:' })
  assert.equal(readFileSync(file, 'utf8'), 'SEALED:{"v":1}')
})

test('restore refuses foreign / traversal ids and changes nothing', async () => {
  const { file, dir } = setup()
  await createSnapshot(file, dir, 'manual')
  await assert.rejects(restoreSnapshot(file, dir, '../a.montage.json'), /does not belong/)
  await assert.rejects(restoreSnapshot(file, dir, '2000-01-01T00-00-00-000Z_manual_1.json'), /does not belong/)
  assert.equal(readFileSync(file, 'utf8'), '{"v":1}')
})

test('prune trims automatic snapshots only; manual and before-restore stay', async () => {
  const { file, dir } = setup()
  for (let i = 0; i < 5; i++) await createSnapshot(file, dir, 'save', { now: 100 + i })
  await createSnapshot(file, dir, 'manual', { now: 1 })
  await createSnapshot(file, dir, 'before-restore', { now: 2 })
  assert.equal(await pruneSnapshots(dir, 2), 3)
  const kinds = (await listSnapshots(dir)).map((s) => s.kind).sort()
  assert.deepEqual(kinds, ['before-restore', 'manual', 'save', 'save'])
})

test('hourlyDue follows the last hourly snapshot', async () => {
  const { file, dir } = setup()
  assert.equal(await hourlyDue(dir, 10_000_000), true)
  await createSnapshot(file, dir, 'hourly', { now: 10_000_000 })
  assert.equal(await hourlyDue(dir, 10_000_000 + 60_000), false)
  assert.equal(await hourlyDue(dir, 10_000_000 + 3_600_000), true)
})

test('killed during save: leftover temp file never replaces the last committed file', async () => {
  const { file } = setup()
  writeFileSync(`${file}.999.tmp`, '{"v":') // a process killed after writing half the temp file
  assert.equal(readFileSync(file, 'utf8'), '{"v":1}')
  await writeAtomic(file, '{"v":3}')
  assert.equal(readFileSync(file, 'utf8'), '{"v":3}')
})

test('failed save (target is a folder / disk write error) leaves the last committed file and cleans the temp', async () => {
  const { file } = setup()
  const blocked = path.join(path.dirname(file), 'blocked.montage.json')
  mkdirSync(blocked)
  await assert.rejects(writeAtomic(blocked, '{"v":9}'))
  assert.ok(!readdirSync(path.dirname(file)).some((n) => n.startsWith('blocked.montage.json.') && n.endsWith('.tmp')))
  // missing folder (volume gone / read-only parent): the write rejects, the original is untouched
  await assert.rejects(writeAtomic(path.join(path.dirname(file), 'nope', 'x.json'), 'x'))
  assert.equal(readFileSync(file, 'utf8'), '{"v":1}')
})

test('truncated current file (power loss): the pre-save snapshot still restores the last good state', async () => {
  const { file, dir } = setup()
  await createSnapshot(file, dir, 'save', { now: 50 })
  writeFileSync(file, '{"v":') // truncated
  assert.throws(() => JSON.parse(readFileSync(file, 'utf8')))
  const newest = (await listSnapshots(dir))[0]
  await restoreSnapshot(file, dir, newest.id, { now: 60 })
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { v: 1 })
  // the truncated bytes are kept in a before-restore snapshot, not lost
  const undo = (await listSnapshots(dir)).find((s) => s.kind === 'before-restore')
  assert.equal(readFileSync(path.join(dir, undo!.id), 'utf8'), '{"v":')
})
