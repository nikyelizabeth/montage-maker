// Minimal ISO-BMFF demux for single-track avc1/avcC MP4 (our WebCodecs exports and typical short clips).
// Licence: original Mirage code. Not a full MP4 parser — complex/fragmented files fall back to HTMLVideoElement.
export interface AvcSample {
  /** Annex-B or length-prefixed NALs as stored in mdat (length-prefixed for avc1). */
  data: Uint8Array
  /** Presentation timestamp in microseconds. */
  timestampUs: number
  /** Sample duration in microseconds. */
  durationUs: number
  isKey: boolean
}

export interface AvcTrack {
  codec: string
  /** avcC box payload (configuration record) for VideoDecoder.description. */
  description: Uint8Array
  width: number
  height: number
  timescale: number
  samples: AvcSample[]
  durationUs: number
}

function u32(v: DataView, o: number): number {
  return v.getUint32(o)
}
function u16(v: DataView, o: number): number {
  return v.getUint16(o)
}
function fourcc(v: DataView, o: number): string {
  return String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))
}

interface Box {
  type: string
  start: number
  size: number
  header: number
}

function* boxes(buf: Uint8Array, from: number, to: number): Generator<Box> {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  let o = from
  while (o + 8 <= to) {
    let size = u32(v, o)
    const type = fourcc(v, o + 4)
    let header = 8
    if (size === 1) {
      if (o + 16 > to) break
      // large size — treat as 32-bit for prototype (files under 4 GiB)
      size = u32(v, o + 12)
      header = 16
    } else if (size === 0) size = to - o
    if (size < header || o + size > to) break
    yield { type, start: o, size, header }
    o += size
  }
}

function findBox(buf: Uint8Array, from: number, to: number, type: string): Box | null {
  for (const b of boxes(buf, from, to)) if (b.type === type) return b
  return null
}

function findPath(buf: Uint8Array, from: number, to: number, path: string[]): Box | null {
  let f = from
  let t = to
  let last: Box | null = null
  for (const name of path) {
    last = findBox(buf, f, t, name)
    if (!last) return null
    f = last.start + last.header
    t = last.start + last.size
  }
  return last
}

function codecFromAvcC(avcC: Uint8Array): string {
  // avcC: configurationVersion, AVCProfileIndication, profile_compatibility, AVCLevelIndication
  if (avcC.length < 4) return 'avc1.42001E'
  const profile = avcC[1]
  const compat = avcC[2]
  const level = avcC[3]
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  return `avc1.${hex(profile)}${hex(compat)}${hex(level)}`
}

