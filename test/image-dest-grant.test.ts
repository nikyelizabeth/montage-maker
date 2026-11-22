/** REVIEW-1.7.3 fix: Image Studio dests are bound to a main-side save dialog and refuse app-data folders. */
import assert from 'node:assert/strict'
import { test, beforeEach } from 'node:test'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { claimImageDest, grantImageDest, resetImageDestGrantsForTests, withImageDest } from '../src/main/imageDestGrant'

const root = path.join(tmpdir(), 'mm-dest-grant')
const userData = path.join(root, 'userData')
const blocked = [userData]
const good = path.join(root, 'Pictures', 'out.png')

beforeEach(() => resetImageDestGrantsForTests())

test('a dest that did not come from a save dialog is refused', async () => {
  assert.equal(claimImageDest(good, blocked).ok, false)
  let wrote = false
  const r = await withImageDest(good, blocked, () => ((wrote = true), { ok: true as const }))
  assert.equal(r.ok, false)
  assert.equal(wrote, false)
  assert.equal(claimImageDest(undefined, blocked).ok, false)
  assert.equal(claimImageDest('relative.png', blocked).ok, false)
})

test('a granted dest is accepted once, consumed after a successful write', async () => {
  grantImageDest(good)
  assert.equal((await withImageDest(good, blocked, () => ({ ok: true as const }))).ok, true)
  assert.equal(claimImageDest(good, blocked).ok, false)
})

test('a failed write keeps the grant so the person can retry', async () => {
  grantImageDest(good)
  assert.equal((await withImageDest(good, blocked, () => ({ ok: false as const }))).ok, false)
  assert.equal(claimImageDest(good, blocked).ok, true)
})

test('a granted dest inside app data is still refused', () => {
  const inside = path.join(userData, 'keys', 'x.png')
  grantImageDest(inside)
  grantImageDest(userData)
  assert.equal(claimImageDest(inside, blocked).ok, false)
  assert.equal(claimImageDest(userData, blocked).ok, false)
  grantImageDest(path.join(root, 'userData-other', 'a.png'))
  assert.equal(claimImageDest(path.join(root, 'userData-other', 'a.png'), blocked).ok, true)
})
