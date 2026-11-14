export type HwEncoderKind = 'nvenc' | 'qsv' | 'amf'
/** `mf` = the operating system's own encoder (Windows Media Foundation: h264_mf / hevc_mf). */
export type EncoderKind = 'x264' | 'mf' | HwEncoderKind

/** Build-time distribution profile (re-exported by exportFormats). `private` = internal, `public-safe` = public. */
export type BuildProfileId = 'private' | 'public-safe'

/** Profile baked in at bundle time (electron.vite.config define, from MM_BUILD_PROFILE when packaging). */
declare const __MM_BUILD_PROFILE__: string | undefined
const bakedBuildProfile = (): string | undefined => (typeof __MM_BUILD_PROFILE__ !== 'undefined' ? __MM_BUILD_PROFILE__ : undefined)

/**
 * The distribution profile: public-safe when the bundle was built as public-safe (baked, so a packaged app needs no env
 * var and cannot be switched back to private by one) or when MM_BUILD_PROFILE says so (dev runs, tests).
 */
export function resolveBuildProfile(env: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}, baked: string | undefined = bakedBuildProfile()): BuildProfileId {
  return baked === 'public-safe' || env['MM_BUILD_PROFILE'] === 'public-safe' ? 'public-safe' : 'private'
}

/**
 * Codec backend registry (ARCH-codec-backends-and-build-profiles, owner 2026-11-09 13:50 / 14:39, 2026-11-10 16:21).
 *
 * The user picks a FORMAT (H.264 MP4, AAC, Edit master …); this registry lists the IMPLEMENTATIONS that can make each
 * codec, with an explicit capability AND licence status. "Technically available" is never the same as "approved for
 * public distribution": a backend is used only when it is (1) allowed in the build profile on this OS, (2) actually
 * present in the FFmpeg binary / OS / driver, and (3) implemented in the export pipeline.
 *
 * Build-time profiles: `private` (owner + tester builds; full FFmpeg, defaults exactly as before) and `public-safe`
 * (the task's "public" profile; only encoders on the public allow-list may be inside the shipped binary, enforced by
 * `auditEncoderList` at packaging). The public allow-list starts as "royalty-free + owner-approved" and changes only by
 * owner decision after legal review. Patent notes here are engineering status, not legal conclusions.
 *
 * Pure data + functions: no Electron, Node or UI imports (Montage Runtime rule).
 */

export type OsId = 'win' | 'mac' | 'linux'
export const ALL_OS: readonly OsId[] = ['win', 'mac', 'linux']

/** Codecs the registry knows. Video export codecs match `VideoCodecId`; the rest are lossless, stills and audio. */
export type BackendCodec =
  | 'h264' | 'hevc' | 'av1' | 'vp9' | 'vp8' | 'prores' | 'dnxhr' | 'ffv1' | 'mpeg4' | 'mjpeg' | 'png' | 'gif' | 'jpeg2000'
  | 'aac' | 'opus' | 'mp3' | 'vorbis' | 'flac' | 'alac' | 'pcm' | 'raw' | 'subtitle'

/** Layered model (owner 2026-11-09 14:39): core → OS/hardware → licensed native → optional external. */
export type BackendLayer = 'core' | 'os' | 'hardware' | 'licensed' | 'external'
/** Where the implementation comes from: inside our FFmpeg, the operating system, the GPU driver, or the user's own install. */
export type BackendDelivery = 'bundled' | 'os-provided' | 'driver-provided' | 'user-installed'
/** Copyright licence class of the code we would ship (the FFmpeg wrapper for OS/driver backends). */
export type LicenceClass = 'gpl' | 'lgpl' | 'bsd' | 'os-wrapper' | 'driver-wrapper'
/** Engineering status of the patent question (legal packet 3495f3); never a legal conclusion. */
export type PatentStatus = 'royalty-free' | 'pending-review' | 'restricted' | 'not-applicable'
export type BackendStatus = 'implemented' | 'planned'
/** Export workflow category (labels only; the backend behind each stays swappable). */
export type WorkflowCategory = 'delivery' | 'edit-master' | 'lossless-master'