/** Demux a progressive avc1 MP4. Throws if no usable video track. */
export function demuxAvcMp4(buf: Uint8Array): AvcTrack {
  const moov = findBox(buf, 0, buf.length, 'moov')
  if (!moov) throw new Error('MP4: no moov')
  const moovEnd = moov.start + moov.size
  const moovBody = moov.start + moov.header

  let track: AvcTrack | null = null
  for (const trak of boxes(buf, moovBody, moovEnd)) {
    if (trak.type !== 'trak') continue
    const trakBody = trak.start + trak.header
    const trakEnd = trak.start + trak.size
    const stsd = findPath(buf, trakBody, trakEnd, ['mdia', 'minf', 'stbl', 'stsd'])
    if (!stsd) continue
    const stsdBody = stsd.start + stsd.header
    // stsd: version/flags (4) + entry_count (4) + sample entries
    if (stsdBody + 8 > stsd.start + stsd.size) continue
    const entryCount = u32(new DataView(buf.buffer, buf.byteOffset, buf.byteLength), stsdBody + 4)
    if (entryCount < 1) continue
    const entry = stsdBody + 8
    const entryType = fourcc(new DataView(buf.buffer, buf.byteOffset, buf.byteLength), entry + 4)
    if (entryType !== 'avc1' && entryType !== 'avc3') continue

    const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
    // avc1 box: header(8) + SampleEntry(8) + VisualSampleEntry fixed fields(70) → extensions (avcC) at +86
    const width = u16(v, entry + 32)
    const height = u16(v, entry + 34)
    const visualEnd = entry + 86
    const entryEnd = entry + u32(v, entry)
    let avcC: Uint8Array | null = null
    for (const child of boxes(buf, visualEnd, entryEnd)) {
      if (child.type === 'avcC') {
        avcC = buf.subarray(child.start + child.header, child.start + child.size)
        break
      }
    }
    if (!avcC) continue

    const mdhd = findPath(buf, trakBody, trakEnd, ['mdia', 'mdhd'])
    if (!mdhd) continue
    const mdhdBody = mdhd.start + mdhd.header
    const version = buf[mdhdBody]
    const timescale = version === 1 ? u32(v, mdhdBody + 20) : u32(v, mdhdBody + 12)

    const stbl = findPath(buf, trakBody, trakEnd, ['mdia', 'minf', 'stbl'])
    if (!stbl) continue
    const stblBody = stbl.start + stbl.header
    const stblEnd = stbl.start + stbl.size

    const stsz = findBox(buf, stblBody, stblEnd, 'stsz')
    const stco = findBox(buf, stblBody, stblEnd, 'stco') || findBox(buf, stblBody, stblEnd, 'co64')
    const stsc = findBox(buf, stblBody, stblEnd, 'stsc')
    const stts = findBox(buf, stblBody, stblEnd, 'stts')
    const stss = findBox(buf, stblBody, stblEnd, 'stss')
    if (!stsz || !stco || !stsc || !stts) continue

    const sizes: number[] = []
    {
      const b = stsz.start + stsz.header
      const sampleSize = u32(v, b + 4)
      const count = u32(v, b + 8)
      if (sampleSize !== 0) {
        for (let i = 0; i < count; i++) sizes.push(sampleSize)
      } else {
        for (let i = 0; i < count; i++) sizes.push(u32(v, b + 12 + i * 4))
      }
    }

    const chunkOffsets: number[] = []
    {
      const b = stco.start + stco.header
      const count = u32(v, b + 4)
      if (stco.type === 'co64') {
        for (let i = 0; i < count; i++) chunkOffsets.push(u32(v, b + 8 + i * 8 + 4)) // low 32 of 64
      } else {
        for (let i = 0; i < count; i++) chunkOffsets.push(u32(v, b + 8 + i * 4))
      }
    }

    // stsc: first_chunk, samples_per_chunk, sample_description_index
    const stscEntries: { first: number; perChunk: number }[] = []
    {
      const b = stsc.start + stsc.header
      const count = u32(v, b + 4)
      for (let i = 0; i < count; i++) {
        stscEntries.push({ first: u32(v, b + 8 + i * 12), perChunk: u32(v, b + 12 + i * 12) })
      }
    }

    const sampleOffsets: number[] = []
    {
      let sample = 0
      for (let ci = 0; ci < chunkOffsets.length; ci++) {
        const chunkIndex = ci + 1
        let per = stscEntries[0]?.perChunk ?? 1
        for (let e = 0; e < stscEntries.length; e++) {
          if (stscEntries[e].first <= chunkIndex) per = stscEntries[e].perChunk
        }
        let off = chunkOffsets[ci]
        for (let s = 0; s < per && sample < sizes.length; s++) {
          sampleOffsets.push(off)
          off += sizes[sample]
          sample++
        }
      }
    }

    // stts → duration per sample (in timescale units)
    const durations: number[] = []
    {
      const b = stts.start + stts.header
      const count = u32(v, b + 4)
      for (let i = 0; i < count; i++) {
        const n = u32(v, b + 8 + i * 8)
        const d = u32(v, b + 12 + i * 8)
        for (let k = 0; k < n; k++) durations.push(d)
      }
    }

    const keySet = new Set<number>()
    if (stss) {
      const b = stss.start + stss.header
      const count = u32(v, b + 4)
      for (let i = 0; i < count; i++) keySet.add(u32(v, b + 8 + i * 4)) // 1-based
    } else {
      for (let i = 1; i <= sizes.length; i++) keySet.add(i)
    }

    const samples: AvcSample[] = []
    let dts = 0
    for (let i = 0; i < sizes.length; i++) {
      const dur = durations[i] ?? durations[durations.length - 1] ?? Math.round(timescale / 30)
      const data = buf.subarray(sampleOffsets[i], sampleOffsets[i] + sizes[i])
      samples.push({
        data,
        timestampUs: Math.round((dts * 1_000_000) / timescale),
        durationUs: Math.round((dur * 1_000_000) / timescale),
        isKey: keySet.has(i + 1),
      })
      dts += dur
    }

    const durationUs = samples.length
      ? samples[samples.length - 1].timestampUs + samples[samples.length - 1].durationUs
      : 0
    track = {
      codec: codecFromAvcC(avcC),
      description: avcC,
      width,
      height,
      timescale,
      samples,
      durationUs,
    }
    break
  }

  if (!track || !track.samples.length) throw new Error('MP4: no avc1 samples')
  return track
}
