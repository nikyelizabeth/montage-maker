import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createHash } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { mkdtemp, readFile, rm, writeFile, access } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import {
  PackJobManager,
  licenceDigest,
  listInstalledPackIds,
  listInstalledPackLoops,
  listPackDirNames,
  listSoundPackStatuses
} from '../src/main/library/packJobs'
import {
  FACTORY_SOUND_LIBRARY_TARGET_BYTES,
  canonicalLicencePayload,
  isPinned,
  parseSoundPackCatalogue,
  type SoundPackPin
} from '../src/shared/music/soundPacks'

interface ZE {
  name: string
  data?: Buffer
}

function makeZip(entries: ZE[]): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let off = 0
  for (const e of entries) {
    const data = e.data ?? Buffer.from('data of ' + e.name)
    const comp = deflateRawSync(data)
    const name = Buffer.from(e.name)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(8, 8)
    lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(name.length, 26)
    locals.push(lh, name, comp)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(8, 10)
    ch.writeUInt32LE(comp.length, 20)
    ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(name.length, 28)
    ch.writeUInt32LE(off, 42)
    central.push(ch, name)
    off += lh.length + name.length + comp.length
  }
  const cd = Buffer.concat(central)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(off, 16)
  return Buffer.concat([...locals, cd, eocd])
}

async function tmp(): Promise<{ dir: string; done: () => Promise<void> }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-packjobs-'))
  return { dir, done: () => rm(dir, { recursive: true, force: true }) }
}