export interface CodecBackend {
  /** Stable id; equals the FFmpeg encoder name for FFmpeg backends. */
  id: string
  /** FFmpeg encoder name passed to -c:v / -c:a (as listed by `ffmpeg -encoders`). */
  encoder: string
  codec: BackendCodec
  kind: 'video' | 'audio'
  layer: BackendLayer
  delivery: BackendDelivery
  /** Operating systems the backend exists on. */
  os: readonly OsId[]
  /** Hardware/OS requirement in plain words ('' = none beyond the OS). */
  requires: string
  licence: LicenceClass
  patent: PatentStatus
  /** Allowed per build profile, per OS. `private` allows everything implemented; `public-safe` is the allow-list. */
  allowed: Record<BuildProfileId, readonly OsId[]>
  status: BackendStatus
  /** Existing pipeline encoder kind this backend runs under (x264 = the CPU path). */
  encoderKind: EncoderKind
  /** Lower = preferred among backends of the same codec and encoder kind. */
  rank: number
  /** Used for intermediates only (segments, proxies, stills), never offered as an export choice. */
  internal?: boolean
  note: string
}

const ALL = ALL_OS
const NONE: readonly OsId[] = []
const WIN: readonly OsId[] = ['win']
const MAC: readonly OsId[] = ['mac']
const LINUX: readonly OsId[] = ['linux']
const WIN_LINUX: readonly OsId[] = ['win', 'linux']

type Spec = Omit<CodecBackend, 'id' | 'allowed' | 'status' | 'rank'> & { allowed?: Partial<Record<BuildProfileId, readonly OsId[]>>; status?: BackendStatus; rank?: number }

/** Private profile allows every implemented backend on its OS; public-safe defaults to nothing. */
function b(s: Spec): CodecBackend {
  return {
    ...s,
    id: s.encoder,
    status: s.status ?? 'implemented',
    rank: s.rank ?? 0,
    allowed: { private: s.allowed?.private ?? s.os, 'public-safe': s.allowed?.['public-safe'] ?? NONE }
  }
}

/** Royalty-free, permissively licensed core: on the public allow-list on every OS. */
const RF = (s: Omit<Spec, 'patent' | 'allowed'>): CodecBackend => b({ ...s, patent: 'royalty-free', allowed: { 'public-safe': s.os } })

