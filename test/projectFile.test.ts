import { test } from 'node:test'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import { APP_DOMAIN, Keyring, wrapDomainKey } from '../src/main/keyring'
import { isProtectedEnvelope, openEnvelope, rewrapEnvelope, sealProject } from '../src/main/projectFile'
import { pointAtCollected, protectedDisplayName } from '../src/shared/library'

const FAST = { N: 1024, r: 8, p: 1 }
const ring = (): Keyring => {
  const k = new Keyring()
  k.setKdf(FAST)
  return k
}
const PRIVATE = 'Zebra private caption 7731'
const project = { version: 4, media: [{ id: 'm1', path: 'C:/disposable/zebra-trip.jpg', name: 'zebra-trip.jpg' }], arrangement: { texts: [PRIVATE] } }

test('a protected project file holds no readable project text, and opens only with its key', async () => {
  const k = ring()
  const { record } = await k.create('project', 'project pass 01', { recovery: true })
  const env = sealProject(k.keyFor(record.id)!, record, project)
  const text = JSON.stringify(env)
  assert.ok(isProtectedEnvelope(JSON.parse(text)))
  for (const secret of [PRIVATE, 'zebra-trip', 'disposable', 'arrangement']) assert.ok(!text.includes(secret), secret)
  assert.deepEqual(openEnvelope(k.keyFor(record.id)!, env), project)

  const other = await k.create('project', 'another pass 02')
  assert.throws(() => openEnvelope(k.keyFor(other.record.id)!, env))
  // Someone else's wrap in the header doesn't open the data either.
  assert.throws(() => openEnvelope(k.keyFor(other.record.id)!, { ...env, record: other.record }))
})

test('a changed byte in a protected project is refused', async () => {
  const k = ring()
  const { record } = await k.create('project', 'project pass 01')
  const env = sealProject(k.keyFor(record.id)!, record, project)
  const buf = Buffer.from(env.data, 'base64')
  buf[buf.length - 20] ^= 1
  assert.throws(() => openEnvelope(k.keyFor(record.id)!, { ...env, data: buf.toString('base64') }))
})

test('password change and recovery rewrap the header; the data and the old password', async () => {
  const k = ring()
  const { record, recoveryKey } = await k.create('project', 'old pass 0001', { recovery: true })
  const env = sealProject(k.keyFor(record.id)!, record, project)
  const changed = (await k.changePassword(record, 'old pass 0001', 'new pass 0002'))!
  const next = rewrapEnvelope(env, changed)
  assert.equal(next.data, env.data)
  k.lock([record.id])
  assert.equal(await k.unlock(next.record, 'old pass 0001'), false)
  assert.equal(await k.unlock(next.record, 'new pass 0002'), true)
  assert.deepEqual(openEnvelope(k.keyFor(record.id)!, next), project)

  k.lock([record.id])
  const recovered = (await k.recover(next.record, recoveryKey!, 'third pass 0003'))!
  assert.ok(recovered)
  assert.deepEqual(openEnvelope(k.keyFor(record.id)!, rewrapEnvelope(next, recovered)), project)

  const stranger = await k.create('project', 'stranger pass 04')
  assert.throws(() => rewrapEnvelope(env, stranger.record))
})

test('ordinary project files and other records are not taken for protected ones', async () => {
  assert.equal(isProtectedEnvelope(project), false)
  assert.equal(isProtectedEnvelope(null), false)
  const k = ring()
  const { record } = await k.create('folder', 'folder pass 01')
  const env = sealProject(k.keyFor(record.id)!, record, project)
  assert.equal(isProtectedEnvelope(env), false)
})

test('collected items point at their protected copies with neutral names; others stay', () => {
  const ref = 'mmlib:0f8fad5b-d9cb-469f-a165-70867728950e.jpg'
  const items = [
    { id: 'a', path: 'C:/x/a.jpg', name: 'a.jpg', title: 'Kept title' },
    { id: 'b', path: 'C:/x/b.jpg', name: 'b.jpg' }
  ]
  const out = pointAtCollected(items, { 'C:/x/a.jpg': ref })
  assert.deepEqual(out[0], { id: 'a', path: ref, name: protectedDisplayName(ref), title: 'Kept title', assetId: '0f8fad5b-d9cb-469f-a165-70867728950e' })
  assert.equal(out[1], items[1])
})

test("a project file naming an open Library area's id gets neither that key nor a free unlock", async () => {
  const k = ring()
  const area = (await k.create('library', 'library pass 01')).record
  const areaKey = Buffer.from(k.keyFor(area.id)!)
  // The attacker seals something under a key of their own and labels it with the area's id.
  const own = randomBytes(32)
  const record = { ...area, kind: 'project' as const, wrap: await wrapDomainKey('anything', own, area.id, FAST) }
  const env = sealProject(own, record, project)
  assert.ok(isProtectedEnvelope(env))
  // What readProject does: only a project key may open a project file.
  assert.equal(k.keyFor(env.record.id, 'project'), null)
  assert.equal(await k.unlock(env.record, 'wrong'), false, 'a wrong password never passes')
  assert.equal(await k.unlock(env.record, 'anything'), false, 'its own wrap does not take over the open area')
  assert.equal(await k.unlock(env.record, 'library pass 01'), false)
  await assert.rejects(k.setRecovery(env.record), /Unlock/)
  assert.ok(k.keyFor(area.id, 'area')!.equals(areaKey), 'the area keeps its key')
  assert.equal(k.isUnlocked(area.id, 'project'), false)
})

test('a project file naming the app domain is not a project', async () => {
  const k = ring()
  k.setAppKeySource(() => randomBytes(32))
  const { record } = await k.create('project', 'project pass 01')
  const env = sealProject(k.keyFor(record.id)!, record, project)
  assert.equal(isProtectedEnvelope({ ...env, record: { ...record, id: APP_DOMAIN } }), false)
  assert.equal(k.keyFor(APP_DOMAIN, 'project'), null)
})
