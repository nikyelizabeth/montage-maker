import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { ExchangeError, openExchangePackage, writeExchangePackage, type ExchangeWriteInput } from '../src/main/exchange'
import { isSafeEntryPath, planEntryFiles, safeFileBase, validateManifest } from '../src/shared/exchange'

function wavBytes(frames: number, seed: number): Buffer {
  const data = Buffer.alloc(frames * 4)
  for (let i = 0; i < frames * 2; i++) data.writeInt16LE((((i + seed) * 7919) % 50000) - 25000, i * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24)
  h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

/** Format-0 MIDI file with one note. */
function midiBytes(): Buffer {
  const track = Buffer.from([0x00, 0x90, 60, 100, 0x60, 0x80, 60, 0, 0x00, 0xff, 0x2f, 0x00])
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0])
  const th = Buffer.alloc(8)
  th.write('MTrk', 0); th.writeUInt32LE(0, 4); th.writeUInt32BE(track.length, 4)
  return Buffer.concat([head, th, track])
}

const tmp = (): string => mkdtempSync(path.join(tmpdir(), 'mm-exchange-'))

function fixture(sourceProtected = false): { input: ExchangeWriteInput; bytes: Buffer[] } {
  const bytes = [wavBytes(30000, 1), wavBytes(30000, 2), wavBytes(20000, 3), midiBytes()]
  return {
    bytes,
    input: {
      title: 'Night Drive',
      durationSec: 0.625,
      sampleRate: 48000,
      tempoMap: [{ sec: 0, bpm: 120 }, { sec: 0.5, bpm: 96.5 }],
      timeSignature: { num: 4, den: 4 },
      key: 'A minor',
      markers: [{ sec: 0, name: 'Intro' }, { sec: 0.4, name: 'Chorus' }],
      sourceProtected,
      entries: [
        { kind: 'stem', name: 'Secret Bassline', ext: 'wav', data: async () => bytes[0]! },
        { kind: 'stem', name: 'secret bassline', ext: 'wav', data: async () => bytes[1]! },
        { kind: 'stem', name: 'Drums: Kit/Room?', ext: 'wav', data: async () => bytes[2]! },
        { kind: 'midi', name: 'Lead Melody', ext: 'mid', data: async () => bytes[3]! }
      ]
    }
  }
}

function allFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => path.join(d.parentPath, d.name))
}

const domain = Buffer.from('0123456789abcdef0123456789abcdef', 'hex')

// ---- checkpoint 1: plain write/read round-trip --------------------------------------------------------------------

test('exchange: file names are safe, unique and opaque when protected', () => {
  assert.equal(safeFileBase('Drums: Kit/Room?'), 'Drums_ Kit_Room_')
  assert.equal(safeFileBase('..'), 'Track')
  assert.equal(safeFileBase('CON'), 'CON_')
  const e = [
    { kind: 'stem' as const, name: 'Bass', ext: 'wav' as const },
    { kind: 'stem' as const, name: 'bass', ext: 'wav' as const },
    { kind: 'midi' as const, name: 'Bass', ext: 'mid' as const }
  ]
  assert.deepEqual(planEntryFiles(e, false), ['stems/Bass.wav', 'stems/bass (2).wav', 'midi/Bass.mid'])
  assert.deepEqual(planEntryFiles(e, true), ['data/001.mmx', 'data/002.mmx', 'data/003.mmx'])
  assert.throws(() => planEntryFiles([{ kind: 'midi', name: 'x', ext: 'wav' }], false))
  for (const bad of ['../x.wav', 'stems/../x.wav', 'stems/a/b.wav', 'stems\\x.wav', 'C:/x.wav', 'stems/..wav', 'stems/x:y.wav', 'other/x.wav']) {
    assert.equal(isSafeEntryPath(bad, false), false, bad)
  }
  assert.equal(isSafeEntryPath('data/001.mmx', false), false)
  assert.equal(isSafeEntryPath('stems/Bass (2).wav', true), false)
})

