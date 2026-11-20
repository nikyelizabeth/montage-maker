/**
 * R14-exchange-ui: Save / Open exchange package for the Music Studio (MU-9). Electron-free so it is testable; exchangeIpc.ts
 * wires it to the dialogs, the stem render path, the keyring and the protected audio store.
 *
 * Save: the window sends the music section, its media refs and a few options; main picks the destination (save dialog), renders
 * each stem through the normal stem render path into MEMORY (one stem at a time, never a temp file), writes MIDI per track and
 * hands everything to `writeExchangePackage` (part folder + rename, MMENC2 when the song is protected).
 * Open: main picks the folder (open dialog), verifies every entry (size + SHA-256), and returns what the window needs for ONE
 * undoable import: plain stems as file references (the package files themselves), protected stems re-sealed into the current
 * project's protected audio store (`mmaudio:` refs, never plain), MIDI as parsed SMF data, tempo map / signature / markers.
 */
import path from 'node:path'
import { readMusic, type MusicSection } from '../shared/music/model'
import { projectToSmf } from '../shared/music/smfProject'
import { parseSmf, SmfError, writeSmf, type SmfImport } from '../shared/music/smf'
import { TempoMap } from '../shared/music/timebase'
import { safeFileBase, type ExchangeExt, type ExchangeManifest } from '../shared/exchange'
import { ExchangeError, openExchangePackage, writeExchangePackage, type ExchangeInputEntry, type ExchangeProtection } from './exchange'
import type { DomainKey } from './chunked'

export type ExchangeAudioFormat = 'wav' | 'flac'
export interface ExchangeSaveOptions { title: string; format: ExchangeAudioFormat; bitDepth: 16 | 24; midi: boolean }

/** One stem the render path can produce: its display name and a render-to-memory call (cancelled through `signal`). */
export interface ExchangeStemSource { name: string; render: (signal: AbortSignal) => Promise<Buffer> }
export type ExchangeStemPlan = { ok: true; stems: ExchangeStemSource[]; lengthSamples: number } | { ok: false; error: string }

export interface ExchangeProgress { done: number; total: number; name: string }

export interface ExchangeServiceDeps {
  /** Save dialog answer: the package folder to create (must not exist). Null = cancelled. */
  chooseSaveTarget: (title: string) => Promise<string | null>
  /** Open dialog answer: the package folder. Null = cancelled. */
  chooseOpenFolder: () => Promise<string | null>
  /** 32-hex id of the current project's protection domain, or null for a plain project. */
  protectionDomain: () => string | null
  /** The unlocked key of a domain (32 hex), or null when locked/unknown. */
  areaKey: (domainHex: string) => DomainKey | null
  /** Plans the stems of `section` in `format` (refs = the section's media refs as sent by the window). */
  planStems: (section: unknown, refs: unknown, format: { container: ExchangeAudioFormat; bitDepth: 16 | 24 }, dest: string) => Promise<ExchangeStemPlan>
  /** Seals plain audio bytes into the protected audio store of `domainHex`; returns the `mmaudio:` ref. */
  storeProtectedAudio: (domainHex: string, plain: Buffer, info: WavInfo) => Promise<string>
  progress?: (p: ExchangeProgress) => void
}

export type ExchangeSaveReply = { ok: true; folder: string; stems: number; midi: number; protected: boolean; warnings: string[] } | { ok: false; error?: string; cancelled?: boolean }

export interface ExchangeOpenStem { name: string; ref: string }
export interface ExchangeOpenMidi { name: string; imp: SmfImport }
export type ExchangeOpenReply =
  | {
      ok: true
      title: string
      protected: boolean
      sampleRate: number | null
      tempoMap: ExchangeManifest['tempoMap']
      timeSignature: ExchangeManifest['timeSignature']
      key: string | null
      markers: ExchangeManifest['markers']
      stems: ExchangeOpenStem[]
      midi: ExchangeOpenMidi[]
      warnings: string[]
    }
  | { ok: false; error?: string; cancelled?: boolean }

const LOCKED = 'This song is protected and its area is locked. Unlock it, then save the exchange package again.'
export const OPEN_LOCKED = 'This project is locked. Unlock it, then open the package again.'
export const PROTECTED_INTO_PLAIN = 'This package is protected. Open it from a protected project, so its stems stay encrypted.'

/** Strict check of the window's save options. Protected songs always get WAV (the protected audio store needs its header). */
export function validateSaveOptions(raw: unknown): ExchangeSaveOptions | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (!Object.keys(o).every((k) => ['title', 'format', 'bitDepth', 'midi'].includes(k))) return null
  if (typeof o.title !== 'string' || o.title.length > 200) return null
  if (o.format !== 'wav' && o.format !== 'flac') return null
  if (o.bitDepth !== 16 && o.bitDepth !== 24) return null
  if (typeof o.midi !== 'boolean') return null
  return { title: o.title.trim() || 'Song', format: o.format, bitDepth: o.bitDepth, midi: o.midi }
}

