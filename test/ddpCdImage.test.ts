import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { wavHeader } from '../src/shared/audioRender'
import {
  CD_FRAME_SAMPLES,
  CD_MAX_PROGRAM_FRAMES,
  CD_SECTOR_BYTES,
  type CdAlbum,
  cdImageSegments,
  checkRedBook,
  cueSheet,
  formatMsf,
  layoutCdAlbum,
  mixCrossfade,
  normalizeUpc,
  parseCueSheet,
  parseMsf,
  pqSheet
} from '../src/shared/music/cdMaster'
import { verifyCdImage, writeCdImage } from '../src/main/ddpCdImage'

const SR = 44100
const sec = (s: number): number => Math.round(s * SR)

test('CD frame math: mm:ss:ff both ways, UPC/EAN check digit', () => {
  assert.equal(formatMsf(0), '00:00:00')
  assert.equal(formatMsf(150), '00:02:00')
  assert.equal(formatMsf(CD_MAX_PROGRAM_FRAMES), '79:57:74')
  assert.equal(parseMsf('79:57:74'), CD_MAX_PROGRAM_FRAMES)
  assert.equal(parseMsf('00:60:00'), null)
  assert.equal(parseMsf('00:00:75'), null)
  assert.equal(normalizeUpc('036000291452'), '0036000291452')
  assert.equal(normalizeUpc('4006381333931'), '4006381333931')
  assert.equal(normalizeUpc('4006381333932'), null)
  assert.equal(normalizeUpc('12345'), null)
})

test('layout: 2 s first pregap, gaps and crossfades on frame boundaries, segments cover the programme', () => {
  const album: CdAlbum = {
    title: 'A',
    tracks: [
      { title: 'One', lengthSamples: sec(10) + 100 },
      { title: 'Two', lengthSamples: sec(8), gapSeconds: 2 },
      { title: 'Three', lengthSamples: sec(6) + 7, crossfadeSeconds: 1 }
    ]
  }
  const l = layoutCdAlbum(album)
  const [t1, t2, t3] = l.tracks
  assert.equal(t1!.index00, 0)
  assert.equal(t1!.index01, 150 * CD_FRAME_SAMPLES)
  // Track 2: track 1 audio padded to the next frame, then 2 s of gap.
  const t1EndFrame = Math.ceil(t1!.audioEnd / CD_FRAME_SAMPLES) * CD_FRAME_SAMPLES
  assert.equal(t2!.index00, t1EndFrame)
  assert.equal(t2!.index01, t1EndFrame + sec(2))
  assert.equal(t3!.index00, null)
  assert.ok(t3!.crossfadeSamples >= sec(1) && t3!.crossfadeSamples < sec(1) + CD_FRAME_SAMPLES)
  for (const t of l.tracks) {
    assert.equal(t.index01 % CD_FRAME_SAMPLES, 0)
    if (t.index00 !== null) assert.equal(t.index00 % CD_FRAME_SAMPLES, 0)
  }
  assert.equal(l.totalSamples % CD_FRAME_SAMPLES, 0)
  assert.equal(l.totalSamples, Math.ceil(t3!.audioEnd / CD_FRAME_SAMPLES) * CD_FRAME_SAMPLES)
  const segs = cdImageSegments(l)
  assert.equal(segs.reduce((n, s) => n + s.samples, 0), l.totalSamples)
  assert.ok(segs.every((s) => s.samples > 0))
  const fade = segs.find((s) => s.kind === 'crossfade')
  assert.ok(fade && fade.kind === 'crossfade' && fade.a === 1 && fade.b === 2 && fade.samples === t3!.crossfadeSamples)
  // Each track's audio appears in full exactly once (plain + crossfade parts).
  const used = [0, 0, 0]
  for (const s of segs) {
    if (s.kind === 'audio') used[s.source] += s.samples
    if (s.kind === 'crossfade') { used[s.a] += s.samples; used[s.b] += s.samples }
  }
  assert.deepEqual(used, album.tracks.map((t) => t.lengthSamples))
})

