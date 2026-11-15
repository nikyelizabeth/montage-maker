/**
 * JPEG 2000 encode settings and DCI X'Y'Z' conversion (FEATURE-jpeg2000-and-cinema-delivery, owner 2026-11-09 15:00).
 *
 * Backend: FFmpeg's native `jpeg2000` encoder/decoder (in our self-built FFmpeg, LGPL code, no extra library). It was
 * picked over OpenJPEG (`libopenjpeg`, BSD-2) because it is already inside the build, its 5/3 output decodes bit-exact
 * (test/jpeg2000.test.ts), and it covers 8–16-bit RGB/YUV. OpenJPEG measured ~2.2x faster on 1080p (report) but would
 * add a library to the build; that is a follow-up for cinema delivery, not needed for masters.
 *
 * Pure data + functions: no Electron, Node or UI imports (Montage Runtime rule).
 */

/** `lossless` = reversible 5/3 wavelet (bit-exact); `visually-lossless` = irreversible 9/7 at a fixed high quality. */
export type J2kMode = 'lossless' | 'visually-lossless'
export type J2kDepth = 8 | 10 | 12 | 16
/** `rgb` keeps the source RGB; `xyz` converts Rec.709/sRGB to DCI X'Y'Z' (gamma 2.6, 48/52.37 normalisation), 12-bit. */
export type J2kColour = 'rgb' | 'xyz'
/** `sequence` = one file per frame; `mxf` = one MXF file (FFmpeg's generic MXF muxer, not an AS-DCP/IMF package). */
export type J2kWrapper = 'sequence' | 'mxf'
/** Sequence file type: `.jp2` has a JP2 header (colour box, opens in image apps); `.j2c` is the bare codestream. */
export type J2kFileType = 'jp2' | 'j2c'

export interface J2kOptions {
  mode: J2kMode
  depth: J2kDepth
  colour: J2kColour
  wrapper: J2kWrapper
  fileType: J2kFileType
}

export const J2K_DEFAULTS: J2kOptions = { mode: 'lossless', depth: 12, colour: 'rgb', wrapper: 'sequence', fileType: 'jp2' }

/**
 * Still image extensions read through FFmpeg's JPEG 2000 decoder (sharp's libvips has no OpenJPEG). Part 1 only:
 * `.jpf`/`.jpx` (Part 2 extensions) are not offered until a real file proves the native decoder reads them.
 */
export const J2K_EXTS = ['.jp2', '.j2k', '.j2c'] as const
export const isJ2kExt = (ext: string): boolean => (J2K_EXTS as readonly string[]).includes(ext.toLowerCase())

/**
 * 9/7 quality for "visually lossless" (`-q:v`). Measured on noisy 1080p 12-bit RGB: q 3 = 63.2 dB PSNR against the
 * bit-exact 5/3 decode at ~65% of the lossless size (q 1 = 65.9 dB / 71%, q 5 = 61.0 dB / 60%).
 */
export const J2K_VISUALLY_LOSSLESS_Q = 3

/** Encoder pixel format. XYZ is always 12-bit (DCI); 8-bit RGB is packed, deeper RGB is planar (encoder-supported list). */
export function j2kPixFmt(o: Pick<J2kOptions, 'depth' | 'colour'>): string {
  if (o.colour === 'xyz') return 'gbrp12le'
  return o.depth === 8 ? 'rgb24' : o.depth === 16 ? 'rgb48le' : `gbrp${o.depth}le`
}

/** What is wrong with a combination, in plain words (null = fine). */
export function j2kProblem(o: J2kOptions): string | null {
  if (o.colour !== 'xyz') return null
  if (o.depth !== 12 || (o.wrapper === 'sequence' && o.fileType === 'jp2'))
    // One sentence (3514mb1a): the Advanced view shows it once under both locked selects.
    return o.wrapper === 'sequence' ? 'Cinema colour (X′Y′Z′) always uses 12-bit .j2c files (a .jp2 header would label it RGB).' : 'Cinema colour (X′Y′Z′) is always 12-bit.'
  return null
}

