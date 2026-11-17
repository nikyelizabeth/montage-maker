/**
 * CD master delivery writer and verifier (main process, Node I/O; never on the audio thread).
 *
 * Writes the licence-free delivery of a sequenced album: `<base>.bin` (raw little-endian 16-bit stereo 44.1 kHz,
 * whole 2352-byte sectors), `<base>.cue` (BINARY), `<base>.pq.txt` (PQ sheet) and `<base>.md5` (md5sum format for
 * the BIN and CUE). The DDP 2.0 folder itself is deferred until the specification's licence is decided (see
 * src/shared/music/cdMaster.ts); this module is where that writer would sit, reusing the same layout and segments.
 *
 * Sources are 44.1 kHz / 16-bit / stereo PCM WAV files, one per track (already rendered with dither). The BIN is
 * streamed in bounded chunks (no whole-album buffer), written as `.part` and renamed only after it is complete.
 */
import { createHash } from 'node:crypto'
import { existsSync, promises as fs } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import {
  CD_CHANNELS,
  CD_SECTOR_BYTES,
  type CdAlbum,
  type CdIssue,
  type CdLayout,
  type CdSourceFormat,
  cdImageSegments,
  checkRedBook,
  cueSheet,
  layoutCdAlbum,
  mixCrossfade,
  parseCueSheet,
  pqSheet
} from '../shared/music/cdMaster'
import type { FileHandle } from 'node:fs/promises'

const BYTES_PER_SAMPLE = CD_CHANNELS * 2
/** Samples per streamed chunk: 64 CD frames (~0.85 s, 150 KB). */
const CHUNK_SAMPLES = 588 * 64

export interface CdWavSource extends CdSourceFormat { path: string; dataStart: number; samples: number }

/** Reads a PCM WAV head (plain or extensible fmt): format, data offset and length in sample frames. */
export async function readCdSourceWav(path: string): Promise<CdWavSource> {
  const fh = await fs.open(path, 'r')
  try {
    const head = Buffer.alloc(8192)
    const { bytesRead } = await fh.read(head, 0, head.length, 0)
    const b = head.subarray(0, bytesRead)
    if (b.length < 12 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`${basename(path)} is not a WAV file.`)
    let at = 12
    let fmt: { tag: number; channels: number; rate: number; bits: number } | null = null
    while (at + 8 <= b.length) {
      const id = b.toString('latin1', at, at + 4)
      const size = b.readUInt32LE(at + 4)
      if (id === 'fmt ' && at + 24 <= b.length) {
        fmt = { tag: b.readUInt16LE(at + 8), channels: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) }
      } else if (id === 'data') {
        if (!fmt || (fmt.tag !== 1 && fmt.tag !== 0xfffe)) throw new Error(`${basename(path)} is not PCM audio.`)
        const stat = await fh.stat()
        const bytes = Math.min(size, stat.size - (at + 8))
        const frame = fmt.channels * (fmt.bits / 8)
        return { path, dataStart: at + 8, samples: frame > 0 ? Math.floor(bytes / frame) : 0, sampleRate: fmt.rate, channels: fmt.channels, bits: fmt.bits }
      }
      at += 8 + size + (size & 1)
    }
    throw new Error(`${basename(path)} has no audio data near its start.`)
  } finally {
    await fh.close()
  }
}

export interface CdImageRequest {
  outDir: string
  /** File base name without extension; no path separators. */
  baseName: string
  album: CdAlbum
  /** One 44.1 kHz/16-bit/stereo WAV per album track, in order. */
  trackWavs: string[]
  hiddenPregapWav?: string
}

export interface CdImageResult {
  ok: boolean
  issues: CdIssue[]
  layout?: CdLayout
  files?: { bin: string; cue: string; pq: string; md5: string }
  binMd5?: string
}

