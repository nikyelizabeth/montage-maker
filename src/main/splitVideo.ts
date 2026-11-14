// Split/Trim precise cuts of an HDR picture (plan docs/spec/2026-11-01-hdr-plan.md §2.1). Kept apart from
// split.ts so it can be tested without the encoder and render modules.

import type { EncodeArgs } from './encoders'
import { hdrTagArgs, x265HdrParams, type ColorInfo } from './hdr'
import type { SplitStream } from '../shared/split'

const withOption = (codec: string[], flag: string, value: string): string[] => {
  const i = codec.indexOf(flag)
  return i < 0 ? [...codec, flag, value] : codec.map((x, k) => (k === i + 1 ? value : x))
}

export type VideoEncode = EncodeArgs & { label: string; tonemap?: boolean }

/**
 * An HDR source stays HDR (10-bit, explicit tags, x265 HDR10 parameters) when the matched encoder can carry
 * it (HEVC, ProRes, VP9, 10-bit H.264); otherwise `tonemap` is set and the caller puts `toSdr` in the filter
 * chain. `plain` makes the encoder arguments for a stream as for an SDR source.
 */
export function matchHdr(st: SplitStream, color: ColorInfo, plain: (s: SplitStream) => EncodeArgs & { label: string }): VideoEncode {
  const ten = /10le$/.test(st.pixFmt ?? '')
  if (st.codec === 'hevc' || st.codec === 'prores' || st.codec === 'vp9' || (st.codec === 'h264' && ten)) {
    const a = plain(st.codec === 'hevc' || st.codec === 'h264' ? { ...st, pixFmt: ten ? st.pixFmt : 'yuv420p10le' } : st)
    // The Windows H.264 encoder (public-safe builds) writes 8-bit only, so HDR is tone-mapped instead of tagged.
    if (a.codec.includes('h264_mf')) return { ...plain(st), tonemap: true }
    let codec = a.codec
    if (st.codec === 'vp9') codec = withOption(withOption(codec, '-pix_fmt', 'yuv420p10le'), '-profile:v', '2')
    if (codec.includes('libx265')) codec = withOption(codec, '-x265-params', `${codec[codec.indexOf('-x265-params') + 1] ?? 'log-level=error'}:${x265HdrParams(color)}`)
    return { ...a, codec: [...codec, ...hdrTagArgs(color)] }
  }
  return { ...plain(st), tonemap: true }
}