async function serve(body: Buffer): Promise<{ base: string; close: () => Promise<void> }> {
  const srv = http.createServer((_q, r) => {
    r.setHeader('content-length', body.length)
    r.end(body)
  })
  await new Promise<void>((res) => srv.listen(0, '127.0.0.1', res))
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`
  return { base, close: () => new Promise((r) => (srv.closeAllConnections(), srv.close(() => r()))) }
}

function pinFor(archive: Buffer, over: Partial<SoundPackPin> = {}): SoundPackPin {
  return {
    id: 'PACK-FIXTURE',
    displayName: 'Fixture Pack',
    version: '1.0.0',
    semver: '1.0.0',
    bytes: archive.length,
    sha256: createHash('sha256').update(archive).digest('hex'),
    urls: [],
    hostsAllowlist: ['127.0.0.1'],
    licenceId: 'CC0-1.0',
    licenceSummary: 'CC0 1.0',
    licenceText: 'CC0 1.0 Universal — fixture only',
    requiresAttribution: false,
    minAppVersion: '0.0.0',
    featureFlag: 'soundPacks',
    tags: ['fixture'],
    fileCountHint: 1,
    ...over
  }
}

test('parseSoundPackCatalogue accepts empty and fixture pins; refuses missing sha shape via isPinned', () => {
  assert.equal(FACTORY_SOUND_LIBRARY_TARGET_BYTES, 250 * 1024 * 1024)
  const empty = parseSoundPackCatalogue({ schemaVersion: 1, packs: [] })
  assert.equal(empty.ok, true)
  if (empty.ok) assert.equal(empty.catalogue.packs.length, 0)
  const bad = parseSoundPackCatalogue('{')
  assert.deepEqual(bad, { ok: false, reason: 'not-json' })
  assert.equal(isPinned({ sha256: '', bytes: 1 }), false)
  assert.equal(isPinned({ sha256: 'a'.repeat(64), bytes: 0 }), false)
})

test('licence digest is stable for canonical payload', () => {
  const a = licenceDigest('CC0-1.0', 'hello\r\nworld')
  const b = licenceDigest('CC0-1.0', 'hello\nworld')
  assert.equal(a, b)
  assert.equal(a, createHash('sha256').update(canonicalLicencePayload('CC0-1.0', 'hello\nworld'), 'utf8').digest('hex'))
})

test('installLocal verifies checksum lock, writes mirage-pack + digest, verify passes, remove needs confirm', async () => {
  const sample = Buffer.from('fixture-sample-audio')
  const zip = makeZip([{ name: 'files/click.flac', data: sample }])
  const pin = pinFor(zip)
  const t = await tmp()
  try {
    const zipPath = path.join(t.dir, 'in.zip')
    await writeFile(zipPath, zip)
    const phases: string[] = []
    const mgr = new PackJobManager({
      root: path.join(t.dir, 'SoundLibrary'),
      pins: [pin],
      source: { kind: 'local' },
      onProgress: (p) => phases.push(p.phase)
    })

    const installed = await mgr.installLocal(pin.id, zipPath)
    assert.equal(installed.ok, true)
    assert.ok(phases.includes('verifying') && phases.includes('extracting') && phases.includes('done'))

    const recPath = path.join(t.dir, 'SoundLibrary', 'packs', pin.id, 'mirage-pack.json')
    const rec = JSON.parse(await readFile(recPath, 'utf8')) as { licenceDigest: string; archiveSha256: string; files: Array<{ sha256: string }> }
    assert.equal(rec.archiveSha256, pin.sha256)
    assert.equal(rec.licenceDigest, licenceDigest(pin.licenceId, pin.licenceText))
    assert.equal(rec.files[0]?.sha256, createHash('sha256').update(sample).digest('hex'))
    assert.deepEqual(await listInstalledPackIds(path.join(t.dir, 'SoundLibrary')), [pin.id])

    const loops = await listInstalledPackLoops(path.join(t.dir, 'SoundLibrary'))
    assert.equal(loops.length, 1)
    assert.equal(loops[0]!.packId, pin.id)
    assert.ok(loops[0]!.src.toLowerCase().endsWith(`${path.sep}files${path.sep}click.flac`.toLowerCase()) || loops[0]!.src.replace(/\\/g, '/').endsWith('files/click.flac'))
    assert.ok(loops[0]!.id.startsWith(`pack:${pin.id}:`))

    const statuses = await listSoundPackStatuses(path.join(t.dir, 'SoundLibrary'), [pin])
    assert.equal(statuses.length, 1)
    assert.equal(statuses[0]!.state, 'installed')
    assert.equal(statuses[0]!.installedVersion, pin.version)
    assert.ok(!('src' in statuses[0]!))

    const v = await mgr.verify(pin.id)
    assert.equal(v.ok, true)

    const noConfirm = await mgr.remove(pin.id, { confirmed: false })
    assert.deepEqual(noConfirm, { ok: false, reason: 'confirm-required' })
    await access(recPath)

    const removed = await mgr.remove(pin.id, { confirmed: true })
    assert.equal(removed.ok, true)
    assert.deepEqual(await listInstalledPackIds(path.join(t.dir, 'SoundLibrary')), [])
    assert.deepEqual(await listPackDirNames(path.join(t.dir, 'SoundLibrary')), [])
  } finally {
    await t.done()
  }
})

test('checksum lock refuses wrong size and wrong hash', async () => {
  const zip = makeZip([{ name: 'files/a.flac', data: Buffer.from('aaa') }])
  const t = await tmp()
  try {
    const zipPath = path.join(t.dir, 'bad.zip')
    await writeFile(zipPath, zip)
    const mgrSize = new PackJobManager({
      root: path.join(t.dir, 'lib-size'),
      pins: [pinFor(zip, { bytes: zip.length + 1 })]
    })
    assert.deepEqual(await mgrSize.installLocal('PACK-FIXTURE', zipPath), { ok: false, reason: 'checksum' })

    const mgrHash = new PackJobManager({
      root: path.join(t.dir, 'lib-hash'),
      pins: [pinFor(zip, { sha256: '0'.repeat(64) })]
    })
    assert.deepEqual(await mgrHash.installLocal('PACK-FIXTURE', zipPath), { ok: false, reason: 'checksum' })
  } finally {
    await t.done()
  }
})

test('remote source disabled without URL; local fixture server works with urlPolicy', async () => {
  const zip = makeZip([{ name: 'files/b.flac', data: Buffer.from('bbb') }])
  const pin = pinFor(zip, { urls: [] })
  const t = await tmp()
  const s = await serve(zip)
  try {
    const disabled = new PackJobManager({
      root: path.join(t.dir, 'lib-off'),
      pins: [pin],
      source: { kind: 'remote', baseUrl: null }
    })
    assert.deepEqual(await disabled.install(pin.id), { ok: false, reason: 'remote-disabled' })

    const remotePin = pinFor(zip, { urls: [`${s.base}/PACK-FIXTURE-1.0.0.zip`] })
    const mgr = new PackJobManager({
      root: path.join(t.dir, 'lib-http'),
      pins: [remotePin],
      source: { kind: 'remote', baseUrl: s.base },
      urlPolicy: () => true
    })
    const r = await mgr.install(remotePin.id)
    assert.equal(r.ok, true)
    const v = await mgr.verify(remotePin.id)
    assert.equal(v.ok, true)
  } finally {
    await s.close()
    await t.done()
  }
})

test('unpinned / licence-denied / verify detects tamper', async () => {
  const zip = makeZip([{ name: 'files/c.flac', data: Buffer.from('ccc') }])
  const t = await tmp()
  try {
    const zipPath = path.join(t.dir, 'c.zip')
    await writeFile(zipPath, zip)
    const unpinned = new PackJobManager({
      root: path.join(t.dir, 'u'),
      pins: [pinFor(zip, { sha256: '' })]
    })
    assert.deepEqual(await unpinned.installLocal('PACK-FIXTURE', zipPath), { ok: false, reason: 'unpinned' })

    const denied = new PackJobManager({
      root: path.join(t.dir, 'd'),
      pins: [pinFor(zip, { licenceId: 'GPL-3.0' })]
    })
    assert.deepEqual(await denied.installLocal('PACK-FIXTURE', zipPath), { ok: false, reason: 'licence-denied' })

    const pin = pinFor(zip)
    const mgr = new PackJobManager({ root: path.join(t.dir, 'ok'), pins: [pin] })
    assert.equal((await mgr.installLocal(pin.id, zipPath)).ok, true)
    await writeFile(path.join(t.dir, 'ok', 'packs', pin.id, 'files', 'c.flac'), 'tampered')
    assert.deepEqual(await mgr.verify(pin.id), { ok: false, reason: 'corrupt' })
  } finally {
    await t.done()
  }
})
