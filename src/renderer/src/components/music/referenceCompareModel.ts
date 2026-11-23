/**
 * MIX-v3-ref-sidechain (Mixer V3.2 Top-30 item 23; board MixerV3-mastering.png REFERENCE COMPARISON card): the reference and
 * mix profiles measured by Reference match, shared between that panel (Tools dock) and the Mastering console card. Memory only,
 * per window, tied to the open document (a profile from another project is never shown). Never saved, never changes audio.
 */
import { useSyncExternalStore } from 'react'
import { getDocumentSerial } from '../../store/project'
import { compareProfiles, type ReferenceProfile } from './referenceMatch'

export interface ReferenceProfiles { ref: ReferenceProfile | null; mix: ReferenceProfile | null }

const EMPTY: ReferenceProfiles = { ref: null, mix: null }
let held: { serial: number; profiles: ReferenceProfiles } = { serial: -1, profiles: EMPTY }
const subs = new Set<() => void>()

/** Profiles for the open document (empty after a project switch). */
export function referenceProfiles(): ReferenceProfiles {
  return held.serial === getDocumentSerial() ? held.profiles : EMPTY
}

export function setReferenceProfiles(patch: Partial<ReferenceProfiles>): void {
  held = { serial: getDocumentSerial(), profiles: { ...referenceProfiles(), ...patch } }
  for (const f of subs) f()
}

export const useReferenceProfiles = (): ReferenceProfiles =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, referenceProfiles)

export interface RefCardItem { id: 'lufs' | 'width' | 'tone'; label: string; enabled: boolean; title: string; reading: string | null }
export interface RefCardModel { refLabel: string; refTitle: string; loaded: boolean; items: RefCardItem[]; readout: string }

const short = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const signed = (v: number, unit: string): string => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(1)} ${unit}`
const OPEN = 'Opens Reference match, where the suggested master moves are ticked and applied as one undo step.'

/**
 * The card's text from what was really measured. Without a reference or a mix measurement every compare button is disabled with
 * the step that is missing; nothing is estimated. Listening to the reference itself is not built (the A/B button says so).
 */
export function referenceCard(p: ReferenceProfiles): RefCardModel {
  const { ref, mix } = p
  const refLabel = ref ? `Ref A · ${short(ref.name, 18)}` : 'Ref A · none'
  const refTitle = ref ? `Reference: ${ref.name} (measured, ${Math.round(ref.seconds)} s). Click to measure another one.` : 'Measure a reference recording (WAV, FLAC, MP3, AAC, OGG) to compare with the mix'
  const labels = { lufs: 'Match LUFS', width: 'Width', tone: 'Tone' } as const
  const ids = ['lufs', 'width', 'tone'] as const
  if (!ref || !mix) {
    const why = !ref ? 'Measure a reference first (Ref A)' : 'Measure the mix first: capture the master while it plays, or measure a bounced mix (Reference match)'
    return { refLabel, refTitle, loaded: ref !== null, items: ids.map((id) => ({ id, label: labels[id], enabled: false, title: why, reading: null })), readout: !ref ? 'No reference measured' : 'Mix not measured yet' }
  }
  const cmp = compareProfiles(mix, ref)
  const tone = cmp.regions.filter((r) => r.diffDb !== null).sort((a, b) => Math.abs(b.diffDb!) - Math.abs(a.diffDb!))[0] ?? null
  const lufs = cmp.loudnessDiff === null ? null : signed(cmp.loudnessDiff, 'LU')
  const width = cmp.widthDiff === null ? null : signed(cmp.widthDiff, 'dB')
  const toneText = tone ? `${tone.label} ${signed(tone.diffDb!, 'dB')}` : null
  const item = (id: RefCardItem['id'], reading: string | null, what: string): RefCardItem => ({
    id, label: labels[id], reading, enabled: reading !== null,
    title: reading === null ? `No ${what} difference could be measured (silent or too short)` : `Reference vs mix ${what}: ${reading}. ${OPEN}`
  })
  const items = [item('lufs', lufs, 'loudness'), item('width', width, 'width'), item('tone', toneText, 'tone (largest region)')]
  const readout = items.filter((x) => x.reading !== null).map((x) => `${x.id === 'lufs' ? 'Loudness' : x.label} ${x.reading}`).join(' · ') || 'No difference could be measured'
  return { refLabel, refTitle, loaded: true, items, readout }
}
