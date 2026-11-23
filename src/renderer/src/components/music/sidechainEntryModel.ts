/**
 * MIX-v3-ref-sidechain (Mixer V3.2 Top-30 item 29; board MixerV3-inspector.png ROUTING "Sidechain…"): what the Inspector's
 * sidechain entry offers for one track. It drives the existing key input of the track's compressor or gate (keyFrom, the same
 * data the effect editor's Key source picker writes); nothing new is routed. Pure: no React, no store.
 */
import { insertUnavailable } from '../../../../shared/audioInserts'
import { insertTakesKey, keySourceCandidates, keyStatus } from '../../../../shared/music/keyRouting'
import type { MusicSection } from '../../../../shared/music/model'
import { INSERT_NAMES, keyedChain, KEY_SOURCE_LABEL } from './fx/insertEditorModel'

export interface SidechainEntry {
  /** The keyed insert the picker drives (a keyed one first, else the first compressor/gate); null = none on this track. */
  insertId: string | null
  /** "Compressor", "Gate" (with "1 of 2" when the track has several keyable effects). */
  insertLabel: string
  value: string | null
  valueName?: string
  options: ReadonlyArray<{ id: string; name: string }>
  /** Why a stored key does not play (it is kept), or null. */
  problem: string | null
  /** Why the entry is disabled, or null when a pick is possible. */
  disabledReason: string | null
}

export const SIDECHAIN_NO_KEYABLE = 'Add a compressor or gate to this track first: only those effects listen to a sidechain key'
export const SIDECHAIN_NOT_TRACK = 'The master has no sidechain key input'

export function sidechainEntry(section: Pick<MusicSection, 'tracks'>, trackId: string): SidechainEntry {
  const none = (why: string): SidechainEntry => ({ insertId: null, insertLabel: '', value: null, options: [], problem: null, disabledReason: why })
  if (trackId === '@master') return none(SIDECHAIN_NOT_TRACK)
  const track = section.tracks.find((t) => t.id === trackId)
  const keyable = (track?.inserts ?? []).filter((x) => insertTakesKey(x.type) && !insertUnavailable(x))
  if (keyable.length === 0) return none(SIDECHAIN_NO_KEYABLE)
  const ins = keyable.find((x) => typeof x.keyFrom === 'string') ?? keyable[0]
  const st = keyStatus(section, trackId, ins.id)
  const name = (id: string): string | undefined => section.tracks.find((t) => t.id === id)?.name
  const base = INSERT_NAMES[ins.type] ?? ins.type
  return {
    insertId: ins.id,
    insertLabel: keyable.length > 1 ? `${base} (${keyable.indexOf(ins) + 1} of ${keyable.length})` : base,
    value: st?.from ?? null,
    valueName: st ? name(st.from) : undefined,
    options: keySourceCandidates(section, trackId, ins.type),
    problem: st && !st.plays ? st.reason : null,
    disabledReason: null
  }
}

/** The setInserts command for a pick (one undo step, "Set key source"), or the reason it is refused. */
export function sidechainPickCommand(section: Pick<MusicSection, 'tracks'>, trackId: string, insertId: string, from: string | null):
  { op: 'setInserts'; target: string; inserts: NonNullable<MusicSection['tracks'][number]['inserts']>; label: string } | { reason: string } {
  const chain = section.tracks.find((t) => t.id === trackId)?.inserts ?? []
  const r = keyedChain(chain, insertId, from)
  return r.ok ? { op: 'setInserts', target: trackId, inserts: r.chain, label: KEY_SOURCE_LABEL } : { reason: r.reason }
}