export const cdBaseNameProblem = (name: string): string | null =>
  !name || /[\\/:*?"<>|\x00-\x1f]/.test(name) || name.startsWith('.') || name.length > 120 ? 'That file name is not valid.' : null

/**
 * Checks (Red Book + source formats), then writes BIN/CUE/PQ/MD5. Any error-level issue writes nothing. The album's
 * track lengths are taken from the source files (the given `lengthSamples` are replaced).
 */
export async function writeCdImage(req: CdImageRequest): Promise<CdImageResult> {
  const nameProblem = cdBaseNameProblem(req.baseName)
  if (nameProblem) return { ok: false, issues: [{ level: 'error', code: 'name', message: nameProblem }] }
  if (req.trackWavs.length !== req.album.tracks.length) return { ok: false, issues: [{ level: 'error', code: 'sources', message: 'Every track needs one rendered file.' }] }
  const sources = await Promise.all(req.trackWavs.map(readCdSourceWav))
  const hidden = req.hiddenPregapWav ? await readCdSourceWav(req.hiddenPregapWav) : null
  const album: CdAlbum = {
    ...req.album,
    hiddenPregapSamples: hidden?.samples ?? 0,
    tracks: req.album.tracks.map((t, i) => ({ ...t, lengthSamples: sources[i]!.samples }))
  }
  const issues = checkRedBook(album, [...sources])
  if (hidden && (hidden.sampleRate !== 44100 || hidden.bits !== 16 || hidden.channels !== 2)) {
    issues.push({ level: 'error', code: 'format', message: 'The hidden pregap audio must be 44.1 kHz, 16-bit stereo.' })
  }
  if (issues.some((x) => x.level === 'error')) return { ok: false, issues }
  const layout = layoutCdAlbum(album)
  const files = {
    bin: join(req.outDir, `${req.baseName}.bin`),
    cue: join(req.outDir, `${req.baseName}.cue`),
    pq: join(req.outDir, `${req.baseName}.pq.txt`),
    md5: join(req.outDir, `${req.baseName}.md5`)
  }
  // Never replace an earlier image (the default name is "Album"): refuse when any target exists; the user picks another
  // name or folder. Refusing (not a generated name) keeps the CUE's FILE line and the MD5 list matching what the user chose.
  const part = `${files.bin}.part`
  const taken = [...Object.values(files), part].filter((f) => existsSync(f))
  if (taken.length) {
    return { ok: false, issues: [...issues, { level: 'error', code: 'exists', message: `This folder already has an image named "${req.baseName}" (${taken.map((f) => basename(f)).join(', ')}). Choose another name or folder.` }] }
  }
  const srcOf = (s: number): CdWavSource => (s < 0 ? hidden! : sources[s]!)
  const handles = new Map<string, FileHandle>()
  const out = await fs.open(part, 'wx')
  const hash = createHash('md5')
  try {
    const read = async (src: CdWavSource, from: number, samples: number): Promise<Int16Array> => {
      let fh = handles.get(src.path)
      if (!fh) { fh = await fs.open(src.path, 'r'); handles.set(src.path, fh) }
      const buf = Buffer.alloc(samples * BYTES_PER_SAMPLE)
      // Reads past the end of a short source leave zeros (silence).
      if (from < src.samples) await fh.read(buf, 0, Math.min(samples, src.samples - from) * BYTES_PER_SAMPLE, src.dataStart + from * BYTES_PER_SAMPLE)
      return new Int16Array(buf.buffer, buf.byteOffset, samples * CD_CHANNELS)
    }
    const write = async (pcm: Int16Array): Promise<void> => {
      const bytes = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)
      hash.update(bytes)
      await out.write(bytes)
    }
    for (const seg of cdImageSegments(layout)) {
      for (let done = 0; done < seg.samples; done += CHUNK_SAMPLES) {
        const n = Math.min(CHUNK_SAMPLES, seg.samples - done)
        if (seg.kind === 'silence') await write(new Int16Array(n * CD_CHANNELS))
        else if (seg.kind === 'audio') await write(await read(srcOf(seg.source), seg.from + done, n))
        else {
          const a = await read(srcOf(seg.a), seg.aFrom + done, n)
          const b = await read(srcOf(seg.b), seg.bFrom + done, n)
          await write(mixCrossfade(a, b, seg.fadeAt + done, seg.fadeLength))
        }
      }
    }
  } catch (e) {
    await out.close().catch(() => undefined)
    await fs.rm(part, { force: true })
    throw e
  } finally {
    for (const fh of handles.values()) await fh.close().catch(() => undefined)
  }
  await out.close()
  // rename replaces silently on Windows: re-check, since the write above can take minutes.
  if (existsSync(files.bin)) {
    await fs.rm(part, { force: true })
    throw new Error(`${basename(files.bin)} appeared while the image was being written; nothing was replaced.`)
  }
  await fs.rename(part, files.bin)
  const cue = cueSheet(album, layout, basename(files.bin), 'BINARY')
  await fs.writeFile(files.cue, cue, { encoding: 'utf8', flag: 'wx' })
  await fs.writeFile(files.pq, pqSheet(album, layout), { encoding: 'utf8', flag: 'wx' })
  const binMd5 = hash.digest('hex')
  const cueMd5 = createHash('md5').update(cue, 'utf8').digest('hex')
  await fs.writeFile(files.md5, `${binMd5} *${basename(files.bin)}\r\n${cueMd5} *${basename(files.cue)}\r\n`, { encoding: 'utf8', flag: 'wx' })
  return { ok: true, issues, layout, files, binMd5 }
}