/**
 * FFmpeg output arguments for the video stream (after any filter). The codestream format is `j2k` for MXF and `.j2c`
 * (MXF wraps a bare codestream), `jp2` for `.jp2` files.
 */
export function j2kEncodeArgs(o: J2kOptions): string[] {
  const p = j2kProblem(o)
  if (p) throw new Error(p)
  const format = o.wrapper === 'sequence' && o.fileType === 'jp2' ? 'jp2' : 'j2k'
  const wavelet = o.mode === 'lossless' ? ['-pred', 'dwt53'] : ['-pred', 'dwt97int', '-q:v', String(J2K_VISUALLY_LOSSLESS_Q)]
  return ['-c:v', 'jpeg2000', ...wavelet, '-format', format, '-pix_fmt', j2kPixFmt(o)]
}

/** Output path: `<base>_000001.jp2` pattern for sequences (FFmpeg image2, numbered from 1), `<base>.mxf` otherwise. */
export function j2kOutputPath(base: string, o: Pick<J2kOptions, 'wrapper' | 'fileType'>): string {
  return o.wrapper === 'mxf' ? `${base}.mxf` : `${base}_%06d.${o.fileType}`
}

/** FFmpeg muxer arguments that go before the output path. */
export const j2kMuxArgs = (o: Pick<J2kOptions, 'wrapper'>): string[] => (o.wrapper === 'mxf' ? ['-f', 'mxf'] : ['-f', 'image2', '-start_number', '1'])

// ---------- export (3514mb: "JPEG 2000 master" in the Advanced export view) ----------

const MODES: readonly J2kMode[] = ['lossless', 'visually-lossless']
const DEPTHS: readonly J2kDepth[] = [8, 10, 12, 16]

/**
 * Options from the renderer or a saved job, field by field; unknown values fall back to the defaults and a combination
 * `j2kProblem` refuses is repaired the way the Advanced view does it (X′Y′Z′ forces 12-bit and `.j2c`).
 */
export function cleanJ2k(v: unknown): J2kOptions {
  const r = (v && typeof v === 'object' ? v : {}) as Partial<J2kOptions>
  const o: J2kOptions = {
    mode: MODES.includes(r.mode as J2kMode) ? (r.mode as J2kMode) : J2K_DEFAULTS.mode,
    depth: DEPTHS.includes(r.depth as J2kDepth) ? (r.depth as J2kDepth) : J2K_DEFAULTS.depth,
    colour: r.colour === 'xyz' ? 'xyz' : 'rgb',
    wrapper: r.wrapper === 'mxf' ? 'mxf' : 'sequence',
    fileType: r.fileType === 'j2c' ? 'j2c' : 'jp2'
  }
  return o.colour === 'xyz' ? { ...o, depth: 12, fileType: 'j2c' } : o
}

/** Sequences go into one folder per export: `<name>_j2k`. */
export const J2K_FOLDER_SUFFIX = '_j2k'

/**
 * What a JPEG 2000 master export adds to its file name, used where other formats add their extension: `.mxf` for one
 * MXF file, `_j2k` for the folder of a sequence (`Film_j2k/Film_000001.jp2` … plus `Film_j2k/Film.wav`).
 */
export const j2kOutputExt = (o: Pick<J2kOptions, 'wrapper'>): string => (o.wrapper === 'mxf' ? '.mxf' : J2K_FOLDER_SUFFIX)

/** The name the frames and the sound file of a sequence share: the folder's name without `_j2k`. */
export const j2kSequenceName = (folderName: string): string =>
  folderName.endsWith(J2K_FOLDER_SUFFIX) && folderName.length > J2K_FOLDER_SUFFIX.length ? folderName.slice(0, -J2K_FOLDER_SUFFIX.length) : folderName