export const CODEC_BACKENDS: readonly CodecBackend[] = [
  // ---- H.264 ----
  b({ encoder: 'libx264', codec: 'h264', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'gpl', patent: 'pending-review', encoderKind: 'x264', note: 'Default CPU H.264 (and lossless/intermediate segments). GPL: private profile only.' }),
  b({ encoder: 'h264_nvenc', codec: 'h264', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: WIN_LINUX, requires: 'NVIDIA GPU with NVENC', licence: 'driver-wrapper', patent: 'pending-review', encoderKind: 'nvenc', allowed: { 'public-safe': LINUX }, note: 'Public-safe on Linux per owner 2026-11-10 16:21 ("H.264 via GPU where available"); Windows pending legal review.' }),
  b({ encoder: 'h264_qsv', codec: 'h264', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: WIN_LINUX, requires: 'Intel GPU with Quick Sync', licence: 'driver-wrapper', patent: 'pending-review', encoderKind: 'qsv', allowed: { private: WIN }, note: 'Wired on Windows only.' }),
  b({ encoder: 'h264_amf', codec: 'h264', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: WIN, requires: 'AMD GPU with AMF', licence: 'driver-wrapper', patent: 'pending-review', encoderKind: 'amf', note: '' }),
  b({ encoder: 'h264_mf', codec: 'h264', kind: 'video', layer: 'os', delivery: 'os-provided', os: WIN, requires: 'Windows Media Foundation H.264 encoder', licence: 'os-wrapper', patent: 'pending-review', encoderKind: 'x264', rank: 1, allowed: { 'public-safe': WIN }, note: 'OS-provided H.264 (owner 2026-11-13: the public-safe H.264 path on Windows; private keeps libx264 first). Not a legal clearance.' }),
  b({ encoder: 'h264_videotoolbox', codec: 'h264', kind: 'video', layer: 'os', delivery: 'os-provided', os: MAC, requires: 'macOS VideoToolbox', licence: 'os-wrapper', patent: 'pending-review', encoderKind: 'x264', rank: -1, status: 'planned', note: 'Preferred macOS H.264 (OS-provided). No Mac build yet.' }),
  b({ encoder: 'h264_vaapi', codec: 'h264', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: LINUX, requires: 'Intel/AMD GPU with VAAPI', licence: 'driver-wrapper', patent: 'pending-review', encoderKind: 'qsv', status: 'planned', allowed: { 'public-safe': LINUX }, note: 'Public-safe on Linux per owner 2026-11-10 16:21. No Linux build yet.' }),
  // ---- HEVC (public-safe: off unless OS-provided and counsel confirms) ----
  b({ encoder: 'libx265', codec: 'hevc', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'gpl', patent: 'restricted', encoderKind: 'x264', note: 'CPU HEVC. GPL + HEVC pools: private profile only.' }),
  b({ encoder: 'hevc_nvenc', codec: 'hevc', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: WIN_LINUX, requires: 'NVIDIA GPU with HEVC NVENC', licence: 'driver-wrapper', patent: 'restricted', encoderKind: 'nvenc', note: 'Also makes 10-bit HDR intermediate segments.' }),
  b({ encoder: 'hevc_mf', codec: 'hevc', kind: 'video', layer: 'os', delivery: 'os-provided', os: WIN, requires: "User's HEVC Video Extensions", licence: 'os-wrapper', patent: 'restricted', encoderKind: 'x264', rank: 1, status: 'planned', note: '' }),
  b({ encoder: 'hevc_videotoolbox', codec: 'hevc', kind: 'video', layer: 'os', delivery: 'os-provided', os: MAC, requires: 'macOS VideoToolbox', licence: 'os-wrapper', patent: 'restricted', encoderKind: 'x264', rank: -1, status: 'planned', note: '' }),
  b({ encoder: 'hevc_vaapi', codec: 'hevc', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: LINUX, requires: 'Intel/AMD GPU with VAAPI HEVC', licence: 'driver-wrapper', patent: 'restricted', encoderKind: 'qsv', status: 'planned', note: '' }),
  // ---- AV1 ----
  RF({ encoder: 'libsvtav1', codec: 'av1', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'bsd', encoderKind: 'x264', note: 'CPU AV1 (preset 8/6). AOMedia patent licence. Public-safe Linux default video.' }),
  RF({ encoder: 'libaom-av1', codec: 'av1', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'bsd', encoderKind: 'x264', rank: 1, note: 'CPU AV1 fallback when the build has no SVT-AV1.' }),
  b({ encoder: 'av1_nvenc', codec: 'av1', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: WIN_LINUX, requires: 'NVIDIA RTX 40 or newer', licence: 'driver-wrapper', patent: 'royalty-free', encoderKind: 'nvenc', note: 'Royalty-free codec; driver wrapper awaiting review before the public allow-list.' }),
  b({ encoder: 'av1_vaapi', codec: 'av1', kind: 'video', layer: 'hardware', delivery: 'driver-provided', os: LINUX, requires: 'Intel Arc / AMD RDNA3 with VAAPI AV1', licence: 'driver-wrapper', patent: 'royalty-free', encoderKind: 'qsv', status: 'planned', allowed: { 'public-safe': LINUX }, note: '' }),
  // ---- VP9 / VP8 ----
  RF({ encoder: 'libvpx-vp9', codec: 'vp9', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'bsd', encoderKind: 'x264', note: 'WebM export and browser proxies.' }),
  RF({ encoder: 'libvpx', codec: 'vp8', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'bsd', encoderKind: 'x264', internal: true, note: 'WebM alpha fallback (split, browser preview).' }),
  // ---- Edit master ----
  b({ encoder: 'prores_ks', codec: 'prores', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', note: 'Edit master (MOV). Authorization is a legal-review item; public-safe off.' }),
  b({ encoder: 'prores_videotoolbox', codec: 'prores', kind: 'video', layer: 'os', delivery: 'os-provided', os: MAC, requires: 'Apple Silicon Mac', licence: 'os-wrapper', patent: 'pending-review', encoderKind: 'x264', rank: -1, status: 'planned', note: 'OS-provided Edit master on Apple Silicon.' }),
  b({ encoder: 'dnxhd', codec: 'dnxhr', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', status: 'planned', note: 'DNxHR edit-master alternative (not wired).' }),
  // ---- Lossless / intermediates / stills ----
  RF({ encoder: 'ffv1', codec: 'ffv1', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', encoderKind: 'x264', status: 'planned', note: 'Lossless master and public-profile intermediates. Wired for the public-safe lossless temp file (losslessTempArgs); segments and lossless export not yet.' }),
  b({ encoder: 'mpeg4', codec: 'mpeg4', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', internal: true, note: 'Split tool: keep-format re-encode of MPEG-4 Part 2 sources.' }),
  b({ encoder: 'mjpeg', codec: 'mjpeg', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', internal: true, note: 'Thumbnails, stills, library embeddings.' }),
  RF({ encoder: 'png', codec: 'png', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', encoderKind: 'x264', internal: true, note: 'Stills and overlay frames.' }),
  b({ encoder: 'jpeg2000', codec: 'jpeg2000', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', note: 'FFmpeg native JPEG 2000 (5/3 lossless, 9/7, 8-16-bit, X\'Y\'Z\' via src/shared/jpeg2000.ts); "JPEG 2000 master" export (image sequence / MXF, src/main/jpeg2000Export.ts, 3514mb). Part 1 is meant to be royalty-free but no licence covers third-party patents: legal packet item; public-safe off. Decoder used for .jp2/.j2k/.j2c import.' }),
  b({ encoder: 'gif', codec: 'gif', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', internal: true, note: 'Still/animated GIF export.' }),
  // ---- Audio ----
  b({ encoder: 'aac', codec: 'aac', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', note: 'FFmpeg native AAC (default for MP4/MKV).' }),
  b({ encoder: 'aac_mf', codec: 'aac', kind: 'audio', layer: 'os', delivery: 'os-provided', os: WIN, requires: 'Windows Media Foundation AAC encoder', licence: 'os-wrapper', patent: 'pending-review', encoderKind: 'x264', rank: 1, allowed: { 'public-safe': WIN }, note: 'Public-safe AAC on Windows (owner 2026-11-13): audioEncodeArgs / aacArgs route AAC here in public-safe (96/128/160/192 kbps, 44.1/48 kHz, up to stereo). Private keeps FFmpeg aac.' }),
  b({ encoder: 'aac_at', codec: 'aac', kind: 'audio', layer: 'os', delivery: 'os-provided', os: MAC, requires: 'macOS AudioToolbox', licence: 'os-wrapper', patent: 'pending-review', encoderKind: 'x264', rank: -1, status: 'planned', note: 'Preferred macOS AAC (OS-provided).' }),
  RF({ encoder: 'libopus', codec: 'opus', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'bsd', encoderKind: 'x264', note: 'Public-safe Linux default audio.' }),
  b({ encoder: 'libmp3lame', codec: 'mp3', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', note: 'No release decision based on presumed patent expiry (owner 2026-11-09 14:09).' }),
  RF({ encoder: 'libvorbis', codec: 'vorbis', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'bsd', encoderKind: 'x264', internal: true, note: 'WebM audio for browser previews.' }),
  b({ encoder: 'alac', codec: 'alac', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'pending-review', encoderKind: 'x264', internal: true, note: 'Split tool: keep-format audio for ALAC sources.' }),
  RF({ encoder: 'flac', codec: 'flac', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', encoderKind: 'x264', note: '' }),
  // ---- Pass-through utilities (raw frame pipes, `-f null` analysis, extracted subtitles): no codec involved ----
  ...(['rawvideo', 'wrapped_avframe', 'vnull'] as const).map((encoder) =>
    b({ encoder, codec: 'raw', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'not-applicable', encoderKind: 'x264', internal: true, allowed: { 'public-safe': ALL }, note: 'Raw frame pipes and -f null analysis passes.' })
  ),
  b({ encoder: 'anull', codec: 'raw', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'not-applicable', encoderKind: 'x264', internal: true, allowed: { 'public-safe': ALL }, note: '-f null analysis passes.' }),
  b({ encoder: 'ass', codec: 'subtitle', kind: 'video', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'not-applicable', encoderKind: 'x264', internal: true, allowed: { 'public-safe': ALL }, note: 'Split tool: extracted subtitle tracks (text).' }),
  ...(['pcm_s16le', 'pcm_s24le', 'pcm_s32le', 'pcm_f32le', 'pcm_s16be', 'pcm_s24be'] as const).map((encoder) =>
    b({ encoder, codec: 'pcm', kind: 'audio', layer: 'core', delivery: 'bundled', os: ALL, requires: '', licence: 'lgpl', patent: 'not-applicable', encoderKind: 'x264', allowed: { 'public-safe': ALL }, note: 'Uncompressed PCM.' })
  )
]

export const backendById = (id: string): CodecBackend | undefined => CODEC_BACKENDS.find((x) => x.id === id || x.encoder === id)

export const isAllowed = (x: CodecBackend, profile: BuildProfileId, os: OsId): boolean => x.allowed[profile].includes(os) && x.os.includes(os)

/** Every backend that could make `codec` on this OS in this profile, best first (planned ones included, flagged). */
export function backendsFor(codec: BackendCodec, profile: BuildProfileId, os: OsId): CodecBackend[] {
  return CODEC_BACKENDS.filter((x) => x.codec === codec && isAllowed(x, profile, os)).sort((a, z) => a.rank - z.rank)
}

export interface ResolveContext {
  profile: BuildProfileId
  os: OsId
  /** Encoder names really present (`ffmpeg -encoders` / OS probe). null = not probed yet: trust the profile. */
  present: ReadonlySet<string> | null
  /** The pipeline encoder kind the user/perf settings chose (x264 = CPU). Falls back to the CPU kind. */
  kind?: EncoderKind
}

export type Resolution = { backend: CodecBackend; fellBack: boolean; reason: null } | { backend: null; fellBack: false; reason: string }

/**
 * The implementation for a codec: the chosen encoder kind first, then the CPU path; only implemented backends that are
 * allowed in the profile on this OS and present on this machine. A missing capability comes back with a plain reason.
 */
export function resolveBackend(codec: BackendCodec, ctx: ResolveContext): Resolution {
  const candidates = backendsFor(codec, ctx.profile, ctx.os).filter((x) => x.status === 'implemented' && !x.internal)
  if (!candidates.length) {
    const exists = CODEC_BACKENDS.some((x) => x.codec === codec && x.os.includes(ctx.os) && x.status === 'implemented')
    return { backend: null, fellBack: false, reason: exists ? `${codecName(codec)} isn't included in this build.` : `${codecName(codec)} isn't available on this system yet.` }
  }
  const usable = candidates.filter((x) => !ctx.present || ctx.present.has(x.encoder))
  if (!usable.length) return { backend: null, fellBack: false, reason: `${codecName(codec)}: no encoder for it was found on this computer.` }
  const want = ctx.kind ?? 'x264'
  const exact = usable.find((x) => x.encoderKind === want)
  if (exact) return { backend: exact, fellBack: false, reason: null }
  const cpu = usable.find((x) => x.encoderKind === 'x264') ?? usable[0]
  return { backend: cpu, fellBack: want !== 'x264', reason: null }
}

const CODEC_NAMES: Record<BackendCodec, string> = {
  h264: 'H.264', hevc: 'H.265 (HEVC)', av1: 'AV1', vp9: 'VP9', vp8: 'VP8', prores: 'Edit master', dnxhr: 'DNxHR', ffv1: 'FFV1 lossless',
  mpeg4: 'MPEG-4', mjpeg: 'Motion JPEG', png: 'PNG', gif: 'GIF', jpeg2000: 'JPEG 2000', aac: 'AAC', opus: 'Opus', mp3: 'MP3', vorbis: 'Vorbis', flac: 'FLAC', alac: 'Apple Lossless', pcm: 'PCM', raw: 'Raw frames', subtitle: 'Subtitles'
}
export const codecName = (c: BackendCodec): string => CODEC_NAMES[c]

/** CPU implementations of a codec in preference order, e.g. AV1 → ['libsvtav1', 'libaom-av1']. */
export const cpuEncoderOrder = (codec: BackendCodec, profile: BuildProfileId, os: OsId): string[] =>
  backendsFor(codec, profile, os).filter((x) => x.encoderKind === 'x264' && x.status === 'implemented' && x.layer === 'core').map((x) => x.encoder)

/**
 * The first CPU implementation of `codec` that is really present in the running FFmpeg (`present` from `ffmpeg -encoders`).
 * `present` null = not probed: the preferred one. None present = null (the caller keeps its current choice).
 */
export function pickCpuEncoder(codec: BackendCodec, profile: BuildProfileId, os: OsId, present: ReadonlySet<string> | null): string | null {
  return cpuEncoderOrder(codec, profile, os).find((n) => !present || present.has(n)) ?? null
}

// ---------- packaging audit ----------

/** Encoder names allowed inside a shipped FFmpeg binary for this profile/OS (implemented or planned). */
export function allowedEncoders(profile: BuildProfileId, os: OsId): string[] {
  return CODEC_BACKENDS.filter((x) => x.delivery !== 'user-installed' && x.allowed[profile].includes(os)).map((x) => x.encoder)
}

/** Parse `ffmpeg -hide_banner -encoders` output into encoder names. */
export function parseEncoderList(text: string): string[] {
  const out: string[] = []
  let started = false
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*-{3,}\s*$/.test(line)) {
      started = true
      continue
    }
    if (!started) continue
    const m = /^\s*[VAS][.A-Z]{5}\s+(\S+)/.exec(line)
    if (m) out.push(m[1])
  }
  return out
}

export interface EncoderAudit {
  ok: boolean
  /** Encoders in the binary the profile does not allow. */
  disallowed: string[]
  /** Build flags that are not allowed in this profile (e.g. --enable-gpl in public-safe). */
  badFlags: string[]
}

/**
 * Packaging audit: every encoder in the binary must be on the profile's allow-list. `private` allows anything (it is
 * the internal build); `public-safe` fails on any encoder off the list, and on GPL/nonfree configure flags.
 */
export function auditEncoderList(encoders: readonly string[], buildconf: string, profile: BuildProfileId, os: OsId): EncoderAudit {
  if (profile === 'private') return { ok: true, disallowed: [], badFlags: [] }
  const allow = new Set(allowedEncoders(profile, os))
  const disallowed = [...new Set(encoders.filter((e) => !allow.has(e)))].sort()
  const badFlags = ['--enable-gpl', '--enable-nonfree', '--enable-libx264', '--enable-libx265'].filter((f) => buildconf.includes(f))
  return { ok: !disallowed.length && !badFlags.length, disallowed, badFlags }
}

/** FFmpeg configure name of an encoder (`--enable-encoder=` takes underscores). */
export const configureEncoderName = (encoder: string): string => (encoder === 'libvpx' ? 'libvpx_vp8' : encoder.replace(/-/g, '_'))

// ---------- internal intermediates (owner 2026-11-09 14:39: inventory every internal encoder use) ----------

export interface InternalEncoderUse {
  file: string
  encoder: string
  purpose: string
  /** Public-profile route (royalty-free replacement) once the public build exists; null = same encoder is allowed. */
  publicRoute: string | null
}

export const INTERNAL_ENCODER_USES: readonly InternalEncoderUse[] = [
  { file: 'src/main/render.ts', encoder: 'libx264', purpose: 'lossless temp file (-qp 0) for the overlay/title pass', publicRoute: 'ffv1' },
  { file: 'src/main/encoderArgs.ts', encoder: 'libx264', purpose: 'montage clip segments (CRF 18), 10-bit HDR segments', publicRoute: 'ffv1' },
  { file: 'src/main/encoderArgs.ts', encoder: 'hevc_nvenc', purpose: 'HDR intermediate segments on NVIDIA', publicRoute: 'ffv1' },
  { file: 'src/main/extract.ts', encoder: 'h264_mf', purpose: 'precise-cut re-encode (H.264 + aac_mf in every profile)', publicRoute: null },
  { file: 'src/main/proxies.ts', encoder: 'libx264', purpose: 'editing proxies', publicRoute: 'libvpx-vp9 (realtime, same .mp4)' },
  { file: 'src/main/proxies.ts', encoder: 'aac', purpose: 'audio previews', publicRoute: 'aac_mf' },
  { file: 'src/main/projectPreviews.ts', encoder: 'libx264', purpose: 'Home Music Video preview clips', publicRoute: 'libvpx-vp9' },
  { file: 'src/main/projectPreviews.ts', encoder: 'aac', purpose: 'Home Music Video preview sound', publicRoute: 'aac_mf' },
  { file: 'src/main/hardware.ts', encoder: 'libx264', purpose: 'hardware decode-test sample', publicRoute: 'h264_mf (software MFT)' },
  { file: 'src/main/convert.ts', encoder: 'aac', purpose: 'Convert video outputs: sound', publicRoute: 'aac_mf' },
  { file: 'src/shared/audioQuality.ts', encoder: 'aac', purpose: 'export / Convert / Split AAC', publicRoute: 'aac_mf' },
  { file: 'src/shared/audioQuality.ts', encoder: 'libmp3lame', purpose: 'MP3 files (Convert, Split)', publicRoute: 'refused: not in the public-safe build' },
  { file: 'src/main/audioEncode.ts', encoder: 'libmp3lame', purpose: 'MP3 mix renders', publicRoute: 'refused: not in the public-safe build' },
  { file: 'src/main/split.ts', encoder: 'libx264', purpose: 'split tool keep-format H.264', publicRoute: 'h264_mf' },
  { file: 'src/main/split.ts', encoder: 'libx265', purpose: 'split tool keep-format HEVC', publicRoute: 'refused: not in the public-safe build' },
  { file: 'src/main/split.ts', encoder: 'libmp3lame', purpose: 'split tool keep-format MP3', publicRoute: 'refused: not in the public-safe build' },
  { file: 'src/main/proxies.ts', encoder: 'libvpx-vp9', purpose: 'alpha proxies', publicRoute: null },
  { file: 'src/main/benchmark.ts', encoder: 'libx264', purpose: 'benchmark test clips and conversion source', publicRoute: 'ffv1' },
  { file: 'src/main/animatedWebp.ts', encoder: 'libx264', purpose: 'animated WebP → MP4 conversion', publicRoute: 'png' },
  { file: 'src/main/demo.ts', encoder: 'libx264', purpose: 'generated demo clips', publicRoute: 'libvpx-vp9' },
  { file: 'src/main/demo.ts', encoder: 'aac', purpose: 'generated demo music', publicRoute: 'libopus' },
  { file: 'src/main/encoderArgs.ts', encoder: 'libx264', purpose: 'CPU H.264 export', publicRoute: 'h264_mf' },
  { file: 'src/main/split.ts', encoder: 'mpeg4', purpose: 'split tool keep-format re-encode', publicRoute: 'refused: pending legal review' },
  { file: 'src/main/split.ts', encoder: 'alac', purpose: 'split tool keep-format audio', publicRoute: 'refused (choose FLAC)' },
  // JPEG stills: public-safe has no mjpeg encoder; FFmpeg writes PNG and sharp re-encodes JPEG (stillFrame.ts).
  // (bgSegments.ts / images.ts pipe sharp-made JPEGs INTO FFmpeg: the mjpeg decoder, not an encoder use.)
  { file: 'src/main/thumbs.ts', encoder: 'mjpeg', purpose: 'video thumbnails (file + protected stdout)', publicRoute: 'png (+ sharp JPEG)' },
  { file: 'src/main/frameStrip.ts', encoder: 'mjpeg', purpose: 'timeline frame strips (file + protected stdout)', publicRoute: 'png (+ sharp JPEG)' },
  { file: 'src/main/customThumb.ts', encoder: 'mjpeg', purpose: 'custom thumbnail from a video frame', publicRoute: 'png (+ sharp JPEG)' },
  { file: 'src/main/projectPreviews.ts', encoder: 'mjpeg', purpose: 'Home preview still frame', publicRoute: 'png (+ sharp JPEG)' },
  { file: 'src/main/homeBackground.ts', encoder: 'mjpeg', purpose: 'Home background from a video frame', publicRoute: 'png (+ sharp JPEG)' },
  { file: 'src/main/library/embedder.ts', encoder: 'mjpeg', purpose: 'library embedding frames', publicRoute: 'png' },
  { file: 'src/main/benchmark.ts', encoder: 'mjpeg', purpose: 'benchmark test photos', publicRoute: 'png' },
  { file: 'src/main/convert.ts', encoder: 'gif', purpose: 'Convert → animated GIF', publicRoute: 'refused: not in the public-safe build' },
  { file: 'src/main/ffmpeg.ts', encoder: 'libvpx-vp9', purpose: 'browser-playable previews (VP8 fallback)', publicRoute: null }
]

// ---------- per-OS capability table ----------

export interface CapabilityRow {
  encoder: string
  codec: string
  layer: BackendLayer
  requires: string
  licence: LicenceClass
  patent: PatentStatus
  status: BackendStatus
  /** Per OS: 'private+public' | 'private' | 'n/a'. */
  byOs: Record<OsId, 'private+public-safe' | 'private' | '-'>
}

export function capabilityTable(): CapabilityRow[] {
  return CODEC_BACKENDS.map((x) => ({
    encoder: x.encoder,
    codec: codecName(x.codec),
    layer: x.layer,
    requires: x.requires || '-',
    licence: x.licence,
    patent: x.patent,
    status: x.status,
    byOs: Object.fromEntries(
      ALL_OS.map((os) => [os, !x.os.includes(os) ? '-' : x.allowed['public-safe'].includes(os) ? 'private+public-safe' : x.allowed.private.includes(os) ? 'private' : '-'])
    ) as CapabilityRow['byOs']
  }))
}
