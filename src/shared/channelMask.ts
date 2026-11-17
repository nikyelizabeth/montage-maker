/**
 * Multichannel WAV export (R12b): channel masks, channel order, layout metadata and RF64. Pure; no Node or Electron imports.
 *
 * - Speaker layouts whose every role has a WAVEFORMATEXTENSIBLE speaker position are written with that mask, and the channels are
 *   put in the order the mask requires (ascending bit order). Our 7.1 order (L R C LFE Lss Rss Lrs Rrs) becomes the file order
 *   L R C LFE Lrs Rrs Lss Rss, because the back pair (bits 0x10/0x20) comes before the side pair (0x200/0x400).
 * - A layout with a role that has no WAVEFORMATEXTENSIBLE position (wide, extra surround, top middle, top side) and every
 *   discrete layout is written with mask 0 (no speaker assignment) in its own channel order; the layout chunk names each channel.
 * - Mono and stereo files with no RF64 need are written by `wavHeader` exactly as before (byte-identical), with no layout chunk.
 * - RF64 (EBU Tech 3306) is used only when the file would pass the 4 GB RIFF limit: `RF64` + `ds64` chunk with 64-bit sizes,
 *   32-bit size fields set to 0xFFFFFFFF.
 *
 * Layout chunk (id `mmcl`, UTF-8 JSON, even-padded), read by `parseLayoutChunk`:
 *   { "schema": "montage-mirage.channel-layout", "version": 1, "layout": "<id>", "mask": <number>,
 *     "channels": ["L", "R", ...]        // file order; a role name, or "D<n>" for discrete channel n (0-based)
 *     "objects": [...]                   // RESERVED for object-based audio (positions over time per object). Never written
 *   }                                    // today and there is no authoring UI; readers ignore it and every other unknown key.
 * Other readers ignore the chunk (RIFF readers skip unknown chunks).
 */
import { MAX_WAV_DATA_BYTES, wavDataBytes, wavHeader, type RenderBitDepth } from './audioRender'
import { SPEAKER_ROLES, type Layout, type SpeakerRole } from './music/channelLayout'
import { busFormatLayout, type BusFormatId } from './music/busFormat'

/** WAVEFORMATEXTENSIBLE speaker position bits (ksmedia.h) for the roles that have one. */
export const WAV_SPEAKER_BITS: Readonly<Partial<Record<SpeakerRole, number>>> = {
  L: 0x1, R: 0x2, C: 0x4, LFE: 0x8,
  Lrs: 0x10, Rrs: 0x20, // back left / right
  Ls: 0x200, Rs: 0x400, Lss: 0x200, Rss: 0x400, // side left / right (5.1 surrounds are sides, as in the usual 5.1 mask 0x60F)
  Ltf: 0x1000, Rtf: 0x4000, // top front left / right
  Ltb: 0x8000, Rtb: 0x20000 // top back left / right
}

/** How a render's channels land in the file. */
export interface WavChannelPlan {
  /** Layout id written in the layout chunk ('2.0', '5.1', 'lcr', 'discrete-6', ...). */
  layout: string
  /** dwChannelMask; 0 = no speaker assignment. */
  mask: number
  /** File channel k holds render channel order[k]. */
  order: number[]
  /** File order: role name, or "D<n>" for a discrete channel. */
  channels: string[]
}

const isIdentity = (order: readonly number[]): boolean => order.every((v, i) => v === i)

/** The plan for a layout (see the module comment for the mask and order rules). */
export function wavChannelPlan(layout: Layout): WavChannelPlan {
  if (layout.kind === 'discrete') {
    const order = Array.from({ length: layout.count }, (_, i) => i)
    return { layout: layout.id, mask: 0, order, channels: order.map((i) => `D${i}`) }
  }
  const names = layout.channels.map((c) => (c.kind === 'speaker' ? c.role : `D${c.index}`))
  const bits = layout.channels.map((c) => (c.kind === 'speaker' ? WAV_SPEAKER_BITS[c.role] : undefined))
  const allNamed = bits.every((b): b is number => b !== undefined) && new Set(bits).size === bits.length
  if (!allNamed) {
    const order = names.map((_, i) => i)
    return { layout: layout.id, mask: 0, order, channels: names }
  }
  const order = names.map((_, i) => i).sort((a, b) => bits[a]! - bits[b]!)
  return { layout: layout.id, mask: bits.reduce((m, b) => m | b, 0), order, channels: order.map((i) => names[i]!) }
}

