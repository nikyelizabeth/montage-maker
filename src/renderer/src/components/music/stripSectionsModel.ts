/**
 * MIX-v3-sections-eq-gate (Mixer V3 items 2, 3, 28): pure model for the strip sections, the mini EQ and the gate row.
 * No React, no DOM, no engine: the strip face draws what these return.
 *
 * - Sections (Inputs/inserts, EQ, Sends) open or close for the whole console; the state is a view preference (per profile,
 *   never project data). Unset sections use the layout default: compact strips start collapsed (MixerV3-compact), standard
 *   strips keep inserts and sends open as before and start with the EQ section closed (MixerV3.png beginner collapse).
 * - Mini EQ: the response of the strip's first EQ insert (4-band EQ or parametric EQ) from its own parameters, the same
 *   maths the engine uses, plus one marker per active band. BYP bypasses every EQ insert of the strip in one undo step.
 * - Gate: the chain position of the strip's first gate insert, so the GATE row reads that insert's live gain reduction.
 */
import { fullParams, insertUnavailable, PEQ_BANDS, type InsertType, type MusicInsert } from '../../../../shared/audioInserts'
import { biquadDb, highShelfCoefs, logFreqs, lowShelfCoefs, peakCoefs, peqBand, peqResponseDb } from '../../../../shared/music/eqCurve'
import type { MusicCommand } from '../../../../shared/music/model'

export const STRIP_SECTIONS = ['inserts', 'eq', 'sends'] as const
export type StripSection = (typeof STRIP_SECTIONS)[number]
/** true = open, false = collapsed, missing = the layout default. */
export type StripSectionsState = Partial<Record<StripSection, boolean>>

export const SECTION_LABEL: Record<StripSection, string> = { inserts: 'Input / inserts', eq: 'EQ', sends: 'Sends' }

/** Layout default when the user has not chosen: compact collapses everything; standard keeps inserts and sends open. */
export function sectionDefault(section: StripSection, compact: boolean): boolean {
  if (compact) return false
  return section !== 'eq'
}

export function sectionOpen(state: StripSectionsState, section: StripSection, compact: boolean): boolean {
  const v = state[section]
  return typeof v === 'boolean' ? v : sectionDefault(section, compact)
}

export function toggleSection(state: StripSectionsState, section: StripSection, compact: boolean): StripSectionsState {
  return { ...state, [section]: !sectionOpen(state, section, compact) }
}

export function setAllSections(state: StripSectionsState, open: boolean): StripSectionsState {
  const next: StripSectionsState = { ...state }
  for (const s of STRIP_SECTIONS) next[s] = open
  return next
}

/** Reads a stored value: unknown keys and non-boolean values are dropped (a newer or corrupt pref never breaks the mixer). */
export function parseStripSections(raw: unknown): StripSectionsState {
  const out: StripSectionsState = {}
  if (typeof raw !== 'object' || raw === null) return out
  const o = raw as Record<string, unknown>
  for (const s of STRIP_SECTIONS) if (typeof o[s] === 'boolean') out[s] = o[s] as boolean
  return out
}

const EQ_TYPES: readonly InsertType[] = ['eq', 'parametricEq']
const isEq = (ins: Pick<MusicInsert, 'type' | 'params'>): boolean => EQ_TYPES.includes(ins.type) && !insertUnavailable(ins)

/** The strip's EQ inserts (4-band and parametric) that this version can read and change. */
export function eqInserts<T extends Pick<MusicInsert, 'type' | 'params'>>(inserts: readonly T[] | undefined): T[] {
  return (inserts ?? []).filter(isEq)
}

export type EqBypassState = 'none' | 'off' | 'on' | 'mixed'
/** 'none' = no EQ insert; 'on' = every EQ insert bypassed; 'mixed' = some. */
export function eqBypassState(inserts: readonly MusicInsert[] | undefined): EqBypassState {
  const eqs = eqInserts(inserts)
  if (eqs.length === 0) return 'none'
  const n = eqs.filter((i) => i.bypass).length
  return n === 0 ? 'off' : n === eqs.length ? 'on' : 'mixed'
}

/**
 * BYP: every EQ insert of the strip bypassed (or, when all already are, all back on) as ONE `setInserts` command, so one
 * undo step. Null when the strip has no EQ insert or is locked. Other inserts are carried unchanged.
 */
export function eqBypassCommand(target: string, inserts: readonly MusicInsert[] | undefined, locked = false): MusicCommand | null {
  const state = eqBypassState(inserts)
  if (state === 'none' || locked) return null
  const bypass = state !== 'on'
  return {
    op: 'setInserts',
    target,
    inserts: (inserts ?? []).map((i) => (isEq(i) ? { ...i, bypass } : i)),
    label: bypass ? 'Bypass EQ' : 'EQ on'
  }
}

/** Mini EQ box in SVG user units (drawn 1:1 in CSS pixels; 28 px tall per MixerV3-NOTES control sizes). */
export const MINI_EQ_W = 72
export const MINI_EQ_H = 28
/** The mini EQ shows +-MINI_EQ_DB dB. */
export const MINI_EQ_DB = 18