/**
 * The export result names a JPEG 2000 master in words (3514mb1a): its path is cut short on screen, and a sequence is a
 * folder (no Play / Split). `null` for any other output (no other format writes `_j2k` folders or `.mxf` files).
 * `hasSound`: when false, a sequence line omits the WAV clause (silent masters); default true keeps prior wording for callers that don't know.
 */
export function j2kResultLine(
  output: string,
  opts?: { hasSound?: boolean }
): { kind: 'sequence' | 'mxf'; name: string; text: string } | null {
  const name = output.split(/[\\/]/).pop() ?? output
  if (/\.mxf$/i.test(name)) return { kind: 'mxf', name, text: `MXF file ${name} (JPEG 2000 pictures and the sound in one file)` }
  if (name.endsWith(J2K_FOLDER_SUFFIX) && name.length > J2K_FOLDER_SUFFIX.length) {
    const base = j2kSequenceName(name)
    const sound = opts?.hasSound !== false
    return {
      kind: 'sequence',
      name,
      text: sound
        ? `Folder ${name} (one picture file per frame, plus ${base}.wav)`
        : `Folder ${name} (one picture file per frame)`
    }
  }
  return null
}

/** Sound of a master: uncompressed 24-bit PCM at 48 kHz (a `.wav` next to a sequence's frames, or inside the MXF). */
export const J2K_AUDIO_ARGS = ['-c:a', 'pcm_s24le', '-ar', '48000'] as const

/**
 * Picture conversion in front of the encoder. The render's intermediate is Rec.709 limited-range YUV (or RGB, which
 * ignores the matrix): it becomes the chosen RGB depth, or X′Y′Z′ through `xyzFilter(lutDir)`.
 */
export function j2kVideoFilter(o: J2kOptions, lutDir = ''): string {
  const toRgb = 'scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int'
  return o.colour === 'xyz' ? `${toRgb},${xyzFilter(lutDir)}` : `${toRgb},format=${j2kPixFmt(o)}`
}

/**
 * Visually lossless size / lossless size, measured on real exports (3514mb cp3, 60 s 1080p25 12-bit: sequence 103/181 MB,
 * MXF 105/181 MB).
 */
export const J2K_VISUALLY_LOSSLESS_RATIO = 0.58

/** Rough bytes per frame for estimates: measured montage-like 1080p content (lossless ≈ 45% of raw RGB, 9/7 q3 ≈ 0.58× that). */
export function j2kFrameBytes(o: Pick<J2kOptions, 'mode' | 'depth' | 'colour'>, W: number, H: number): number {
  const depth = o.colour === 'xyz' ? 12 : o.depth
  return ((W * H * 3 * depth) / 8) * 0.45 * (o.mode === 'lossless' ? 1 : J2K_VISUALLY_LOSSLESS_RATIO)
}

/** These options' size against the defaults the export estimate's JPEG 2000 prior is calibrated on (12-bit lossless). */
export const j2kSizeRatio = (o: Pick<J2kOptions, 'mode' | 'depth' | 'colour'>): number => j2kFrameBytes(o, 1, 1) / j2kFrameBytes(J2K_DEFAULTS, 1, 1)

/**
 * A size estimate (`fileSize`) with its picture part scaled by `j2kSizeRatio`; sound and the container overhead stay.
 * Structural so this file keeps no estimate import.
 */
export function scaleJ2kSize<T extends { low: number; mid: number; high: number; videoBytes: { low: number; mid: number; high: number } }>(s: T, ratio: number): T {
  if (ratio === 1) return s
  const v = { low: s.videoBytes.low * ratio, mid: s.videoBytes.mid * ratio, high: s.videoBytes.high * ratio }
  return { ...s, low: s.low + v.low - s.videoBytes.low, mid: s.mid + v.mid - s.videoBytes.mid, high: s.high + v.high - s.videoBytes.high, videoBytes: v }
}

// ---------- DCI X'Y'Z' ----------

