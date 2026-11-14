/**
 * User impulse responses for the convolution reverb insert (FEATURE-convolution-reverb-user-ir).
 *
 * Stored form: an optional `ir` object next to the insert's eight parameters (`MusicInsert.ir = { source }`), naming a
 * `MusicSource` of the section by id. The source entry already carries the file name, channel count, original rate and length,
 * and protected projects store it as protected project media (an `mmlib:`/protected audio reference), so the IR is decrypted in
 * memory like every other clip and never written in plaintext. The parameter layout does not change; `params[7]` (source)
 * chooses between the built-in IR (0) and this file (1).
 *
 * Forward compatibility: a reader that does not know `ir` keeps it (MusicInsert keeps unknown fields). A malformed `ir` never
 * makes a project corrupt: it is kept as saved and treated as "no usable file" (the built-in IR plays and the editor says why).
 */
import type { MusicInsert } from '../audioInserts'
import type { MusicSection } from './model'
import type { MusicSource } from './sources'

/** Longest accepted IR, in seconds at the engine rate (native mmconv::kMaxIrSeconds). */
export const CONV_IR_MAX_SECONDS = 12
/** Channel layouts the convolver takes: 1 mono, 2 stereo (L->L, R->R), 4 true stereo (L->L, L->R, R->L, R->R). */
export const CONV_IR_CHANNELS = [1, 2, 4] as const
export type ConvIrChannels = (typeof CONV_IR_CHANNELS)[number]
/** File types offered by the import button (decoded by FFmpeg; anything else is refused before decoding). */
export const CONV_IR_EXTS = ['.wav', '.aif', '.aiff'] as const

export interface ConvIrRef {
  /** `MusicSource.id` of the IR file in this section (never a path). */
  source: string
  [unknown: string]: unknown
}

const isSourceId = (v: unknown): v is string => typeof v === 'string' && v.length >= 1 && v.length <= 200

/** The insert's user IR reference when it is well formed, else null (absent or malformed: the built-in IR plays). */
export function convIrOf(ins: Pick<MusicInsert, 'type'> & { ir?: unknown }): ConvIrRef | null {
  if (ins.type !== 'convReverb') return null
  const ir = ins.ir
  if (typeof ir !== 'object' || ir === null || Array.isArray(ir)) return null
  return isSourceId((ir as { source?: unknown }).source) ? (ir as ConvIrRef) : null
}

/** True when the insert asks for its own file (params[7] = 1). */
export const convWantsUserIr = (ins: Pick<MusicInsert, 'type' | 'params'>): boolean => ins.type === 'convReverb' && ins.params[7] === 1

export const convIrLayoutLabel = (channels: number): string =>
  channels === 1 ? 'mono' : channels === 2 ? 'stereo' : channels === 4 ? 'true stereo (4 channels)' : `${channels} channels`

/**
 * Why a file cannot be used as an impulse response (null: fine). `seconds` is the file's length; the limit applies at the
 * engine rate, which keeps the same duration.
 */
export function convIrRefusal(info: { channels: number; seconds: number }): string | null {
  if (!Number.isFinite(info.seconds) || info.seconds <= 0) return 'This file has no audio, so it cannot be used as an impulse response.'
  if (!(CONV_IR_CHANNELS as readonly number[]).includes(info.channels)) {
    return `Impulse responses must be mono, stereo or 4-channel true stereo; this file has ${info.channels} channels.`
  }
  if (info.seconds > CONV_IR_MAX_SECONDS) return `Impulse responses can be at most ${CONV_IR_MAX_SECONDS} seconds long; this file is ${info.seconds.toFixed(1)} seconds.`
  return null
}

/** True when the file name has an extension the import accepts. */
export const convIrFileAccepted = (name: string): boolean => {
  const n = name.toLowerCase()
  return CONV_IR_EXTS.some((e) => n.endsWith(e))
}

/** Reply of the normal audio import (`audio:playback:import`) for one file. */
export type IrImportReply = { ok?: boolean; error?: string; items?: { ref: string; name: string; duration: number; channels: number; sourceRate: number | null }[]; skipped?: { error: string }[] }

/** Why a picked file name is not offered as an impulse response (null: WAV / AIFF). */
export const irFileProblem = (file: string): string | null => (convIrFileAccepted(file) ? null : 'Choose a WAV or AIFF file for the impulse response.')

/**
 * The import reply for a picked IR file, checked as an impulse response and turned into the project source to use (an existing
 * one when the same reference is already a source; `newId` names a new one), or the refusal text.
 */
export function irSourceFromImport(reply: IrImportReply | undefined, sources: readonly MusicSource[], sampleRate: number, newId: () => string): { ok: true; source: MusicSource } | { ok: false; reason: string } {
  const it = reply?.items?.[0]
  if (!reply || reply.ok === false || !it) return { ok: false, reason: reply?.skipped?.[0]?.error ?? reply?.error ?? 'The file could not be read.' }
  const why = convIrRefusal({ channels: it.channels, seconds: it.duration })
  if (why) return { ok: false, reason: why }
  const known = sources.find((s) => s.ref === it.ref)
  return { ok: true, source: known ?? { id: newId(), ref: it.ref, name: it.name, duration: it.duration, channels: it.channels, sampleRate: it.sourceRate ?? sampleRate } }
}

export type ConvIrState =
  | { kind: 'builtin' }
  | { kind: 'user'; source: MusicSource }
  | { kind: 'fallback'; reason: string }

/**
 * What the insert plays: the built-in IR (source 0), the user file (source 1 with a usable source), or the built-in IR as
 * a fallback with the reason shown in the editor (never silence without a message).
 */
export function convIrState(ins: Pick<MusicInsert, 'type' | 'params'> & { ir?: unknown }, section: Pick<MusicSection, 'sources'>): ConvIrState {
  if (!convWantsUserIr(ins)) return { kind: 'builtin' }
  const ref = convIrOf(ins)
  if (!ref) return { kind: 'fallback', reason: 'No impulse response file is chosen yet; the built-in space plays.' }
  const source = (section.sources ?? []).find((s) => s.id === ref.source)
  if (!source) return { kind: 'fallback', reason: 'The impulse response file is missing from this project; the built-in space plays.' }
  const refused = convIrRefusal({ channels: source.channels, seconds: source.duration })
  if (refused) return { kind: 'fallback', reason: `${refused} The built-in space plays.` }
  return { kind: 'user', source }
}

/** Every user-IR source id any chain of the section refers to (tracks and master), in first-seen order. */
export function sectionIrSources(section: Pick<MusicSection, 'tracks' | 'master'>): string[] {
  const out: string[] = []
  const chains = [...section.tracks.map((t) => t.inserts ?? []), section.master.inserts ?? []]
  for (const chain of chains) {
    for (const ins of chain) {
      const ref = convWantsUserIr(ins) ? convIrOf(ins) : null
      if (ref && !out.includes(ref.source)) out.push(ref.source)
    }
  }
  return out
}