/**
 * The plan for `channels` render channels. 1 = mono (C), 2 = stereo; otherwise the master format when its channel count matches
 * (the engine renders in the format's channel order), else discrete channels with no speaker assignment.
 */
export function wavChannelPlanFor(channels: number, format?: BusFormatId): WavChannelPlan {
  if (!Number.isInteger(channels) || channels < 1 || channels > 64) throw new Error('bad channel count')
  if (channels === 1) return wavChannelPlan(busFormatLayout('mono'))
  if (channels === 2) return wavChannelPlan(busFormatLayout('2.0'))
  if (format) {
    const l = busFormatLayout(format)
    if (l.channels.length === channels) return wavChannelPlan(l)
  }
  return wavChannelPlan({ kind: 'discrete', id: `discrete-${channels}`, name: `${channels} channels`, count: channels })
}

/**
 * Reorders whole interleaved frames into the plan's file order. Returns `buf` itself when the order is the identity (mono, stereo,
 * 5.1, LCR, discrete). `buf` must hold whole frames.
 */
export function reorderInterleaved(buf: Uint8Array, order: readonly number[], bytesPerSample: number): Uint8Array {
  if (isIdentity(order)) return buf
  const frameBytes = order.length * bytesPerSample
  if (buf.length % frameBytes !== 0) throw new Error('partial frame')
  const out = new Uint8Array(buf.length)
  for (let f = 0; f < buf.length; f += frameBytes) {
    for (let k = 0; k < order.length; k++) out.set(buf.subarray(f + order[k]! * bytesPerSample, f + (order[k]! + 1) * bytesPerSample), f + k * bytesPerSample)
  }
  return out
}

export const LAYOUT_CHUNK_ID = 'mmcl'
export const LAYOUT_SCHEMA = 'montage-mirage.channel-layout'

/** The `mmcl` chunk (header + JSON + pad byte). `objects` is reserved and never written. */
export function layoutChunk(plan: WavChannelPlan): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify({ schema: LAYOUT_SCHEMA, version: 1, layout: plan.layout, mask: plan.mask, channels: plan.channels }))
  const out = new Uint8Array(8 + json.length + (json.length & 1))
  for (let i = 0; i < 4; i++) out[i] = LAYOUT_CHUNK_ID.charCodeAt(i)
  new DataView(out.buffer).setUint32(4, json.length, true)
  out.set(json, 8)
  return out
}

export interface LayoutChunkMeta { version: number; layout: string; mask: number; channels: string[] }

const CHANNEL_NAME = new RegExp(`^(${SPEAKER_ROLES.join('|')}|D\\d{1,5})$`)

/**
 * Reads a layout chunk body (the JSON, without the 8-byte chunk header). Null when it is not ours or is malformed. Unknown keys
 * (the reserved `objects` and anything a later version adds) are ignored; a later `version` is read for the fields known here.
 */
export function parseLayoutChunk(body: Uint8Array): LayoutChunkMeta | null {
  if (body.length > 65536) return null
  let v: unknown
  try {
    v = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body).replace(/\0+$/, ''))
  } catch {
    return null
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  if (o['schema'] !== LAYOUT_SCHEMA || !Number.isInteger(o['version']) || (o['version'] as number) < 1) return null
  const layout = o['layout']
  const mask = o['mask']
  const ch = o['channels']
  if (typeof layout !== 'string' || !layout || layout.length > 64) return null
  if (!Number.isInteger(mask) || (mask as number) < 0 || (mask as number) > 0x3ffff) return null
  if (!Array.isArray(ch) || ch.length < 1 || ch.length > 64 || !ch.every((c) => typeof c === 'string' && CHANNEL_NAME.test(c))) return null
  return { version: o['version'] as number, layout, mask: mask as number, channels: ch as string[] }
}

/** Largest data size an RF64 export accepts (1 TiB; far beyond any render, keeps every size a safe integer). */
export const MAX_RF64_DATA_BYTES = 2 ** 40

/** Why this render cannot be written as a WAV export (RF64 past 4 GB), or null. */
export function exportWavSizeProblem(frames: number, channels: number, bitDepth: RenderBitDepth): string | null {
  return wavDataBytes(frames, channels, bitDepth) > MAX_RF64_DATA_BYTES ? 'That is longer than a WAV file can hold. Render a shorter part.' : null
}

