import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { DATA_MIGRATIONS, DATA_VERSION, readDataVersion, runDataMigrations, VERSION_FILE, type DataMigration } from '../src/main/dataMigration'
import { createUpdateChecker } from '../src/main/updateCheck'
import { cleanPrefs, isLocalTestFeed, RELEASE_SOURCE, testSaveAsPath, whatsNewPlan, type UpdatePrefs } from '../src/shared/updates'
// @ts-expect-error plain .mjs build script
import { findTokens, scanPaths } from '../scripts/check-no-tokens.mjs'

// Requirements 2026-11-03 §7 (data migration hook), §8 (token check, HTTPS only), §10 (What's New once per version).

const tmp = (): string => mkdtempSync(path.join(os.tmpdir(), 'mm-dm-'))

function fixture(): string {
  const dir = tmp()
  writeFileSync(path.join(dir, 'settings.json'), '{"a":1}')
  writeFileSync(path.join(dir, 'library.json'), '{"items":[1,2,3]}')
  return dir
}

const migrate1to2 = (over: Partial<DataMigration> = {}): DataMigration => ({
  id: 'test-1-2',
  from: 1,
  incompatible: true,
  files: ['settings.json', 'library.json', 'new-file.json'],
  run: async (dir) => {
    writeFileSync(path.join(dir, 'settings.json'), '{"a":2,"migrated":true}')
    writeFileSync(path.join(dir, 'new-file.json'), '{}')
  },
  verify: async (dir) => (JSON.parse(readFileSync(path.join(dir, 'settings.json'), 'utf8')).migrated ? null : 'settings not migrated'),
  ...over
})

test('data version: baseline now, no migrations registered, a folder without the file is version 1', async () => {
  assert.equal(DATA_VERSION, 1)
  assert.deepEqual(DATA_MIGRATIONS, [])
  const dir = fixture()
  assert.equal(await readDataVersion(dir), 1)
  const r = await runDataMigrations({ dir })
  assert.equal(r.status, 'current')
  assert.equal(await readDataVersion(dir), 1)
  assert.ok(existsSync(path.join(dir, VERSION_FILE)), 'the version is stamped')
  assert.equal(readdirSync(dir).filter((n) => n.startsWith('update-backup-')).length, 0, 'no backup when nothing migrates')
})

test('incompatible migration: backs up first, migrates, verifies, stamps the new version', async () => {
  const dir = fixture()
  const r = await runDataMigrations({ dir, current: 2, migrations: [migrate1to2()], now: () => Date.UTC(2026, 10, 3, 12) })
  assert.equal(r.status, 'migrated')
  assert.equal(await readDataVersion(dir), 2)
  assert.ok(r.status === 'migrated' && r.backupDir)
  if (r.status === 'migrated' && r.backupDir) {
    assert.match(path.basename(r.backupDir), /^update-backup-v1-to-v2-2026-11-03T12/)
    assert.equal(readFileSync(path.join(r.backupDir, 'settings.json'), 'utf8'), '{"a":1}', 'the backup holds the original')
  }
  assert.equal(JSON.parse(readFileSync(path.join(dir, 'settings.json'), 'utf8')).migrated, true)
})

test('failed migration (run throws): files restored exactly, created file removed, version unchanged, message names the backup', async () => {
  const dir = fixture()
  const bad = migrate1to2({
    run: async (d) => {
      writeFileSync(path.join(d, 'settings.json'), 'HALF WRITTEN')
      writeFileSync(path.join(d, 'new-file.json'), 'x')
      throw new Error('disk exploded')
    }
  })
  const r = await runDataMigrations({ dir, current: 2, migrations: [bad] })
  assert.equal(r.status, 'failed')
  if (r.status !== 'failed') return
  assert.equal(r.restored, true)
  assert.ok(r.backupDir && r.message.includes(r.backupDir), 'recovery message shows the backup location')
  assert.match(r.message, /disk exploded/)
  assert.equal(readFileSync(path.join(dir, 'settings.json'), 'utf8'), '{"a":1}')
  assert.equal(readFileSync(path.join(dir, 'library.json'), 'utf8'), '{"items":[1,2,3]}')
  assert.equal(existsSync(path.join(dir, 'new-file.json')), false)
  assert.equal(await readDataVersion(dir), 1, 'not stamped, so it is tried again next start')
  assert.ok(existsSync(r.backupDir!), 'the backup is kept')
})

