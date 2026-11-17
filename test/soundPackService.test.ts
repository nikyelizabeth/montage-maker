import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { SoundPackService } from '../src/main/library/soundPackService'
import type { SoundPackInstallRecord, SoundPackPin } from '../src/shared/music/soundPacks'

async function tmp(): Promise<{ dir: string; done: () => Promise<void> }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-soundpack-svc-'))
  return { dir, done: () => rm(dir, { recursive: true, force: true }) }
}

const pin: SoundPackPin = {
  id: 'PACK-FIXTURE',
  displayName: 'Fixture',
  version: '1.0.0',
  semver: '1.0.0',
  bytes: 12,
  sha256: 'a'.repeat(64),
  urls: [],
  hostsAllowlist: [],
  licenceId: 'CC0-1.0',
  licenceSummary: 'CC0',
  licenceText: 'CC0-1.0',
  requiresAttribution: false,
  minAppVersion: '0.0.0',
  featureFlag: 'soundPacks',
  tags: ['loops'],
  fileCountHint: 1
}

test('SoundPackService listLoops empty root; list reports remoteEnabled false', async () => {
  const t = await tmp()
  try {
    const root = path.join(t.dir, 'SoundLibrary')
    const svc = new SoundPackService({
      defaultRoot: root,
      rootConfigPath: path.join(t.dir, 'root.json'),
      pins: [],
      blocked: () => null,
      canManage: () => true
    })
    await svc.init()
    const list = await svc.list()
    assert.equal(list.ok, true)
    if (list.ok) {
      assert.equal(list.remoteEnabled, false)
      assert.equal(list.packs.length, 0)
    }
    const loops = await svc.listLoops()
    assert.equal(loops.ok, true)
    if (loops.ok) assert.equal(loops.loops.length, 0)
  } finally {
    await t.done()
  }
})

test('SoundPackService listLoops returns installed pack audio from mirage-pack.json', async () => {
  const t = await tmp()
  try {
    const root = path.join(t.dir, 'SoundLibrary')
    const packDir = path.join(root, 'packs', pin.id)
    await mkdir(path.join(packDir, 'files'), { recursive: true })
    await writeFile(path.join(packDir, 'files', 'loop.wav'), Buffer.from('RIFF....'))
    const record: SoundPackInstallRecord = {
      schemaVersion: 1,
      id: pin.id,
      version: pin.version,
      installedAt: new Date().toISOString(),
      archiveSha256: pin.sha256,
      archiveBytes: pin.bytes,
      state: 'installed',
      sourceUrlHost: 'local',
      licenceDigest: 'b'.repeat(64),
      files: [
        {
          path: 'files/loop.wav',
          size: 8,
          sha256: 'c'.repeat(64),
          licenceId: 'CC0-1.0',
          sourceUrl: '',
          publisher: '',
          creator: '',
          libraryName: '',
          libraryVersion: '',
          licenceName: 'CC0',
          licenceVersion: '1.0',
          licenceUrl: '',
          attribution: '',
          originalFilename: 'loop.wav',
          modifications: [],
          destination: '',
          approval: 'approved'
        },
        {
          path: 'NOTICE.txt',
          size: 4,
          sha256: 'd'.repeat(64),
          licenceId: 'CC0-1.0',
          sourceUrl: '',
          publisher: '',
          creator: '',
          libraryName: '',
          libraryVersion: '',
          licenceName: 'CC0',
          licenceVersion: '1.0',
          licenceUrl: '',
          attribution: '',
          originalFilename: 'NOTICE.txt',
          modifications: [],
          destination: '',
          approval: 'approved'
        }
      ]
    }
    await writeFile(path.join(packDir, 'mirage-pack.json'), JSON.stringify(record))
    await writeFile(
      path.join(root, 'library.json'),
      JSON.stringify({
        schemaVersion: 1,
        rootPath: root,
        updatedAt: new Date().toISOString(),
        packs: [{ id: pin.id, version: pin.version, state: 'installed', dir: `packs/${pin.id}` }]
      })
    )

    const svc = new SoundPackService({
      defaultRoot: root,
      rootConfigPath: path.join(t.dir, 'root.json'),
      pins: [pin],
      blocked: () => null,
      canManage: () => true
    })
    await svc.init()
    const loops = await svc.listLoops()
    assert.equal(loops.ok, true)
    if (loops.ok) {
      assert.equal(loops.loops.length, 1)
      assert.equal(loops.loops[0]!.packId, pin.id)
      assert.ok(loops.loops[0]!.src.toLowerCase().includes('loop.wav'))
      assert.ok(loops.loops[0]!.id.startsWith(`pack:${pin.id}:`))
    }
    const list = await svc.list()
    assert.equal(list.ok, true)
    if (list.ok) {
      assert.equal(list.packs[0]!.state, 'installed')
      assert.equal(list.remoteEnabled, false)
    }
  } finally {
    await t.done()
  }
})

test('SoundPackService blocked returns decoy without listing loops', async () => {
  const t = await tmp()
  try {
    const svc = new SoundPackService({
      defaultRoot: path.join(t.dir, 'SoundLibrary'),
      rootConfigPath: path.join(t.dir, 'root.json'),
      pins: [],
      blocked: () => 'decoy',
      canManage: () => true
    })
    await svc.init()
    assert.deepEqual(await svc.listLoops(), { ok: false, reason: 'decoy' })
  } finally {
    await t.done()
  }
})