test('layout: crossfade never longer than the incoming track, never three tracks at once; hidden pregap audio', () => {
  const l = layoutCdAlbum({ title: 'A', hiddenPregapSamples: sec(5) + 3, tracks: [
    { title: 'a', lengthSamples: sec(20) },
    { title: 'b', lengthSamples: sec(3), crossfadeSeconds: 10 },
    { title: 'c', lengthSamples: sec(20), crossfadeSeconds: 10 }
  ] })
  assert.equal(l.tracks[0]!.index01, Math.ceil((sec(5) + 3) / CD_FRAME_SAMPLES) * CD_FRAME_SAMPLES)
  assert.ok(l.tracks[1]!.crossfadeSamples <= sec(3))
  assert.ok(l.tracks[2]!.index01 >= l.tracks[0]!.audioEnd)
  const segs = cdImageSegments(l)
  assert.equal(segs[0]!.kind, 'audio')
  assert.equal(segs.reduce((n, s) => n + s.samples, 0), l.totalSamples)
  assert.ok(segs.every((s) => s.samples > 0))
})

test('Red Book checks: tracks, lengths, codes, CD-Text, source format', () => {
  const ok: CdAlbum = { title: 'Fine', upc: '036000291452', tracks: [{ title: 'T', lengthSamples: sec(30), isrc: 'GBABC2600001' }] }
  assert.deepEqual(checkRedBook(ok, [{ sampleRate: 44100, bits: 16, channels: 2 }]), [])
  const codes = (a: CdAlbum, src?: Parameters<typeof checkRedBook>[1]): string[] => checkRedBook(a, src).map((i) => i.code)
  assert.deepEqual(codes({ title: 'x', tracks: [] }), ['no-tracks'])
  assert.ok(codes({ title: 'x', tracks: Array.from({ length: 100 }, () => ({ title: 't', lengthSamples: sec(5) })) }).includes('too-many-tracks'))
  assert.deepEqual(codes({ title: 'x', tracks: [{ title: 't', lengthSamples: sec(3.9) }] }), ['track-short'])
  assert.deepEqual(codes({ title: 'x', tracks: [{ title: 't', lengthSamples: sec(75 * 60) }] }), ['long'])
  assert.deepEqual(codes({ title: 'x', tracks: [{ title: 't', lengthSamples: sec(80 * 60) }] }), ['too-long'])
  assert.deepEqual(codes({ title: 'x', upc: '036000291453', tracks: [{ title: 't', lengthSamples: sec(5), isrc: 'BAD' }] }), ['upc', 'isrc'])
  assert.deepEqual(codes({ title: 'x', tracks: [{ title: 't', lengthSamples: sec(5), isrc: 'GBABC2600001' }, { title: 'u', lengthSamples: sec(5), isrc: 'GBABC2600001' }] }), ['isrc-duplicate'])
  assert.deepEqual(codes({ title: 'x'.repeat(81), tracks: [{ title: 'Ω', lengthSamples: sec(5) }] }), ['cdtext-length', 'cdtext-chars'])
  assert.deepEqual(codes({ title: 'x', tracks: [{ title: 't', lengthSamples: sec(5) }] }, [{ sampleRate: 48000, bits: 16, channels: 2 }]), ['format'])
  assert.deepEqual(codes({ title: 'x', tracks: [{ title: 't', lengthSamples: sec(5) }] }, [{ sampleRate: 44100, bits: 24, channels: 2 }]), ['format'])
})

test('CUE sheet and PQ sheet: catalog, ISRC, CD-Text, indexes; CUE reads back', () => {
  const album: CdAlbum = { title: 'My "Album"', performer: 'Band', upc: '036000291452', tracks: [
    { title: 'First', lengthSamples: sec(30), isrc: 'GBABC2600001' },
    { title: 'Second', performer: 'Guest', lengthSamples: sec(40), gapSeconds: 1.5 }
  ] }
  const l = layoutCdAlbum(album)
  const cue = cueSheet(album, l, 'Album.bin', 'BINARY')
  assert.match(cue, /^CATALOG 0036000291452\r$/m)
  assert.match(cue, /^TITLE "My 'Album'"\r$/m)
  assert.match(cue, /^FILE "Album\.bin" BINARY\r$/m)
  assert.match(cue, /^ {4}ISRC GBABC2600001\r$/m)
  assert.match(cue, /^ {4}INDEX 01 00:02:00\r$/m)
  const back = parseCueSheet(cue)
  assert.equal(back.file, 'Album.bin')
  assert.equal(back.catalog, '0036000291452')
  assert.deepEqual(back.tracks.map((t) => [t.number, t.index00, t.index01, t.isrc ?? null]), l.tracks.map((t, i) => [t.number, t.index00 === null ? null : t.index00 / CD_FRAME_SAMPLES, t.index01 / CD_FRAME_SAMPLES, i === 0 ? 'GBABC2600001' : null]))
  const pq = pqSheet(album, l)
  assert.match(pq, /UPC\/EAN: 0036000291452/)
  assert.match(pq, /^02 {5}00 {5}/m)
  assert.match(pq, /\(lead-out\)/)
})