/** Tempo map, signature, key and markers of the song in seconds (ramps are written as their start tempo). */
export function songInfo(section: MusicSection, lengthSamples: number): Pick<ExchangeManifest, 'durationSec' | 'sampleRate' | 'tempoMap' | 'timeSignature' | 'key' | 'markers'> {
  const sr = section.sampleRate
  const map = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, sr)
  const sig = section.timeSigMap[0]
  return {
    durationSec: Math.max(0, lengthSamples / sr),
    sampleRate: sr,
    tempoMap: section.tempoMap.slice(0, 2000).map((t) => ({ sec: map.ticksToSamplesExact(t.tick) / sr, bpm: Math.min(999, t.bpm) })),
    timeSignature: sig ? { num: sig.num, den: sig.den } : null,
    key: typeof section.keySig === 'string' && section.keySig.length <= 32 ? section.keySig : null,
    markers: section.markers.slice(0, 2000).map((m) => ({ sec: m.sample / sr, name: String(m.name).slice(0, 200) }))
  }
}

const MIDI_TYPES: readonly string[] = ['midi', 'instrument', 'drum']

/** One .mid per MIDI-capable track that has clips (its notes, controllers and the song's tempo map). */
export function midiEntries(section: MusicSection): { name: string; bytes: Buffer }[] {
  const out: { name: string; bytes: Buffer }[] = []
  for (const t of section.tracks) {
    if (!MIDI_TYPES.includes(t.type) || !section.midi?.clips.some((c) => c.trackId === t.id)) continue
    const { data } = projectToSmf({ tempoMap: section.tempoMap, timeSigMap: section.timeSigMap, tracks: [t], midi: section.midi })
    if (!data.tracks.length) continue
    out.push({ name: t.name || 'MIDI', bytes: Buffer.from(writeSmf(data).bytes) })
  }
  return out
}

export interface WavInfo { channels: number; sampleRate: number; duration: number }

/** Channels, rate and length of a RIFF/RF64 WAV in memory (PCM or float), or null when it is not one. */
export function wavInfo(b: Buffer): WavInfo | null {
  if (b.length < 12) return null
  const riff = b.toString('ascii', 0, 4)
  if ((riff !== 'RIFF' && riff !== 'RF64') || b.toString('ascii', 8, 12) !== 'WAVE') return null
  let pos = 12
  let channels = 0, sampleRate = 0, blockAlign = 0
  let ds64: number | null = null
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4)
    const size = b.readUInt32LE(pos + 4)
    const body = pos + 8
    if (id === 'ds64' && body + 16 <= b.length) ds64 = Number(b.readBigUInt64LE(body + 8))
    if (id === 'fmt ' && body + 16 <= b.length) {
      channels = b.readUInt16LE(body + 2)
      sampleRate = b.readUInt32LE(body + 4)
      blockAlign = b.readUInt16LE(body + 12)
    }
    if (id === 'data') {
      if (!channels || !sampleRate || !blockAlign) return null
      const bytes = size === 0xffffffff && ds64 !== null ? ds64 : Math.min(size, b.length - body)
      const frames = Math.floor(bytes / blockAlign)
      return frames > 0 ? { channels, sampleRate, duration: frames / sampleRate } : null
    }
    pos = body + size + (size & 1)
  }
  return null
}