export interface EqMarker { band: number; x: number; y: number; freq: number; gain: number }
export interface MiniEq {
  /** The insert the curve shows (its editor opens from the curve). */
  insertId: string
  type: 'eq' | 'parametricEq'
  bypass: boolean
  /** SVG path inside 0..MINI_EQ_W x 0..MINI_EQ_H (y down). */
  d: string
  /** One per active band (gain away from 0 dB, or a notch), at the band's frequency and gain. */
  markers: EqMarker[]
  /** How many EQ inserts the strip has (the curve shows the first). */
  count: number
}

const SHAPES_4 = ['lowShelf', 'peak', 'peak', 'highShelf'] as const

/** Response in dB of the built-in 4-band EQ (engine: band 0 low shelf, 1-2 peaking, 3 high shelf; p[3i] freq, gain, Q). */
export function eq4ResponseDb(params: readonly number[], f: number, rate: number): number {
  let db = 0
  for (let b = 0; b < 4; b++) {
    const freq = Math.min(20000, Math.max(20, params[3 * b] ?? 1000))
    const gain = Math.min(24, Math.max(-24, params[3 * b + 1] ?? 0))
    if (gain === 0) continue
    const q = Math.min(b === 0 || b === 3 ? 4 : 18, Math.max(0.1, params[3 * b + 2] ?? 1))
    const shape = SHAPES_4[b]
    const bq = shape === 'lowShelf' ? lowShelfCoefs(freq, gain, q, rate) : shape === 'highShelf' ? highShelfCoefs(freq, gain, q, rate) : peakCoefs(freq, gain, q, rate)
    db += biquadDb(bq, f, rate)
  }
  return db
}

const LO = 20
const HI = 20000
const xOf = (f: number): number => (Math.log(Math.min(HI, Math.max(LO, f)) / LO) / Math.log(HI / LO)) * MINI_EQ_W
const yOf = (db: number): number => MINI_EQ_H / 2 - (Math.max(-MINI_EQ_DB, Math.min(MINI_EQ_DB, db)) / MINI_EQ_DB) * (MINI_EQ_H / 2)
const r1 = (v: number): string => String(Math.round(v * 10) / 10)

/** The mini EQ of a strip, or null when it has no readable EQ insert. */
export function miniEq(inserts: readonly MusicInsert[] | undefined, rate = 48000, points = 61): MiniEq | null {
  const eqs = eqInserts(inserts)
  const ins = eqs[0]
  if (!ins) return null
  const type = ins.type as 'eq' | 'parametricEq'
  const p = fullParams(type, ins.params)
  const response = (f: number): number => (type === 'eq' ? eq4ResponseDb(p, f, rate) : peqResponseDb(p, f, rate))
  const d = logFreqs(points, LO, HI).map((f, i) => `${i ? 'L' : 'M'}${r1(xOf(f))} ${r1(yOf(response(f)))}`).join(' ')
  const markers: EqMarker[] = []
  if (type === 'eq') {
    for (let b = 0; b < 4; b++) {
      const freq = p[3 * b] ?? 1000
      const gain = p[3 * b + 1] ?? 0
      if (gain !== 0) markers.push({ band: b + 1, x: Math.round(xOf(freq) * 10) / 10, y: Math.round(yOf(gain) * 10) / 10, freq, gain })
    }
  } else {
    for (let b = 0; b < PEQ_BANDS; b++) {
      const band = peqBand(p, b)
      const active = band.shape === 4 || (band.shape > 0 && band.gain !== 0)
      if (!active) continue
      const gain = band.shape === 4 ? -MINI_EQ_DB : band.gain
      markers.push({ band: b + 1, x: Math.round(xOf(band.freq) * 10) / 10, y: Math.round(yOf(gain) * 10) / 10, freq: band.freq, gain: band.shape === 4 ? -Infinity : band.gain })
    }
  }
  return { insertId: (ins as MusicInsert).id, type, bypass: (ins as MusicInsert).bypass, d, markers, count: eqs.length }
}

/** Words for one marker ("Band 2: 400 Hz, +3.0 dB"). */
export function markerLabel(m: EqMarker): string {
  const hz = m.freq >= 1000 ? `${Math.round(m.freq / 100) / 10} kHz` : `${Math.round(m.freq)} Hz`
  const gain = Number.isFinite(m.gain) ? `${m.gain > 0 ? '+' : ''}${m.gain.toFixed(1)} dB` : 'notch'
  return `Band ${m.band}: ${hz}, ${gain}`
}

/** Chain position of the strip's first gate insert (the engine reports gain reduction per position), or -1. */
export function gatePosition(inserts: readonly Pick<MusicInsert, 'type' | 'params'>[] | undefined): number {
  return (inserts ?? []).findIndex((i) => i.type === 'gate' && !insertUnavailable(i))
}