test('failed verification restores too', async () => {
  const dir = fixture()
  const r = await runDataMigrations({ dir, current: 2, migrations: [migrate1to2({ verify: async () => 'counts do not match' })] })
  assert.equal(r.status, 'failed')
  assert.equal(readFileSync(path.join(dir, 'settings.json'), 'utf8'), '{"a":1}')
  assert.equal(await readDataVersion(dir), 1)
})

test('a damaged backup is reported, not trusted: restored=false and the message says to restore by hand', async () => {
  const dir = fixture()
  const bad = migrate1to2({
    run: async () => {
      throw new Error('boom')
    }
  })
  const r = await runDataMigrations({
    dir,
    current: 2,
    migrations: [bad],
    fault: (p) => {
      if (p === 'before-run') {
        const b = readdirSync(dir).find((n) => n.startsWith('update-backup-'))!
        writeFileSync(path.join(dir, b, 'settings.json'), 'tampered')
      }
    }
  })
  assert.equal(r.status, 'failed')
  if (r.status === 'failed') {
    assert.equal(r.restored, false)
    assert.match(r.message, /by hand/)
  }
})

test('data from a newer build is left untouched', async () => {
  const dir = fixture()
  writeFileSync(path.join(dir, VERSION_FILE), JSON.stringify({ version: 5 }))
  const r = await runDataMigrations({ dir, current: 2, migrations: [migrate1to2()] })
  assert.equal(r.status, 'newer')
  assert.equal(readFileSync(path.join(dir, 'settings.json'), 'utf8'), '{"a":1}')
  assert.equal(await readDataVersion(dir), 5)
})

test('migration file names cannot leave the data folder', async () => {
  const dir = fixture()
  const r = await runDataMigrations({ dir, current: 2, migrations: [migrate1to2({ files: ['../outside.json'] })] })
  assert.equal(r.status, 'failed')
})

// ---- What's New ----

test('What’s New plan: nothing on a fresh install, once per newer version, never twice, setting off only records', () => {
  assert.deepEqual(whatsNewPlan({}, '1.6.0', true), { show: null, record: '1.6.0' })
  assert.deepEqual(whatsNewPlan({ seenVersion: '1.6.0' }, '1.6.0', true), { show: null, record: null })
  const p: UpdatePrefs = { seenVersion: '1.5.0', pendingNotes: { version: '1.6.0', notes: 'New things' } }
  assert.deepEqual(whatsNewPlan(p, '1.6.0', true), { show: { version: '1.6.0', notes: 'New things' }, record: '1.6.0' })
  assert.deepEqual(whatsNewPlan(p, '1.6.0', false), { show: null, record: '1.6.0' })
  // Notes for another version are not shown for this one.
  assert.equal(whatsNewPlan({ seenVersion: '1.5.0', pendingNotes: { version: '1.7.0', notes: 'x' } }, '1.6.0', true).show?.notes, '')
  // An older or equal installed version (a reinstall) is not announced.
  assert.deepEqual(whatsNewPlan({ seenVersion: '1.6.0' }, '1.5.0', true), { show: null, record: null })
})

test('What’s New through the checker: shown once, then never again; locked data records nothing', async () => {
  let store: UpdatePrefs | null = { seenVersion: '1.5.0', pendingNotes: { version: '1.6.0', notes: 'Notes here' } }
  const c = createUpdateChecker({
    build: 'stable', version: '1.6.0', packaged: true,
    updater: () => { throw new Error('no network') },
    newCancel: () => ({ cancel: () => undefined }),
    work: () => ({ jobsRunning: false, libraryBusy: false }),
    beforeInstall: async () => undefined,
    loadPrefs: async () => store,
    savePrefs: async (p) => void (store = p),
    now: () => 1_000_000,
    onChange: () => undefined
  })
  const saved = store
  store = null
  assert.equal(await c.whatsNew(), null, 'locked')
  store = saved
  assert.deepEqual(await c.whatsNew(), { version: '1.6.0', notes: 'Notes here' })
  assert.equal(store?.seenVersion, '1.6.0')
  assert.equal(await c.whatsNew(), null, 'not twice')
})

