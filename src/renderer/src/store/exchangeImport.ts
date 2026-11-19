import { castDraft, current } from 'immer'
import { applyMusicCommand, readMusic, type MusicCommand, type MusicSection } from '../../../shared/music/model'
import { sourcesOf, type MusicSource } from '../../../shared/music/sources'
import type { SmfImport } from '../../../shared/music/smf'
import { planSmfImport } from '../../../shared/music/smfProject'
import { MAX_BPM, MIN_BPM, TICKS_PER_QUARTER, TempoMap, type TempoEvent } from '../../../shared/music/timebase'
import { sectionRefs } from '../../../shared/audioPlayback'
import type { Project } from '../../../shared/types'
import type { MidiFileOutcome } from './midiFiles'
import * as store from './project'

/**
 * R14-exchange-ui: Open exchange package… brings a package into the current song as ONE undo step ("Open exchange package"):
 * every stem becomes a new audio track with one clip at the song start, every MIDI file new MIDI tracks, and the package's tempo
 * map, first time signature and markers are applied. Main reads and verifies the package (exchangeIpc); protected stems arrive
 * as `mmaudio:` refs already sealed to this project (never plain).
 */
export const OPEN_EXCHANGE_LABEL = 'Open exchange package'

export interface ExchangePackageIn {
  title: string
  protected: boolean
  tempoMap: { sec: number; bpm: number }[]
  timeSignature: { num: number; den: number } | null
  markers: { sec: number; name: string }[]
  stems: { name: string; ref: string }[]
  midi: { name: string; imp: SmfImport }[]
  warnings: string[]
}
/** The audio probe of one stem ref (from `audio:playback:import`). */
export interface ProbedStem { ref: string; duration: number; lengthSamples: number; channels: number; sourceRate: number | null }

export interface ExchangeImportPlan { command: MusicCommand; tempo: TempoEvent[] | null; warnings: string[]; stems: number; midiTracks: number }

/** Package tempo map (seconds) -> project ticks (step tempo, as written). Null when the package has none. */
export function tempoFromSeconds(list: readonly { sec: number; bpm: number }[]): TempoEvent[] | null {
  const ev = [...list].filter((t) => Number.isFinite(t.sec) && Number.isFinite(t.bpm)).sort((a, b) => a.sec - b.sec)
  if (!ev.length) return null
  const clamp = (b: number): number => Math.min(MAX_BPM, Math.max(MIN_BPM, b))
  const out: TempoEvent[] = [{ tick: 0, bpm: clamp(ev[0]!.bpm) }]
  let prevSec = Math.max(0, ev[0]!.sec)
  let prevTick = 0
  for (let i = 1; i < ev.length; i++) {
    const e = ev[i]!
    const tick = Math.round(prevTick + ((e.sec - prevSec) * out[out.length - 1]!.bpm * TICKS_PER_QUARTER) / 60)
    if (tick <= prevTick) continue
    out.push({ tick, bpm: clamp(e.bpm) })
    prevTick = tick
    prevSec = e.sec
  }
  return out
}

/** The batch for `pkg` on `section` (null = no song yet). `probed` lists the stems the audio probe accepted. */
export function planExchangeImport(section: MusicSection | null, sampleRate: number, pkg: ExchangePackageIn, probed: readonly ProbedStem[], newId: () => string): ExchangeImportPlan {
  const warnings = [...pkg.warnings]
  const commands: MusicCommand[] = []
  const known = new Map(sourcesOf(section).map((s) => [s.ref, s]))
  const byRef = new Map(probed.map((p) => [p.ref, p]))
  let stems = 0
  for (const s of pkg.stems) {
    const p = byRef.get(s.ref)
    if (!p) { warnings.push(`"${s.name}" has no audio the engine could read and was skipped.`); continue }
    const trackId = newId()
    const source: MusicSource = known.get(s.ref) ?? { id: newId(), ref: s.ref, name: s.name, duration: p.duration, channels: p.channels, sampleRate: p.sourceRate ?? sampleRate }
    commands.push({ op: 'addTrack', id: trackId, name: s.name.slice(0, 200) || 'Stem' })
    commands.push({ op: 'addClip', trackId, source, clip: { id: newId(), media: { kind: 'music', id: source.id }, length: p.lengthSamples, start: 0 } })
    stems++
  }
  let midiTracks = 0
  for (const m of pkg.midi) {
    // The package tempo map is applied once below; each file's own copy of it is not merged again.
    const plan = planSmfImport({ ...m.imp, tempo: [], sig: [] }, newId)
    warnings.push(...plan.warnings.filter((w) => !/no notes or controller events/.test(w)).map((w) => `${m.name}: ${w}`))
    const inner = plan.command.op === 'batch' ? plan.command.commands : []
    let n = 0
    for (const c of inner) {
      if (c.op === 'addMidiTrack') { n++; commands.push({ ...c, name: (n === 1 ? m.name : `${m.name} ${n}`).slice(0, 200) || 'MIDI' }) }
      else commands.push(c)
    }
    midiTracks += plan.tracksAdded
  }
  if (pkg.timeSignature) commands.push({ op: 'setTimeSig', bar: 1, num: pkg.timeSignature.num, den: pkg.timeSignature.den })
  for (const mk of pkg.markers) commands.push({ op: 'addMarker', id: newId(), sample: Math.max(0, Math.round(mk.sec * sampleRate)), name: mk.name.slice(0, 200) })
  return { command: { op: 'batch', label: OPEN_EXCHANGE_LABEL, commands }, tempo: tempoFromSeconds(pkg.tempoMap), warnings, stems, midiTracks }
}