test('crossfade mix: exact at g=0, linear, clamped', () => {
  const a = new Int16Array([1000, -1000, 1000, -1000])
  const b = new Int16Array([3000, 3000, 3000, 3000])
  assert.deepEqual([...mixCrossfade(a, b, 0, 2)], [1000, -1000, 2000, 1000])
  assert.deepEqual([...mixCrossfade(new Int16Array([32767, 32767]), new Int16Array([32767, 32767]), 1, 2)], [32767, 32767])
})

// ---- File fixtures: real WAV sources -> BIN/CUE/PQ/MD5 -> verifier ----

async function wav(dir: string, name: string, samples: number, value: (i: number) => number, rate = 44100, bits: 16 | 24 = 16): Promise<string> {
  const pcm = Buffer.alloc(samples * 2 * (bits / 8))
  for (let i = 0; i < samples; i++) {
    for (let c = 0; c < 2; c++) {
      if (bits === 16) pcm.writeInt16LE(value(i), (i * 2 + c) * 2)
      else pcm.writeIntLE(value(i) * 256, (i * 2 + c) * 3, 3)
    }
  }
  const file = path.join(dir, name)
  await writeFile(file, Buffer.concat([Buffer.from(wavHeader(2, rate, bits, samples)), pcm]))
  return file
}