test('prefs: seenVersion and pendingNotes are cleaned', () => {
  assert.deepEqual(cleanPrefs({ seenVersion: '1.6.0', pendingNotes: { version: '1.6.0', notes: 'n' } }), { seenVersion: '1.6.0', pendingNotes: { version: '1.6.0', notes: 'n' } })
  assert.deepEqual(cleanPrefs({ seenVersion: 'junk', pendingNotes: { version: 5, notes: 'n' } }), {})
})

// ---- Security ----

test('update sources are HTTPS: the release source is GitHub, a local test feed only for unpackaged builds', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { build: { publish: Array<Record<string, unknown>>; nsis: Record<string, unknown> } }
  assert.equal(pkg.build.publish.length, 1)
  assert.equal(pkg.build.publish[0].provider, 'github')
  assert.equal(pkg.build.publish[0].owner, RELEASE_SOURCE.owner)
  assert.equal(pkg.build.publish[0].repo, RELEASE_SOURCE.repo)
  assert.equal(JSON.stringify(pkg.build).toLowerCase().includes('token'), false, 'no token in the build config')
  assert.equal(pkg.build.nsis.deleteAppDataOnUninstall, false)
  assert.equal(isLocalTestFeed('http://127.0.0.1:8123/feed/', false), true)
  assert.equal(isLocalTestFeed('http://127.0.0.1:8123/feed/', true), false, 'never in an installed build')
  assert.equal(isLocalTestFeed('http://example.com/feed/', false), false)
  assert.equal(isLocalTestFeed('https://example.com/feed/', false), false)
  assert.equal(isLocalTestFeed(undefined, false), false)
})

test('test-only Save As hook: needs MM_TEST_HOOKS=1, a project path, and is ignored by a packaged build', () => {
  const env = { MM_TEST_HOOKS: '1', MM_TEST_SAVEAS_PATH: 'C:\\tmp\\x.montage.json' }
  assert.equal(testSaveAsPath(env, false), 'C:\\tmp\\x.montage.json')
  assert.equal(testSaveAsPath(env, true), null, 'packaged builds ignore it')
  assert.equal(testSaveAsPath({ MM_TEST_SAVEAS_PATH: env.MM_TEST_SAVEAS_PATH }, false), null, 'off without MM_TEST_HOOKS')
  assert.equal(testSaveAsPath({ MM_TEST_HOOKS: '1', MM_TEST_SAVEAS_PATH: 'C:\\tmp\\x.txt' }, false), null, 'only project files')
  assert.equal(testSaveAsPath({ MM_TEST_HOOKS: '1', MM_TEST_SAVEAS_PATH: ':cancel' }, false), ':cancel', 'cancel answer, test builds only')
  assert.equal(testSaveAsPath({ MM_TEST_HOOKS: '1', MM_TEST_SAVEAS_PATH: ':cancel' }, true), null, 'packaged builds ignore it')
})

test('token check: finds real token formats, ignores the variable name, never prints the token', () => {
  const classic = `ghp_${'a1B2c3D4e5'.repeat(4)}`
  assert.equal(findTokens(`const t = "${classic}"`).length, 1)
  assert.equal(findTokens(Buffer.from(`xx github_pat_${'A1b2C3d4E5f6G7h8I9j0K1'}_abcdef yy`)).length, 1)
  assert.equal(findTokens('process.env.GH_TOKEN || process.env.GITHUB_TOKEN').length, 0)
  assert.equal(findTokens('ghp_short').length, 0)
  assert.equal(findTokens('provider: github\ntoken: abc123\n', 'resources/app-update.yml').length, 1)
  assert.equal(findTokens('provider: github\nowner: x\n', 'resources/app-update.yml').length, 0)
  assert.ok(!JSON.stringify(findTokens(classic)).includes(classic))
})

test('token check: scans folders and fails on a planted token; the source tree and build script are clean', () => {
  const dir = tmp()
  mkdirSync(path.join(dir, 'sub'))
  writeFileSync(path.join(dir, 'sub', 'a.js'), 'ok')
  assert.deepEqual(scanPaths([dir]), [])
  writeFileSync(path.join(dir, 'sub', 'b.js'), `x="gho_${'Z9y8X7w6V5'.repeat(4)}"`)
  const hits = scanPaths([dir])
  assert.equal(hits.length, 1)
  rmSync(dir, { recursive: true, force: true })
  assert.deepEqual(scanPaths(['src', 'scripts', 'package.json']), [])
})
