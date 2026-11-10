import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
// @ts-expect-error plain .mjs script
import { checkContentManifest, loadAllowlist } from '../scripts/content/manifest-check.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const fixtures = join(root, 'test/fixtures/content-manifest')
const allowlist = join(root, 'docs/content/licence-allowlist.json')

test('content allowlist includes OWN, CC0, PD, CC-BY', () => {
  const { ids } = loadAllowlist(allowlist)
  for (const id of ['OWN', 'CC0-1.0', 'PD', 'CC-BY-4.0', 'CC-BY-3.0']) assert.equal(ids.has(id), true)
  assert.equal(ids.has('ROYALTY-FREE-PERSONAL'), false)
  assert.equal(ids.has('CC-BY-NC-4.0'), false)
})

test('content:manifest-check passes on allowlisted OWN fixture', () => {
  const r = checkContentManifest({
    root: join(fixtures, 'ok'),
    allowlistPath: allowlist,
    requireApproved: true
  })
  assert.equal(r.ok, true, JSON.stringify(r.problems))
  assert.equal(r.mediaCount, 1)
})

test('content:manifest-check fails on unknown licence', () => {
  const r = checkContentManifest({
    root: join(fixtures, 'bad-licence'),
    allowlistPath: allowlist,
    requireApproved: true
  })
  assert.equal(r.ok, false)
  assert.equal(r.problems.some((p: { code: string }) => p.code === 'unknown-licence'), true)
})

test('content:manifest-check fails on orphan file', () => {
  const r = checkContentManifest({
    root: join(fixtures, 'orphan'),
    allowlistPath: allowlist
  })
  assert.equal(r.ok, false)
  assert.equal(r.problems.some((p: { code: string; message: string }) => p.code === 'orphan' && p.message.includes('extra.wav')), true)
})

test('npm run content:manifest-check quotes pass and fail', () => {
  const run = (dir: string) =>
    spawnSync('npm', ['run', 'content:manifest-check', '--', '--root', join(fixtures, dir), '--require-approved'], {
      cwd: root,
      encoding: 'utf8',
      shell: true
    })
  const pass = run('ok')
  assert.equal(pass.status, 0, pass.stdout + pass.stderr)
  assert.match(pass.stdout, /OK: content licence manifest/)

  const fail = run('bad-licence')
  assert.equal(fail.status, 1, fail.stdout + fail.stderr)
  assert.match(fail.stdout, /FAIL: content licence manifest/)
  assert.match(fail.stdout, /unknown-licence/)
  assert.match(fail.stdout, /ROYALTY-FREE-PERSONAL/)
})