test('BIN/CUE/PQ/MD5 image from WAV sources: sample-exact placement, crossfade, checksums, verifier', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-cd-'))
  try {
    const t1 = await wav(dir, 't1.wav', sec(5) + 11, () => 1000)
    const t2 = await wav(dir, 't2.wav', sec(5), () => -2000)
    const t3 = await wav(dir, 't3.wav', sec(6), () => 3000)
    const album: CdAlbum = { title: 'Fixture', performer: 'Mirage', upc: '036000291452', tracks: [
      { title: 'One', lengthSamples: 0, isrc: 'GBABC2600001' },
      { title: 'Two', lengthSamples: 0, gapSeconds: 1 },
      { title: 'Three', lengthSamples: 0, crossfadeSeconds: 0.5 }
    ] }
    const res = await writeCdImage({ outDir: dir, baseName: 'Album', album, trackWavs: [t1, t2, t3] })
    assert.equal(res.ok, true, JSON.stringify(res.issues))
    const l = res.layout!
    const bin = await readFile(res.files!.bin)
    assert.equal(bin.length, l.totalSamples * 4)
    assert.equal(bin.length % CD_SECTOR_BYTES, 0)
    const at = (s: number): number => bin.readInt16LE(s * 4)
    const [a, b, c] = l.tracks
    assert.equal(at(0), 0) // pregap silence
    assert.equal(at(a!.index01 - 1), 0)
    assert.equal(at(a!.index01), 1000)
    assert.equal(at(a!.audioEnd - 1), 1000)
    assert.equal(at(a!.audioEnd), 0) // frame padding + gap
    assert.equal(at(b!.index00!), 0)
    assert.equal(at(b!.index01), -2000)
    // Crossfade: starts exactly as track 2, ends almost at track 3, midpoint halfway.
    assert.equal(at(c!.index01), -2000)
    const mid = c!.index01 + Math.floor(c!.crossfadeSamples / 2)
    assert.ok(Math.abs(at(mid) - 500) <= 10, `mid ${at(mid)}`)
    assert.equal(at(b!.audioEnd), 3000)
    assert.equal(at(c!.audioEnd - 1), 3000)
    assert.equal(at(l.totalSamples - 1), c!.audioEnd === l.totalSamples ? 3000 : 0)
    // MD5 list: md5sum format, matches the files.
    const md5 = await readFile(res.files!.md5, 'utf8')
    assert.ok(md5.includes(`${createHash('md5').update(bin).digest('hex')} *Album.bin`))
    assert.equal(res.binMd5, createHash('md5').update(bin).digest('hex'))
    const cue = parseCueSheet(await readFile(res.files!.cue, 'utf8'))
    assert.deepEqual(cue.tracks.map((t) => t.index01), l.tracks.map((t) => t.index01 / CD_FRAME_SAMPLES))
    assert.match(await readFile(res.files!.pq, 'utf8'), /GBABC2600001/)
    assert.ok(!(await readdir(dir)).some((f) => f.endsWith('.part')))
    const v = await verifyCdImage(res.files!.cue)
    assert.deepEqual(v.problems, [])
    assert.equal(v.ok, true)
    assert.deepEqual(v.checked, ['Album.bin', 'Album.cue'])
    assert.equal(v.tracks, 3)
    assert.equal(v.totalFrames, l.totalSamples / CD_FRAME_SAMPLES)
    // One flipped byte fails the checksum.
    bin[CD_SECTOR_BYTES * 10] ^= 1
    await writeFile(res.files!.bin, bin)
    const bad = await verifyCdImage(res.files!.cue)
    assert.equal(bad.ok, false)
    assert.deepEqual(bad.problems, ['Album.bin does not match its checksum.'])
    // A second image with the same name in the same folder is refused; the first one stays byte for byte.
    const before = await readFile(res.files!.bin)
    const again = await writeCdImage({ outDir: dir, baseName: 'Album', album, trackWavs: [t1, t2, t3] })
    assert.equal(again.ok, false)
    assert.equal(again.issues.at(-1)!.code, 'exists')
    assert.ok((await readFile(res.files!.bin)).equals(before))
    // Any one leftover target (here only the MD5 list) is enough to refuse.
    await rm(res.files!.bin)
    await rm(res.files!.cue)
    await rm(res.files!.pq)
    assert.equal((await writeCdImage({ outDir: dir, baseName: 'Album', album, trackWavs: [t1, t2, t3] })).issues.at(-1)!.code, 'exists')
    assert.ok(!(await readdir(dir)).some((f) => f.endsWith('.part') || f === 'Album.bin'))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('hidden pregap audio sits before index 01 of track 1', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-cd-'))
  try {
    const hidden = await wav(dir, 'h.wav', sec(3), () => 77)
    const t1 = await wav(dir, 't1.wav', sec(5), () => 1000)
    const res = await writeCdImage({ outDir: dir, baseName: 'H', album: { title: 'H', tracks: [{ title: 'One', lengthSamples: 0 }] }, trackWavs: [t1], hiddenPregapWav: hidden })
    assert.equal(res.ok, true)
    const bin = await readFile(res.files!.bin)
    const i01 = res.layout!.tracks[0]!.index01
    assert.equal(i01, Math.ceil(sec(3) / CD_FRAME_SAMPLES) * CD_FRAME_SAMPLES)
    assert.equal(bin.readInt16LE(0), 77)
    assert.equal(bin.readInt16LE((sec(3) - 1) * 4), 77)
    assert.equal(bin.readInt16LE(i01 * 4), 1000)
    assert.match(await readFile(res.files!.cue, 'utf8'), /INDEX 00 00:00:00\r\n {4}INDEX 01 00:03:00/)
    assert.equal((await verifyCdImage(res.files!.cue)).ok, true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('refusals write nothing: wrong source format, bad name, track count mismatch; verifier refuses paths in FILE', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-cd-'))
  try {
    const w48 = await wav(dir, 'w48.wav', 48000 * 5, () => 1, 48000)
    const w24 = await wav(dir, 'w24.wav', sec(5), () => 1, 44100, 24)
    const album: CdAlbum = { title: 'X', tracks: [{ title: 'a', lengthSamples: 0 }, { title: 'b', lengthSamples: 0 }] }
    const r = await writeCdImage({ outDir: dir, baseName: 'X', album, trackWavs: [w48, w24] })
    assert.equal(r.ok, false)
    assert.deepEqual(r.issues.map((i) => [i.code, i.track]), [['format', 1], ['format', 2]])
    assert.equal((await writeCdImage({ outDir: dir, baseName: '..\\X', album, trackWavs: [w48, w24] })).issues[0]!.code, 'name')
    assert.equal((await writeCdImage({ outDir: dir, baseName: 'X', album, trackWavs: [w48] })).issues[0]!.code, 'sources')
    assert.deepEqual((await readdir(dir)).sort(), ['w24.wav', 'w48.wav'])
    const cuePath = path.join(dir, 'evil.cue')
    await writeFile(cuePath, 'FILE "..\\other.bin" BINARY\r\n  TRACK 01 AUDIO\r\n    INDEX 01 00:00:00\r\n')
    const v = await verifyCdImage(cuePath)
    assert.equal(v.ok, false)
    assert.deepEqual(v.problems, ['The CUE sheet does not name an image file beside it.'])
    assert.equal((await stat(w48)).isFile(), true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