export interface CdVerifyResult {
  ok: boolean
  problems: string[]
  tracks: number
  totalFrames: number
  /** Files whose MD5 matched the `.md5` list (empty when there is no list). */
  checked: string[]
}

async function md5File(path: string): Promise<string> {
  const fh = await fs.open(path, 'r')
  const hash = createHash('md5')
  try {
    const buf = Buffer.alloc(1 << 20)
    for (let pos = 0; ; ) {
      const { bytesRead } = await fh.read(buf, 0, buf.length, pos)
      if (bytesRead === 0) break
      hash.update(buf.subarray(0, bytesRead))
      pos += bytesRead
    }
  } finally {
    await fh.close()
  }
  return hash.digest('hex')
}

/**
 * Re-opens a written image from its CUE: the BIN must sit beside it (the FILE name may not hold a path), be whole
 * sectors, hold every index in increasing order with tracks >= 4 s, and match the MD5 list when one is present.
 */
export async function verifyCdImage(cuePath: string): Promise<CdVerifyResult> {
  const problems: string[] = []
  const cueText = await fs.readFile(cuePath, 'utf8')
  const cue = parseCueSheet(cueText)
  const res: CdVerifyResult = { ok: false, problems, tracks: cue.tracks.length, totalFrames: 0, checked: [] }
  if (!cue.file || /[\\/]/.test(cue.file) || cue.file.startsWith('.')) { problems.push('The CUE sheet does not name an image file beside it.'); return res }
  if (cue.fileType !== 'BINARY') problems.push(`The image type is ${cue.fileType ?? 'missing'}, not BINARY.`)
  const binPath = join(dirname(cuePath), cue.file)
  let size: number
  try { size = (await fs.stat(binPath)).size } catch { problems.push(`${cue.file} is missing.`); return res }
  if (size % CD_SECTOR_BYTES !== 0) problems.push(`${cue.file} is not a whole number of CD sectors.`)
  res.totalFrames = Math.floor(size / CD_SECTOR_BYTES)
  if (cue.tracks.length === 0 || cue.tracks.length > 99) problems.push('The CUE sheet must list 1 to 99 tracks.')
  let last = -1
  cue.tracks.forEach((t, i) => {
    if (t.number !== i + 1) problems.push(`Track ${i + 1} is numbered ${t.number}.`)
    if (t.index01 < 0) problems.push(`Track ${i + 1} has no INDEX 01.`)
    const first = t.index00 ?? t.index01
    if (first <= last || (t.index00 !== null && t.index00 >= t.index01)) problems.push(`Track ${i + 1}'s index marks are out of order.`)
    const end = cue.tracks[i + 1] ? (cue.tracks[i + 1]!.index00 ?? cue.tracks[i + 1]!.index01) : res.totalFrames
    if (t.index01 >= 0 && end - t.index01 < 300) problems.push(`Track ${i + 1} is shorter than 4 seconds.`)
    last = t.index01
  })
  if (last >= res.totalFrames) problems.push('An index mark lies past the end of the image.')
  const md5Path = join(dirname(cuePath), `${basename(cuePath).replace(/\.cue$/i, '')}.md5`)
  const list = await fs.readFile(md5Path, 'utf8').catch(() => null)
  if (list !== null) {
    for (const line of list.split(/\r?\n/)) {
      const m = /^([0-9a-f]{32}) \*?(.+)$/i.exec(line.trim())
      if (!m) continue
      const name = m[2]!
      if (/[\\/]/.test(name)) { problems.push(`The checksum list names ${name} outside the folder.`); continue }
      const actual = await md5File(join(dirname(cuePath), name)).catch(() => null)
      if (actual === null) problems.push(`${name} is missing.`)
      else if (actual !== m[1]!.toLowerCase()) problems.push(`${name} does not match its checksum.`)
      else res.checked.push(name)
    }
  }
  res.ok = problems.length === 0
  return res
}