test('exchange: plain package round-trips stems, MIDI and the song facts', async () => {
  const dir = tmp()
  try {
    const dest = path.join(dir, 'Night Drive exchange')
    const { input, bytes } = fixture()
    const written = await writeExchangePackage(dest, input, null, new Date('2026-11-18T10:00:00Z'))
    assert.deepEqual(written.entries.map((e) => e.file), ['stems/Secret Bassline.wav', 'stems/secret bassline (2).wav', 'stems/Drums_ Kit_Room_.wav', 'midi/Lead Melody.mid'])
    // Other DAWs import the files as they are.
    assert.deepEqual(readFileSync(path.join(dest, 'stems', 'Secret Bassline.wav')), bytes[0])
    assert.deepEqual(readFileSync(path.join(dest, 'midi', 'Lead Melody.mid')), bytes[3])
    assert.equal(readdirSync(dir).length, 1, 'no part folder left behind')

    const pkg = await openExchangePackage(dest)
    assert.equal(pkg.protected, false)
    assert.equal(pkg.manifest.title, 'Night Drive')
    assert.equal(pkg.manifest.createdAt, '2026-11-18T10:00:00.000Z')
    assert.deepEqual(pkg.manifest.tempoMap, input.tempoMap)
    assert.deepEqual(pkg.manifest.markers, input.markers)
    assert.deepEqual(pkg.manifest.timeSignature, { num: 4, den: 4 })
    assert.equal(pkg.manifest.key, 'A minor')
    assert.deepEqual(pkg.manifest.entries.map((e) => [e.kind, e.name]), input.entries.map((e) => [e.kind, e.name]))
    for (let i = 0; i < bytes.length; i++) assert.deepEqual(await pkg.read(pkg.manifest.entries[i]!), bytes[i])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('exchange: never overwrites, cleans up a failed write', async () => {
  const dir = tmp()
  try {
    const dest = path.join(dir, 'pkg')
    writeFileSync(dest, 'keep me')
    await assert.rejects(writeExchangePackage(dest, fixture().input), ExchangeError)
    assert.equal(readFileSync(dest, 'utf8'), 'keep me')

    const dest2 = path.join(dir, 'pkg2')
    const { input } = fixture()
    input.entries[2]!.data = async () => {
      throw new Error('render failed')
    }
    await assert.rejects(writeExchangePackage(dest2, input), /render failed/)
    assert.deepEqual(readdirSync(dir), ['pkg'], 'no package and no part folder')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('exchange: a changed, cut or escaping plain package is refused', async () => {
  const dir = tmp()
  try {
    const dest = path.join(dir, 'pkg')
    await writeExchangePackage(dest, fixture().input)
    const pkg = await openExchangePackage(dest)
    const stem = path.join(dest, 'stems', 'Secret Bassline.wav')
    const orig = readFileSync(stem)
    const changed = Buffer.from(orig)
    changed[1000] ^= 1
    writeFileSync(stem, changed)
    await assert.rejects(pkg.read(pkg.manifest.entries[0]!), /damaged or was changed/)
    writeFileSync(stem, orig.subarray(0, orig.length - 4))
    await assert.rejects(pkg.read(pkg.manifest.entries[0]!), /damaged or was changed/)
    // An entry object that is not from this manifest is refused.
    await assert.rejects(pkg.read({ ...pkg.manifest.entries[1]!, file: 'stems/x.wav' }), /not part of this package/)

    // A manifest pointing outside the package is refused before anything is read.
    const mf = path.join(dest, 'manifest.json')
    const m = JSON.parse(readFileSync(mf, 'utf8'))
    m.entries[0].file = '../../outside.wav'
    writeFileSync(mf, JSON.stringify(m))
    await assert.rejects(openExchangePackage(dest), /path in the package is not allowed/)
    assert.equal(validateManifest({ ...m, entries: [] }, false).ok, true)
    assert.equal(validateManifest({ ...m, format: 'other' }, false).ok, false)
    assert.equal(validateManifest({ ...m, version: 2, entries: [] }, false).ok, false)
    await assert.rejects(openExchangePackage(dir), /not a Montage Mirage exchange package/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// ---- checkpoint 2: protected path ---------------------------------------------------------------------------------

test('exchange: a protected song is never packaged in plain', async () => {
  const dir = tmp()
  try {
    const dest = path.join(dir, 'pkg')
    await assert.rejects(writeExchangePackage(dest, fixture(true).input, null), /only be saved encrypted/)
    assert.equal(existsSync(dest), false)
    assert.deepEqual(readdirSync(dir), [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('exchange: protected package has no plaintext or names on disk and round-trips with the key', async () => {
  const dir = tmp()
  try {
    const dest = path.join(dir, 'pkg')
    const key = randomBytes(32)
    const { input, bytes } = fixture(true)
    await writeExchangePackage(dest, input, { domain, key })

    const files = allFiles(dest).map((f) => path.relative(dest, f).replace(/\\/g, '/')).sort()
    assert.deepEqual(files, ['data/001.mmx', 'data/002.mmx', 'data/003.mmx', 'data/004.mmx', 'exchange.json', 'manifest.mmx'])
    assert.deepEqual(JSON.parse(readFileSync(path.join(dest, 'exchange.json'), 'utf8')), { format: 'montage-mirage-exchange', version: 1, protected: true })
    const probes = [bytes[0]!.subarray(44, 108), bytes[2]!.subarray(5000, 5064), bytes[3]!, Buffer.from('RIFF'), Buffer.from('MThd'), Buffer.from('Secret'), Buffer.from('Lead Melody'), Buffer.from('Chorus'), Buffer.from('Night Drive'), Buffer.from('A minor')]
    for (const f of allFiles(dest)) {
      const raw = readFileSync(f)
      for (const p of probes) assert.equal(raw.includes(p), false, `${path.basename(f)} contains plaintext ${p.subarray(0, 12).toString('hex')}`)
    }
    for (const f of allFiles(dir)) assert.ok(f.startsWith(dest), `stray file ${f}`)

    const asked: string[] = []
    const pkg = await openExchangePackage(dest, (d) => {
      asked.push(d.toString('hex'))
      return d.equals(domain) ? key : null
    })
    assert.deepEqual(asked, [domain.toString('hex')])
    assert.equal(pkg.protected, true)
    assert.equal(pkg.manifest.title, 'Night Drive')
    assert.deepEqual(pkg.manifest.entries.map((e) => e.name), ['Secret Bassline', 'secret bassline', 'Drums: Kit/Room?', 'Lead Melody'])
    for (let i = 0; i < bytes.length; i++) assert.deepEqual(await pkg.read(pkg.manifest.entries[i]!), bytes[i])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('exchange: protected package is refused when locked, with a wrong key, or with swapped files', async () => {
  const dir = tmp()
  try {
    const dest = path.join(dir, 'pkg')
    const key = randomBytes(32)
    await writeExchangePackage(dest, fixture(true).input, { domain, key })
    await assert.rejects(openExchangePackage(dest), /protected\. Unlock/)
    await assert.rejects(openExchangePackage(dest, () => null), /protected\. Unlock/)
    await assert.rejects(openExchangePackage(dest, () => randomBytes(32)), /damaged or was changed/)

    // Same key, files swapped: each file decrypts but the manifest checksum catches it.
    const a = path.join(dest, 'data', '001.mmx')
    const b = path.join(dest, 'data', '003.mmx')
    const ra = readFileSync(a)
    writeFileSync(a, readFileSync(b))
    writeFileSync(b, ra)
    const pkg = await openExchangePackage(dest, () => key)
    await assert.rejects(pkg.read(pkg.manifest.entries[0]!), /damaged or was changed/)
    // A file sealed to another area is refused.
    writeFileSync(a, ra)
    const other = path.join(dir, 'other')
    await writeExchangePackage(other, fixture(true).input, { domain: Buffer.alloc(16, 7), key })
    writeFileSync(b, readFileSync(path.join(other, 'data', '003.mmx')))
    await assert.rejects(pkg.read(pkg.manifest.entries[2]!), /damaged or was changed/)
    // A plain manifest dropped into a protected package is ignored (the marker says protected).
    writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify(pkg.manifest))
    rmSync(path.join(dest, 'manifest.mmx'))
    await assert.rejects(openExchangePackage(dest, () => key), /manifest is missing/)
    assert.ok(statSync(dest).isDirectory())
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
