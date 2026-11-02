// HDR input handling (plan: docs/spec/2026-11-01-hdr-plan.md §1-§3). Pure helpers: detection from
// FFprobe output, the tone-mapping filter chain to SDR BT.709, and cache-key suffixes.

import type { ColorInfo, Transfer } from '../shared/color'

import { COLOR_VERSION } from '../shared/color'

export { COLOR_VERSION }
export type { ColorInfo, Transfer }

/** Bump when the tone-mapping chain changes, so cached results of the old chain aren't reused. */
export const TONEMAP_VERSION = 1

/** Stream fields FFprobe reports (all optional: files are often partly tagged). */
export interface ProbeStream {
  pix_fmt?: string
  color_range?: string
  color_space?: string
  color_transfer?: string
  color_primaries?: string
  codec_tag_string?: string
  bits_per_raw_sample?: string | number
}

export interface ProbeFrame {
  side_data_list?: Record<string, unknown>[]
}

const rational = (v: unknown): number | undefined => {
  if (typeof v === 'number') return isFinite(v) ? v : undefined
  if (typeof v !== 'string') return undefined
  const [a, b] = v.split('/')
  const n = b === undefined ? Number(a) : Number(a) / Number(b)
  return isFinite(n) ? n : undefined
}

function bitsOf(s: ProbeStream): number {
  const raw = Number(s.bits_per_raw_sample)
  if (raw > 0) return raw
  const m = /(\d\d)(le|be)?$/.exec(s.pix_fmt ?? '')
  return m ? Number(m[1]) : 8
}

/** Reads a video stream's colour description. `firstFrame`: its side data adds HDR10 metadata (PQ only). */
export function colorOf(stream: ProbeStream, firstFrame?: ProbeFrame): ColorInfo {
  const trc = stream.color_transfer
  const transfer: ColorInfo['transfer'] = trc === 'smpte2084' ? 'pq' : trc === 'arib-std-b67' ? 'hlg' : 'sdr'
  const tag = (stream.codec_tag_string ?? '').toLowerCase()
  const dv = tag === 'dvh1' || tag === 'dvhe'
  const info: ColorInfo = {
    transfer,
    wide: stream.color_primaries === 'bt2020',
    bits: bitsOf(stream),
    range: stream.color_range === 'pc' || stream.color_range === 'jpeg' ? 'pc' : 'tv'
  }
  if (dv) {
    info.dolbyVision = true
    // Profile 5 has no compatible base layer: it reads as untagged (never treated as HDR) and is flagged.
    if (transfer === 'sdr' && (!trc || trc === 'unknown' || trc === 'reserved')) info.dvNoBase = true
  }
  if (transfer === 'pq' && firstFrame?.side_data_list) {
    for (const d of firstFrame.side_data_list) {
      const type = String(d.side_data_type ?? '')
      if (/mastering display/i.test(type)) {
        const maxLum = rational(d.max_luminance)
        const minLum = rational(d.min_luminance)
        if (maxLum !== undefined && minLum !== undefined) info.mastering = { maxLum, minLum }
      } else if (/content light level/i.test(type)) {
        const cll = Number(d.max_content)
        if (cll > 0) info.maxCll = cll
      }
    }
  }
  return info
}

export const isHdr = (c: ColorInfo | undefined): boolean => !!c && c.transfer !== 'sdr'

/** HDR, or SDR in BT.2020 primaries: the source needs converting to SDR BT.709. */
export const needsConversion = (c: ColorInfo | undefined): boolean => !!c && (c.transfer !== 'sdr' || c.wide)

/** The HDR kind to show on an item (undefined for SDR). */
export const hdrKind = (c: ColorInfo | undefined): Transfer | undefined => (c && c.transfer !== 'sdr' ? c.transfer : undefined)

/** A video or GIF metadata entry recorded before colours were detected: probe the file again once. */
export const needsColorProbe = (e: { kind: string; failed?: boolean; colorV?: number }): boolean =>
  (e.kind === 'video' || e.kind === 'gif') && !e.failed && e.colorV !== COLOR_VERSION