export async function saveExchange(deps: ExchangeServiceDeps, raw: unknown, refs: unknown, optsRaw: unknown, signal: AbortSignal): Promise<ExchangeSaveReply> {
  const opts = validateSaveOptions(optsRaw)
  if (!opts) return { ok: false, error: 'The exchange options are not valid.' }
  const m = readMusic(raw)
  if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
  const domain = deps.protectionDomain()
  let protection: ExchangeProtection | null = null
  if (domain) {
    const key = deps.areaKey(domain)
    if (!key) return { ok: false, error: LOCKED }
    protection = { domain: Buffer.from(domain, 'hex'), key }
  }
  // A protected song's title never reaches the disk as a suggested folder name.
  const dest = await deps.chooseSaveTarget(domain ? 'Song' : opts.title)
  if (!dest) return { ok: false, cancelled: true }
  // Re-check after the (modal) dialog: the area may have been locked meanwhile.
  if (domain && (deps.protectionDomain() !== domain || !deps.areaKey(domain))) return { ok: false, error: LOCKED }
  const container: ExchangeAudioFormat = domain ? 'wav' : opts.format
  const plan = await deps.planStems(m.section, refs, { container, bitDepth: opts.bitDepth }, dest)
  if (!plan.ok) return { ok: false, error: plan.error }
  const midi = opts.midi ? midiEntries(m.section) : []
  if (!plan.stems.length && !midi.length) return { ok: false, error: 'There is nothing audible to export as stems.' }
  const total = plan.stems.length + midi.length
  let done = 0
  const step = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    if (signal.aborted) throw new ExchangeError('cancelled')
    // L1: a lock between entries stops the save (nothing more is rendered or sealed with a key that was dropped).
    if (domain && !deps.areaKey(domain)) throw new ExchangeError(LOCKED)
    deps.progress?.({ done, total, name })
    const v = await fn()
    done += 1
    deps.progress?.({ done, total, name })
    return v
  }
  const ext: ExchangeExt = container
  const entries: ExchangeInputEntry[] = [
    ...plan.stems.map((s): ExchangeInputEntry => ({ kind: 'stem', name: s.name, ext, data: () => step(s.name, () => s.render(signal)) })),
    ...midi.map((x): ExchangeInputEntry => ({ kind: 'midi', name: x.name, ext: 'mid', data: () => step(x.name, async () => x.bytes) }))
  ]
  try {
    await writeExchangePackage(dest, { title: opts.title, ...songInfo(m.section, plan.lengthSamples), entries, sourceProtected: !!domain }, protection)
  } catch (err) {
    // A lock aborts a protected save (exchangeIpc): say so instead of "cancelled".
    if (domain && !deps.areaKey(domain)) return { ok: false, error: LOCKED }
    if (signal.aborted) return { ok: false, cancelled: true }
    return { ok: false, error: err instanceof Error ? err.message : 'The exchange package could not be saved.' }
  }
  const warnings = domain && opts.format !== 'wav' ? ['Protected songs are exchanged as WAV stems.'] : []
  return { ok: true, folder: dest, stems: plan.stems.length, midi: midi.length, protected: !!domain, warnings }
}

export async function openExchange(deps: ExchangeServiceDeps): Promise<ExchangeOpenReply> {
  const dir = await deps.chooseOpenFolder()
  if (!dir) return { ok: false, cancelled: true }
  const current = deps.protectionDomain()
  try {
    const pkg = await openExchangePackage(dir, (d) => deps.areaKey(d.toString('hex')))
    if (pkg.protected && !current) return { ok: false, error: PROTECTED_INTO_PLAIN }
    if (current && !deps.areaKey(current)) return { ok: false, error: OPEN_LOCKED }
    const stems: ExchangeOpenStem[] = []
    const midi: ExchangeOpenMidi[] = []
    const warnings: string[] = []
    let n = 0
    for (const entry of pkg.manifest.entries) {
      deps.progress?.({ done: n, total: pkg.manifest.entries.length, name: entry.name })
      const plain = await pkg.read(entry) // size + SHA-256 checked; protected entries are decrypted in memory only
      if (entry.kind === 'midi') {
        try {
          midi.push({ name: entry.name, imp: parseSmf(plain) })
        } catch (err) {
          warnings.push(`"${entry.name}" was skipped: ${err instanceof SmfError ? err.message : 'it is not a readable MIDI file'}.`)
        }
      } else if (pkg.protected) {
        const info = entry.ext === 'wav' ? wavInfo(plain) : null
        if (!info) warnings.push(`"${entry.name}" was skipped: protected stems must be WAV files.`)
        else {
          // L2: a lock while the package opens says "unlock", not a generic failure.
          if (!deps.areaKey(current!)) throw new ExchangeError(OPEN_LOCKED)
          try {
            stems.push({ name: entry.name, ref: await deps.storeProtectedAudio(current!, plain, info) })
          } catch (err) {
            if (!deps.areaKey(current!)) throw new ExchangeError(OPEN_LOCKED)
            throw err
          }
        }
      } else {
        // Plain packages: the verified file in the package is referenced (as any imported audio file is).
        stems.push({ name: entry.name, ref: path.join(path.resolve(dir), ...entry.file.split('/')) })
      }
      n += 1
    }
    deps.progress?.({ done: n, total: n, name: '' })
    const man = pkg.manifest
    return { ok: true, title: man.title, protected: pkg.protected, sampleRate: man.sampleRate, tempoMap: man.tempoMap, timeSignature: man.timeSignature, key: man.key, markers: man.markers, stems, midi, warnings }
  } catch (err) {
    return { ok: false, error: err instanceof ExchangeError ? err.message : 'The exchange package could not be opened.' }
  }
}

/** Default package folder name for a song title. */
export const packageFolderName = (title: string): string => `${safeFileBase(title)} exchange`