/** Rec.709 / sRGB primaries, D65 → CIE XYZ (no chromatic adaptation: DCI keeps the D65 white point). */
export const REC709_TO_XYZ: readonly (readonly [number, number, number])[] = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041]
]
/** DCI normalisation: 48 cd/m² reference white over the 52.37 cd/m² code-value ceiling (SMPTE 428-1). */
export const DCI_NORMALISATION = 48 / 52.37
/** Source decode gamma. Rec.709 masters are graded on BT.1886 displays (gamma 2.4). */
export const SOURCE_GAMMA = 2.4
export const DCI_GAMMA = 2.6

/** Reference X'Y'Z' 12-bit code values for linear RGB (0..1): the formula the filter chain approximates. */
export function dciCodeValues(rgbLinear: readonly [number, number, number]): [number, number, number] {
  return REC709_TO_XYZ.map((row) => {
    const v = (row[0] * rgbLinear[0] + row[1] * rgbLinear[1] + row[2] * rgbLinear[2]) * DCI_NORMALISATION
    return Math.round(4095 * Math.pow(Math.max(0, Math.min(1, v)), 1 / DCI_GAMMA))
  }) as [number, number, number]
}

/** 65536-entry 1D LUT (.cube text) for `lut1d`; runs in 32-bit float so 12-bit shadows are not posterised. */
export function cube1d(f: (x: number) => number, size = 65536): string {
  const lines = [`LUT_1D_SIZE ${size}`]
  for (let i = 0; i < size; i++) {
    const v = f(i / (size - 1)).toFixed(9)
    lines.push(`${v} ${v} ${v}`)
  }
  return lines.join('\n') + '\n'
}

export const XYZ_DECODE_CUBE = 'mm-j2k-rgb-decode.cube'
export const XYZ_ENCODE_CUBE = 'mm-j2k-xyz-encode.cube'

/** The two LUT files the XYZ filter reads (write them into FFmpeg's working directory). */
export const xyzCubes = (): Record<string, string> => ({
  [XYZ_DECODE_CUBE]: cube1d((x) => Math.pow(x, SOURCE_GAMMA)),
  [XYZ_ENCODE_CUBE]: cube1d((x) => Math.pow(x, 1 / DCI_GAMMA))
})

/**
 * Filter chain R'G'B' → X'Y'Z' (12-bit planar out; X in the R plane, Y in G, Z in B, as DCI codestreams store them).
 * Float throughout: decode gamma (LUT), 3x3 matrix with the DCI normalisation (`colorchannelmixer`), encode gamma (LUT).
 * `dir` = the folder holding the `xyzCubes()` files (absolute; escaped here), '' = FFmpeg's working directory.
 */
export function xyzFilter(dir = ''): string {
  const c = ['r', 'g', 'b']
  const mix = REC709_TO_XYZ.map((row, i) => row.map((v, j) => `${c[i]}${c[j]}=${(v * DCI_NORMALISATION).toFixed(7)}`).join(':')).join(':')
  const lut = (name: string): string => filterPath(dir ? `${dir.replace(/[\\/]+$/, '')}/${name}` : name)
  return `format=gbrpf32le,lut1d=file=${lut(XYZ_DECODE_CUBE)},colorchannelmixer=${mix},lut1d=file=${lut(XYZ_ENCODE_CUBE)},format=gbrp12le`
}

/**
 * A file path as a filter option value inside a -vf/-filter_complex string: forward slashes, escaped for the option
 * parser (`:` `'` `\`), then for the graph parser (`\` `'` `[` `]` `,` `;`). `C:/a,b` → `C\\:/a\,b`.
 */
export const filterPath = (p: string): string =>
  p.replace(/\\/g, '/').replace(/[\\:']/g, '\\$&').replace(/[\\'[\],;]/g, '\\$&')

// ---------- cinema delivery numbers (Part B planning; used by tests and the plan) ----------

/** DCI maximum picture bit rate (Mb/s) and the bytes one frame may use at a frame rate. */
export const DCI_MAX_MBPS = 250
export const dciMaxFrameBytes = (fps: number, mbps = DCI_MAX_MBPS): number => Math.floor((mbps * 1e6) / 8 / fps)