/** The optional `MediaItem.hdr` badge field; absent for SDR. */
export const hdrField = (c: ColorInfo | undefined): { hdr?: Transfer } => {
  const hdr = hdrKind(c)
  return hdr ? { hdr } : {}
}

// Ends untagged, exactly like today's SDR segments (plan §7.2), so mixed stream-copied lanes join cleanly.
const UNTAG = 'setparams=color_primaries=unknown:color_trc=unknown:colorspace=unknown'

/**
 * Filter chain that turns a decoded frame of this source into SDR BT.709 4:2:0.
 * Empty for SDR sources: their graphs are unchanged.
 */
export function toSdr(c: ColorInfo | undefined): string {
  if (!c) return ''
  const rin = c.range
  if (c.transfer === 'sdr') {
    if (!c.wide) return ''
    return `zscale=pin=2020:min=2020_ncl:tin=709:rin=${rin}:p=709:m=709:t=709:r=tv,format=yuv420p,${UNTAG}`
  }
  const tin = c.transfer === 'pq' ? 'smpte2084' : 'arib-std-b67'
  return [
    `zscale=tin=${tin}:pin=2020:min=2020_ncl:rin=${rin}:t=linear:npl=203`,
    'format=gbrpf32le',
    'zscale=p=709',
    'tonemap=tonemap=mobius:desat=0',
    'zscale=t=709:m=709:r=tv',
    'format=yuv420p',
    UNTAG
  ].join(',')
}

/**
 * Shrinks a picture bigger than twice `w`×`h` (both sides) to the smallest size that is still at least
 * twice the target on both sides; smaller pictures pass unchanged. Run before `toSdr` (cost: plan A2).
 * Ends with a comma.
 */
export function shrinkForTonemap(w: number, h: number): string {
  const big = `gt(iw,${2 * w})*gt(ih,${2 * h})`
  return `scale=w='if(${big},${2 * w},iw)':h='if(${big},${2 * h},ih)':force_original_aspect_ratio=increase:force_divisible_by=2,`
}

/** `toSdr(c)` followed by a comma, or '' when the source needs no conversion (a prefix for a `-vf` chain). */
export const toSdrPrefix = (c: ColorInfo | undefined): string => (needsConversion(c) ? `${toSdr(c)},` : '')

/** Explicit colour tags for an encoder that keeps an HDR source's HDR (Split/Trim re-encode, plan §2.1). */
export function hdrTagArgs(c: ColorInfo): string[] {
  return ['-color_primaries', 'bt2020', '-color_trc', c.transfer === 'pq' ? 'smpte2084' : 'arib-std-b67', '-colorspace', 'bt2020nc', '-color_range', c.range]
}

/** `-x265-params` additions that carry an HDR source's colour description (and, for PQ, its HDR10 metadata). */
export function x265HdrParams(c: ColorInfo): string {
  const p = [`colorprim=bt2020`, `transfer=${c.transfer === 'pq' ? 'smpte2084' : 'arib-std-b67'}`, 'colormatrix=bt2020nc']
  if (c.transfer === 'pq') {
    p.push('hdr10=1', 'hdr10-opt=1', 'repeat-headers=1')
    if (c.mastering) {
      p.push(`master-display=G(8500,39850)B(6550,2300)R(35400,14600)WP(15635,16450)L(${Math.round(c.mastering.maxLum * 10000)},${Math.round(c.mastering.minLum * 10000)})`)
    }
    if (c.maxCll) p.push(`max-cll=${Math.round(c.maxCll)},${Math.min(Math.round(c.maxCll), 400)}`)
  }
  return p.join(':')
}

/** Segment cache key part; empty for plain SDR sources (their keys stay as they were). */
export function segmentKeyPart(c: ColorInfo | undefined): string {
  if (!needsConversion(c)) return ''
  return `tm:${TONEMAP_VERSION},${c!.transfer}${c!.wide ? ',w' : ''}`
}

/** Proxy / thumbnail cache key suffix; empty for plain SDR sources. */
export function previewKeySuffix(c: ColorInfo | undefined): string {
  return needsConversion(c) ? `|tm${TONEMAP_VERSION}` : ''
}
