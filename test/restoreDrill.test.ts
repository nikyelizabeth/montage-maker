/** `npm run drill:restore`: restore from a rolling backup and from a pre-migration backup, byte-identical (hashes), incl. a sealed project. Isolated temp dir. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, utimesSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'

const dir = mkdtempSync(path.join(tmpdir(), 'mm-restore-drill-'))
process.env.MM_STUB_USERDATA = path.join(dir, 'data')
const storage = await import('../src/main/storage')
const { encryptBuffer } = await import('../src/main/crypto')
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')
const t0 = Date.UTC(2026, 10, 1, 12, 0, 0)

async function rolling(file: string, now: number): Promise<void> {
  const out = await storage.rollingBackupProject(file, now)
  if (out) utimesSync(out, now / 1000, now / 1000)
}

for (const sealed of [false, true]) {
  test(`restore drill (${sealed ? 'protected/sealed' : 'plain'}): rolling + pre-migration backups restore with identical hashes`, async () => {
    const proj = path.join(dir, `drill-${sealed ? 's' : 'p'}.mmproj`)
    const v1 = Buffer.from(JSON.stringify({ version: 4, title: 'v1', clips: [1, 2, 3] }))
    const v2 = Buffer.from(JSON.stringify({ version: 5, title: 'v2', clips: [1, 2, 3, 4] }))
    const on = (b: Buffer): Buffer => (sealed ? encryptBuffer(randomBytes(32), b) : b)
    const f1 = on(v1)
    const f2 = on(v2)

    // rolling: file holds v1, a save is about to overwrite it with v2
    writeFileSync(proj, f1)
    await rolling(proj, t0)
    writeFileSync(proj, f2)
    const list = await storage.listRollingBackups(proj)
    assert.equal(list.length, 1)
    const copy = await storage.restoreRollingBackupCopy(proj, list[0].name)
    assert.equal(sha(readFileSync(copy)), sha(f1), 'rolling restore is byte-identical to the pre-save file')
    assert.equal(sha(readFileSync(proj)), sha(f2), 'live file untouched by restore')

    // pre-migration backup: the flat backup taken before a migration rewrites the file
    const pre = await storage.backupProjectFile(proj)
    assert.ok(pre)
    assert.equal(sha(readFileSync(pre!)), sha(f2), 'pre-migration backup matches original bytes')
    // The plaintext JSON itself (a 2-byte marker like 'v2' turns up in random ciphertext about once in ~800 runs).
    if (sealed) assert.ok(!readFileSync(pre!).includes('"title":"v2"'), 'no plaintext in the sealed backup')
    writeFileSync(proj, on(Buffer.from('{"version":6}')))
    assert.equal(sha(readFileSync(pre!)), sha(f2), 'backup survives the migrated write')
  })
}

test.after(() => {
  assert.ok(readdirSync(dir).length > 0)
  rmSync(dir, { recursive: true, force: true })
})
