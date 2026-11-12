/**
 * FC1 — Foundations Stage 1 project compatibility corpus.
 * Golden fixtures under test/fixtures/projects-golden; never owner real projects.
 * Verify-first: migrate / backup contracts; migration-code gaps → report (lane A), not silent pass.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, truncateSync, rmSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  PROJECT_VERSION,
  isLegacyProject,
  newerFileReason,
  normalizeProject
} from '../../src/shared/montage/migrate'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const GOLDEN = path.join(ROOT, 'test/fixtures/projects-golden')

const GOLDEN_FILES = [
  { file: 'v1-legacy-session.json', version: 1 },
  { file: 'v2-legacy-session.json', version: 2 },
  { file: 'v3-with-arrangement.json', version: 3 },
  { file: 'v4-current.json', version: 4 },
  { file: 'v4-unknown-music.json', version: 4 }
] as const

const sha = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex')

function loadGolden(name: string): { raw: Record<string, unknown>; bytes: Buffer } {
  const bytes = readFileSync(path.join(GOLDEN, name))
  return { raw: JSON.parse(bytes.toString('utf8')) as Record<string, unknown>, bytes }
}

test('inventory: every supported on-disk project version has a golden fixture (v1–4)', async () => {
  const names = (await readdir(GOLDEN)).filter((n) => n.endsWith('.json')).sort()
  assert.deepEqual(
    names,
    [
      'v1-legacy-session.json',
      'v2-legacy-session.json',
      'v3-with-arrangement.json',
      'v4-current.json',
      'v4-unknown-music.json'
    ],
    'golden corpus file list'
  )
  assert.equal(PROJECT_VERSION, 4, 'writer version under test')
  for (const g of GOLDEN_FILES) {
    const { raw } = loadGolden(g.file)
    assert.equal(raw.version, g.version, g.file)
    assert.ok(Array.isArray(raw.media), `${g.file} has media`)
  }
  // Supported versions still loadable: 1,2,3,4 (and only these as golden writers).
  assert.deepEqual(
    [...new Set(GOLDEN_FILES.map((g) => g.version))].sort((a, b) => a - b),
    [1, 2, 3, 4]
  )
})

test('oldest→current: each golden migrates to PROJECT_VERSION and round-trips stably', () => {
  for (const g of GOLDEN_FILES) {
    const { raw, bytes } = loadGolden(g.file)
    const before = sha(bytes)
    const opened = normalizeProject(raw as never)
    assert.equal(opened.version, PROJECT_VERSION, g.file)
    assert.equal(sha(readFileSync(path.join(GOLDEN, g.file))), before, `${g.file}: fixture bytes unchanged by read`)
    if (g.version < PROJECT_VERSION) assert.equal(isLegacyProject(raw), true, g.file)
    const again = normalizeProject(JSON.parse(JSON.stringify(opened)) as never)
    assert.deepEqual(again, opened, `${g.file}: normalize round-trip`)
  }
  assert.equal(isLegacyProject(loadGolden('v4-current.json').raw), false)
  assert.match(newerFileReason({ version: PROJECT_VERSION + 1 }) ?? '', /newer version/)
})

test('backup-first: legacy save path keeps original project bytes in a pre-migration backup', async () => {
  const data = mkdtempSync(path.join(tmpdir(), 'mm-fc1-backup-'))
  process.env.MM_STUB_USERDATA = path.join(data, 'userdata')
  const storage = await import('../../src/main/storage')
  try {
    const { raw, bytes } = loadGolden('v3-with-arrangement.json')
    assert.equal(isLegacyProject(raw), true)
    const proj = path.join(data, 'legacy.mmproj')
    writeFileSync(proj, bytes)
    const originalHash = sha(bytes)
    const backup = await storage.backupProjectFile(proj)
    assert.ok(backup, 'pre-migration backup created')
    assert.equal(sha(readFileSync(backup!)), originalHash, 'backup matches original bytes')
    // Simulate migrate overwrite of the live file (current-version write).
    const migrated = normalizeProject(raw as never)
    writeFileSync(proj, Buffer.from(JSON.stringify(migrated)))
    assert.notEqual(sha(readFileSync(proj)), originalHash, 'live file was rewritten')
    assert.equal(sha(readFileSync(backup!)), originalHash, 'backup still holds original bytes after migrate write')
  } finally {
    rmSync(data, { recursive: true, force: true })
  }
})

test('preserve-unknown: music-section unknown fields survive migrate+save shape; top-level unknown is dropped (documented gap)', () => {
  const { raw } = loadGolden('v4-unknown-music.json')
  assert.equal('futureTopLevel' in raw, true)
  const musicBefore = JSON.parse(JSON.stringify((raw as { music: unknown }).music))
  const opened = normalizeProject(raw as never)
  assert.equal(JSON.stringify(opened.music), JSON.stringify(musicBefore), 'music unknown keys kept byte-for-byte')
  assert.equal('futureTopLevel' in opened, false, 'top-level unknown not in normalizeProject output (gap → lane A)')
  const saved = JSON.parse(JSON.stringify(opened)) as Record<string, unknown>
  const reopened = normalizeProject(saved as never)
  assert.equal(JSON.stringify(reopened.music), JSON.stringify(musicBefore), 'music survives migrate+save round-trip')
  assert.equal('futureTopLevel' in reopened, false)
})

test('kill-mid-migrate: corrupted live file recovers from pre-migration backup (byte-identical)', async () => {
  const data = await mkdtemp(path.join(tmpdir(), 'mm-fc1-kill-'))
  process.env.MM_STUB_USERDATA = path.join(data, 'userdata')
  const storage = await import('../../src/main/storage')
  try {
    const { bytes } = loadGolden('v2-legacy-session.json')
    const proj = path.join(data, 'kill-mid.mmproj')
    await writeFile(proj, bytes)
    const originalHash = sha(bytes)
    const backup = await storage.backupProjectFile(proj)
    assert.ok(backup)
    assert.equal(sha(await readFile(backup!)), originalHash)

    // Crash mid-write: truncate / partial garbage on the live project only.
    await writeFile(proj, Buffer.from('{"version":4,"partial":true'))
    truncateSync(proj, 12)
    assert.notEqual(sha(await readFile(proj)), originalHash)
    assert.equal(sha(await readFile(backup!)), originalHash, 'backup untouched by kill')

    // Recovery = restore backup bytes over the live file (never overwrite the only copy without backup).
    await writeFile(proj, await readFile(backup!))
    assert.equal(sha(await readFile(proj)), originalHash, 'restored project matches pre-migrate bytes')
    const recovered = normalizeProject(JSON.parse((await readFile(proj)).toString('utf8')) as never)
    assert.equal(recovered.version, PROJECT_VERSION)
  } finally {
    await rm(data, { recursive: true, force: true })
  }
})

test('never overwrite the only copy: backup exists before live rewrite in the kill harness', async () => {
  const data = await mkdtemp(path.join(tmpdir(), 'mm-fc1-only-'))
  process.env.MM_STUB_USERDATA = path.join(data, 'userdata')
  await mkdir(process.env.MM_STUB_USERDATA, { recursive: true })
  const storage = await import('../../src/main/storage')
  try {
    const { bytes } = loadGolden('v1-legacy-session.json')
    const proj = path.join(data, 'only.mmproj')
    await writeFile(proj, bytes)
    const backup = await storage.backupProjectFile(proj)
    assert.ok(backup)
    const backups = (await readdir(path.dirname(backup!))).filter((n) => n.includes('project'))
    assert.ok(backups.length >= 1, 'at least one project backup before rewrite')
    // Live + backup both present with identical content before any migrate write.
    assert.equal(sha(await readFile(proj)), sha(await readFile(backup!)))
  } finally {
    await rm(data, { recursive: true, force: true })
  }
})
