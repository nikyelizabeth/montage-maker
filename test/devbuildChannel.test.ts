import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  belongsTo,
  compareVersions,
  cleanPrefs,
  defaultSettings,
  listPreviousBuilds,
  prerelease,
  prereleaseTag,
  resolveIsolatedDevProfile,
  resolveSettings,
  rollbackAllowed,
  statusFromResult,
  updateChannel
} from '../src/shared/updates'
import { isPrivateDevVersion, labsVisible, LABS_FLAGS } from '../src/shared/flags'

test('updateChannel: stable + feed preference; separate Dev identity stays preview', () => {
  assert.equal(updateChannel('stable'), 'latest')
  assert.equal(updateChannel('stable', 'stablePrivate'), 'latest')
  assert.equal(updateChannel('stable', 'development'), 'development')
  assert.equal(updateChannel('dev'), 'preview')
  assert.equal(updateChannel('dev', 'development'), 'preview')
})

test('belongsTo: development feed accepts milestones and -dev.N only', () => {
  assert.equal(belongsTo('development', '1.6.9'), true)
  assert.equal(belongsTo('development', '1.6.9-dev.3'), true)
  assert.equal(belongsTo('development', '1.6.9-dev.3+abc1234'), true)
  assert.equal(belongsTo('development', '1.6.9-preview.1'), false)
  assert.equal(belongsTo('latest', '1.6.9-dev.1'), false)
  assert.equal(belongsTo('latest', '1.6.9'), true)
  assert.equal(prereleaseTag('1.6.9-dev.2'), 'dev')
  assert.equal(prerelease('1.6.9-dev.2'), 'dev.2')
})

test('compareVersions orders private-dev builds by N', () => {
  assert.ok(compareVersions('1.6.9-dev.2', '1.6.9-dev.1') > 0)
  assert.ok(compareVersions('1.6.9', '1.6.9-dev.99') > 0)
  assert.ok(compareVersions('1.2.0', '1.2.0-rc.1') > 0)
})

test('statusFromResult on development offers newer -dev and ignores older', () => {
  const newer = statusFromResult(
    'development',
    { isUpdateAvailable: true, updateInfo: { version: '1.6.9-dev.4', prerelease: true } },
    '1.6.9-dev.3'
  )
  assert.equal(newer.state, 'available')
  if (newer.state === 'available') assert.equal(newer.version, '1.6.9-dev.4')

  const older = statusFromResult(
    'development',
    { isUpdateAvailable: true, updateInfo: { version: '1.6.9-dev.2', prerelease: true } },
    '1.6.9-dev.3'
  )
  assert.equal(older.state, 'upToDate')

  const preview = statusFromResult('development', { isUpdateAvailable: true, updateInfo: { version: '1.6.9-preview.1' } }, '1.6.8')
  assert.equal(preview.state, 'upToDate')
})

test('rollback list keeps last 10 development builds newest first', () => {
  const list = listPreviousBuilds(
    [
      { version: '1.6.9-dev.1' },
      { version: '1.6.9-preview.1' },
      { version: '1.6.9' },
      { version: '1.6.9-dev.11' },
      { version: '1.6.9-dev.10' },
      { version: '1.6.8' }
    ],
    3
  )
  // Semver: milestone 1.6.9 > 1.6.9-dev.*; newest-first among the rest.
  assert.deepEqual(
    list.map((b) => b.version),
    ['1.6.9', '1.6.9-dev.11', '1.6.9-dev.10']
  )
  assert.equal(rollbackAllowed('development'), true)
  assert.equal(rollbackAllowed('latest'), false)
})

test('prefs: feed + isolatedDevProfile clean and resolve; defaults stay Stable private', () => {
  const d = defaultSettings('stable')
  assert.equal(d.feed, 'stablePrivate')
  assert.equal(d.isolatedDevProfile, false)
  assert.deepEqual(cleanPrefs({ feed: 'development', isolatedDevProfile: true, auto: false }), {
    feed: 'development',
    isolatedDevProfile: true,
    auto: false
  })
  assert.equal(cleanPrefs({ feed: 'nope' }).feed, undefined)
  const r = resolveSettings('stable', cleanPrefs({ feed: 'development' }))
  assert.equal(r.feed, 'development')
  assert.equal(r.auto, true)
})

test('isolated profile forced on Schema-risk', () => {
  const forced = resolveIsolatedDevProfile({ schemaRisk: true, preference: false })
  assert.equal(forced.enabled, true)
  assert.equal(forced.forced, true)
  const opt = resolveIsolatedDevProfile({ schemaRisk: false, preference: true })
  assert.equal(opt.enabled, true)
  assert.equal(opt.forced, false)
})

test('Labs visibility and catalog', () => {
  assert.equal(isPrivateDevVersion('1.6.9-dev.1+abc'), true)
  assert.equal(isPrivateDevVersion('1.6.9'), false)
  assert.equal(labsVisible('1.6.9-dev.1', true), true)
  assert.equal(labsVisible('1.6.9', true), false)
  assert.equal(labsVisible('1.6.9', false), true)
  assert.ok(LABS_FLAGS.length >= 1)
  assert.ok(LABS_FLAGS.every((f) => f.defaultEnabled === false))
})