/** Applies a plan to the stored music (raw `Project.music`); the tempo map replaces the song's. */
export function applyExchangeImport(raw: unknown, plan: ExchangeImportPlan): { ok: true; section: MusicSection } | { ok: false; reason: string } {
  const r = applyMusicCommand(raw, plan.command)
  if (!r.ok) return r
  if (!plan.tempo) return r
  try {
    new TempoMap({ tempo: plan.tempo, sig: r.section.timeSigMap }, r.section.sampleRate)
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'the tempo map is invalid' }
  }
  return { ok: true, section: { ...r.section, tempoMap: plan.tempo } }
}

/** ONE undo step. Null on success, else why nothing changed. */
export function importExchangeIntoSong(pkg: ExchangePackageIn, probed: readonly ProbedStem[], newId: () => string): { refused: string | null; plan: ExchangeImportPlan | null } {
  let refused: string | null = null
  let plan: ExchangeImportPlan | null = null
  store.edit(
    OPEN_EXCHANGE_LABEL,
    (d) => {
      const raw = (current(d) as Project).music
      const read = readMusic(raw)
      if (read.status !== 'ok' && read.status !== 'absent') { refused = read.notice; return }
      const section = read.status === 'ok' ? read.section : null
      plan = planExchangeImport(section, section?.sampleRate ?? 48000, pkg, probed, newId)
      const r = applyExchangeImport(raw, plan)
      if (!r.ok) { refused = r.reason; return }
      d.music = castDraft(r.section)
    },
    { scope: 'music' }
  )
  return { refused, plan }
}

type OpenReply = (ExchangePackageIn & { ok: true }) | { ok: false; error?: string; cancelled?: boolean }
type ProbeReply = { ok?: boolean; error?: string; items?: ProbedStem[]; skipped?: { ref: string; error: string }[] }

/** File > Import > Open exchange package…: main picks + verifies the folder, the engine probes the stems, one undo step. */
export async function openExchangePackageIntoSong(): Promise<MidiFileOutcome | null> {
  const r = (await window.api.audio.exchange.open()) as OpenReply | undefined
  if (!r || (!r.ok && r.cancelled)) return null
  if (!r.ok) return { ok: false, message: r.error ?? "The exchange package couldn't be opened.", warnings: [] }
  const read = readMusic(store.getState().project.music)
  const sampleRate = read.status === 'ok' ? read.section.sampleRate : 48000
  let probed: ProbedStem[] = []
  const warnings: string[] = []
  if (r.stems.length) {
    const p = (await window.api.audio.playback.importRefs({ refs: r.stems.map((s) => s.ref), playhead: 0, sampleRate })) as ProbeReply | undefined
    if (!p || p.ok === false) return { ok: false, message: p?.error ?? 'The audio engine did not answer.', warnings: [] }
    probed = p.items ?? []
    for (const s of p.skipped ?? []) warnings.push(s.error)
  }
  const { refused, plan } = importExchangeIntoSong(r, probed, () => crypto.randomUUID())
  if (refused || !plan) return { ok: false, message: `The package couldn't be added: ${refused ?? 'unknown reason'}`, warnings }
  const done = plan as ExchangeImportPlan
  return {
    ok: true,
    message: exchangeOpenedMessage(r.title, done.stems, done.midiTracks, r.protected),
    warnings: [...warnings, ...done.warnings]
  }
}

/** The result line after opening a package: the title quoted, or a plain fallback when the package has none. */
export function exchangeOpenedMessage(title: string | undefined, stems: number, midiTracks: number, isProtected: boolean): string {
  const head = title?.trim() ? `Opened "${title.trim()}"` : 'Opened the exchange package'
  return `${head}: ${stems} stem${stems === 1 ? '' : 's'} and ${midiTracks} MIDI track${midiTracks === 1 ? '' : 's'} added${isProtected ? ' (kept encrypted)' : ''}. Undo removes them.`
}

type SaveReply = { ok: true; folder: string; stems: number; midi: number; protected: boolean; warnings: string[] } | { ok: false; error?: string; cancelled?: boolean }
export interface ExchangeSaveChoice { format: 'wav' | 'flac'; bitDepth: 16 | 24; midi: boolean }

/** File > Export > Save exchange package…: the song and its refs go to main, which asks for the folder and renders the stems. */
export async function saveExchangePackage(choice: ExchangeSaveChoice, played: MusicSection, title: string): Promise<MidiFileOutcome | null> {
  const r = (await window.api.audio.exchange.save(played, sectionRefs(played), { title, ...choice })) as SaveReply | undefined
  if (!r || (!r.ok && r.cancelled)) return null
  if (!r.ok) return { ok: false, message: r.error ?? "The exchange package couldn't be saved.", warnings: [] }
  return {
    ok: true,
    message: `Exchange package saved${r.protected ? ' (encrypted)' : ''}: ${r.stems} stem${r.stems === 1 ? '' : 's'}${r.midi ? ` and ${r.midi} MIDI file${r.midi === 1 ? '' : 's'}` : ''}.`,
    warnings: r.warnings
  }
}

/** Progress of a running save (`done` of `total` files written, `name` = the current one). Returns the unsubscribe. */
export const onExchangeProgress = (cb: (p: { done: number; total: number; name: string }) => void): (() => void) => window.api.audio.exchange.onProgress(cb)
/** Cancels a running save: main stops the stem job and removes the half-written package. */
export const cancelExchangeSave = (): void => { void window.api.audio.exchange.cancel() }

/** True when the song has something a package can hold (an audible track or a MIDI clip). */
export const hasExchangeContent = (s: MusicSection | null): boolean => !!s && (s.tracks.length > 0 || !!s.midi?.clips.length)