/** True when the export needs RF64 (the same 4 GB margin `wavSizeProblem` keeps for classic RIFF). */
export const needsRf64 = (frames: number, channels: number, bitDepth: RenderBitDepth): boolean => wavDataBytes(frames, channels, bitDepth) > MAX_WAV_DATA_BYTES

/** Bytes 4..15 of the KSDATAFORMAT_SUBTYPE_PCM / _IEEE_FLOAT GUIDs (xxxxxxxx-0000-0010-8000-00aa00389b71, little-endian fields). */
const GUID_TAIL = [0x00, 0x00, 0x10, 0x00, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]

/**
 * Header of an exported WAV. Mono/stereo without RF64: exactly `wavHeader`. Otherwise WAVE_FORMAT_EXTENSIBLE (fmt 40 bytes:
 * valid bits = bit depth, the plan's mask, PCM or IEEE-float sub-format), a `fact` chunk, the INFO chunk, the layout chunk, then
 * `data`; as RF64 with a `ds64` chunk when needed. The caller writes the samples in `plan.order` (see `reorderInterleaved`).
 * `forceRf64` writes RF64 for a small file too (tests check that readers accept the layout without a 4 GB render).
 */
export function exportWavHeader(plan: WavChannelPlan, sampleRate: number, bitDepth: RenderBitDepth, frames: number, info?: Uint8Array | null, forceRf64 = false): Uint8Array {
  const channels = plan.order.length
  const rf64 = forceRf64 || needsRf64(frames, channels, bitDepth)
  const plain = channels <= 2 && isIdentity(plan.order) && plan.mask === (channels === 1 ? 0x4 : 0x3)
  if (plain && !rf64) return wavHeader(channels, sampleRate, bitDepth, frames, info)
  const data = wavDataBytes(frames, channels, bitDepth)
  const layout = layoutChunk(plan)
  const infoLen = info?.length ?? 0
  const total = 12 + (rf64 ? 8 + 28 : 0) + (8 + 40) + 12 + infoLen + layout.length + 8
  const out = new Uint8Array(total)
  const dv = new DataView(out.buffer)
  const tag = (at: number, s: string): void => {
    for (let i = 0; i < 4; i++) out[at + i] = s.charCodeAt(i)
  }
  const u64 = (at: number, n: number): void => dv.setBigUint64(at, BigInt(n), true)
  const riffSize = total - 8 + data
  tag(0, rf64 ? 'RF64' : 'RIFF')
  dv.setUint32(4, rf64 ? 0xffffffff : riffSize, true)
  tag(8, 'WAVE')
  let p = 12
  if (rf64) {
    tag(p, 'ds64')
    dv.setUint32(p + 4, 28, true)
    u64(p + 8, riffSize)
    u64(p + 16, data)
    u64(p + 24, frames)
    dv.setUint32(p + 32, 0, true) // no table entries
    p += 36
  }
  tag(p, 'fmt ')
  dv.setUint32(p + 4, 40, true)
  dv.setUint16(p + 8, 0xfffe, true)
  dv.setUint16(p + 10, channels, true)
  dv.setUint32(p + 12, sampleRate, true)
  const block = channels * (bitDepth / 8)
  dv.setUint32(p + 16, sampleRate * block, true)
  dv.setUint16(p + 20, block, true)
  dv.setUint16(p + 22, bitDepth, true)
  dv.setUint16(p + 24, 22, true) // cbSize
  dv.setUint16(p + 26, bitDepth, true) // valid bits
  dv.setUint32(p + 28, plan.mask, true)
  dv.setUint32(p + 32, bitDepth === 32 ? 3 : 1, true) // sub-format GUID: IEEE float or PCM
  out.set(GUID_TAIL, p + 36)
  p += 48
  tag(p, 'fact')
  dv.setUint32(p + 4, 4, true)
  dv.setUint32(p + 8, rf64 || frames > 0xffffffff ? 0xffffffff : frames, true)
  p += 12
  if (info) {
    out.set(info, p)
    p += info.length
  }
  out.set(layout, p)
  p += layout.length
  tag(p, 'data')
  dv.setUint32(p + 4, rf64 ? 0xffffffff : data, true)
  return out
}
