/**
 * Per-item diff between two branch documents (BRANCH-core). Units are the things with stable ids:
 * tracks (a scene's panel lane without its clips), clips, texts, layers, the audio mix and the opaque music section.
 * Everything else in the arrangement (scene timing, markers, lyrics, multicam...) is one `structure` unit: it is
 * reported but never merged in this version. Pure.
 */
import { hashValue } from '../conflicts/model'
import type { BranchDoc } from './model'

export type UnitKind = 'track' | 'clip' | 'text' | 'layer' | 'mix' | 'instrument' | 'structure'
export type DiffKind = 'added' | 'removed' | 'changed' | 'moved'

export interface Unit {
  key: string
  unit: UnitKind
  id: string
  /** Where it lives (clips: `<scene>/<panel>`; tracks: `<scene>`). */
  loc?: string
  value: unknown
  /** Fingerprint of value + location (a move changes it). */
  hash: string
}

export interface DiffEntry {
  key: string
  unit: UnitKind
  id: string
  kind: DiffKind
  /** A clip that both moved to another track and was edited reports `changed` with `moved: true`. */
  moved?: boolean
}

export const trackKey = (sceneId: string, panelId: string): string => `track:${sceneId}/${panelId}`

/** Every unit of a document, keyed. Deterministic. */
export function unitsOf(doc: BranchDoc): Map<string, Unit> {
  const out = new Map<string, Unit>()
  const put = (key: string, unit: UnitKind, id: string, value: unknown, loc?: string): void => {
    out.set(key, { key, unit, id, value, ...(loc ? { loc } : {}), hash: hashValue({ value, loc: loc ?? null }) })
  }
  const a = doc.arrangement
  for (const s of a.scenes) {
    for (const p of s.panels) {
      const { clips, ...track } = p
      put(trackKey(s.id, p.id), 'track', p.id, track, s.id)
      for (const c of clips) put(`clip:${c.id}`, 'clip', c.id, c, `${s.id}/${p.id}`)
    }
  }
  for (const t of a.texts ?? []) put(`text:${t.id}`, 'text', t.id, t)
  for (const l of a.layers ?? []) put(`layer:${l.id}`, 'layer', l.id, l)
  if (doc.audioMix) put('mix:master', 'mix', 'master', doc.audioMix)
  if (doc.music && Object.keys(doc.music).length) put('instrument:music', 'instrument', 'music', doc.music)
  const { scenes, texts: _t, layers: _l, ...rest } = a
  void _t
  void _l
  put(
    'structure:arrangement',
    'structure',
    'arrangement',
    { ...rest, scenes: scenes.map((s) => ({ ...s, panels: s.panels.map((p) => ({ id: p.id })) })) }
  )
  return out
}

/** `b` relative to `a`: what was added, removed, changed or moved. Sorted by key. */
export function diffDocs(a: BranchDoc, b: BranchDoc): DiffEntry[] {
  const ua = unitsOf(a)
  const ub = unitsOf(b)
  const out: DiffEntry[] = []
  for (const key of [...new Set([...ua.keys(), ...ub.keys()])].sort()) {
    const x = ua.get(key)
    const y = ub.get(key)
    if (x && y && x.hash === y.hash) continue
    if (!x && y) out.push({ key, unit: y.unit, id: y.id, kind: 'added' })
    else if (x && !y) out.push({ key, unit: x.unit, id: x.id, kind: 'removed' })
    else if (x && y) {
      const relocated = x.loc !== y.loc
      const valueSame = hashValue(x.value) === hashValue(y.value)
      if (relocated && valueSame) out.push({ key, unit: y.unit, id: y.id, kind: 'moved' })
      else out.push({ key, unit: y.unit, id: y.id, kind: 'changed', ...(relocated ? { moved: true } : {}) })
    }
  }
  return out
}
