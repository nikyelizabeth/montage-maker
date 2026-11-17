/**
 * Sample pencil (1.6.14): window side. Commits one stroke as an offline history step
 * (one undo) through the existing clip-offline derive path so preview and export share
 * `renderHistory`. Protected audio stays encrypted (same path as other offline processes).
 */
import { historyOf } from '../../../shared/music/clipOffline'
import { appendStep, removeStep, type OfflineHistory } from '../../../shared/music/offlineProcess'
import {
  SAMPLE_PENCIL_LABS_ID,
  appendStroke,
  buildSamplePencilOp,
  samplePencilZoomReady,
  strokeFromDraw,
  type SamplePencilStroke
} from '../../../shared/music/samplePencil'
import { readMusic } from '../../../shared/music/model'
import { DEFAULT_PPS } from '../../../shared/music/arrangementView'
import { applyClipOffline, type OfflineOutcome } from './clipOffline'
import { getState } from './project'
import { useSyncExternalStore } from 'react'

export { SAMPLE_PENCIL_LABS_ID, samplePencilZoomReady }

export type SamplePencilOutcome = OfflineOutcome

/** Arrangement publishes its pixels-per-second so the pencil zoom gate can read it (UI state only). */
let arrangementPps = DEFAULT_PPS
const ppsListeners = new Set<() => void>()

export function publishArrangementPps(pps: number): void {
  const next = typeof pps === 'number' && Number.isFinite(pps) ? pps : DEFAULT_PPS
  if (next === arrangementPps) return
  arrangementPps = next
  ppsListeners.forEach((l) => l())
}

export function getArrangementPps(): number {
  return arrangementPps
}

export function useArrangementPps(): number {
  return useSyncExternalStore(
    (l) => {
      ppsListeners.add(l)
      return () => void ppsListeners.delete(l)
    },
    getArrangementPps
  )
}

/** In-app check hook (MM_TEST_HOOKS): force arrangement pps for the zoom gate without pixel-clicking Zoom in. */
if (typeof window !== 'undefined') {
  const w = window as unknown as { __mmSamplePencil?: { publishPps: (pps: number) => void; getPps: () => number } }
  w.__mmSamplePencil = { publishPps: publishArrangementPps, getPps: getArrangementPps }
}

function newStepId(): string {
  return `sp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Strokes currently stored on the clip as sample-pencil offline steps (flattened, in order). */
export function strokesOfClip(clipId: string): SamplePencilStroke[] {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return []
  let clip
  for (const t of read.section.tracks) {
    const c = (t.clips ?? []).find((x) => x.id === clipId)
    if (c) {
      clip = c
      break
    }
  }
  if (!clip) return []
  const out: SamplePencilStroke[] = []
  for (const s of historyOf(clip)) {
    if (!s.enabled || s.op.type !== 'samplePencil') continue
    for (const st of s.op.strokes) out.push({ at: st.at, channel: st.channel, values: st.values.slice() })
  }
  return out
}

/**
 * Commit one freehand draw as a new offline sample-pencil step (one undo).
 * `points` are clip-local sample index → value; `channel` is 0-based or -1 for all.
 */
export async function commitSamplePencilStroke(
  clipId: string,
  points: readonly { sample: number; value: number }[],
  channel: number
): Promise<SamplePencilOutcome> {
  const stroke = strokeFromDraw(points, channel)
  if (!stroke) return { ok: false, problem: 'Draw at least one sample between -1 and 1.' }
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return { ok: false, problem: 'This project has no editable music section.' }
  let clip
  for (const t of read.section.tracks) {
    const c = (t.clips ?? []).find((x) => x.id === clipId)
    if (c) {
      clip = c
      break
    }
  }
  if (!clip) return { ok: false, problem: 'Select an audio clip first.' }
  const now = historyOf(clip)
  // Prefer extending the last enabled sample-pencil step when it still has room; else append a new step.
  const last = [...now].reverse().find((s) => s.enabled && s.op.type === 'samplePencil')
  let next: OfflineHistory
  if (last && last.op.type === 'samplePencil') {
    const added = appendStroke(last.op.strokes, stroke)
    if (!added.ok) {
      const step = appendStep(now, newStepId(), buildSamplePencilOp([stroke]))
      if (!step.ok) return { ok: false, problem: step.reason.charAt(0).toUpperCase() + step.reason.slice(1) + '.' }
      next = step.history
    } else {
      next = now.map((s) => (s.id === last.id ? { ...s, op: buildSamplePencilOp(added.strokes) } : s))
    }
  } else {
    const step = appendStep(now, newStepId(), buildSamplePencilOp([stroke]))
    if (!step.ok) return { ok: false, problem: step.reason.charAt(0).toUpperCase() + step.reason.slice(1) + '.' }
    next = step.history
  }
  return applyClipOffline(clipId, next)
}

/** Remove every sample-pencil step from the clip history (one undo via apply). Other offline steps stay. */
export async function clearSamplePencil(clipId: string): Promise<SamplePencilOutcome> {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return { ok: false, problem: 'This project has no editable music section.' }
  let clip
  for (const t of read.section.tracks) {
    const c = (t.clips ?? []).find((x) => x.id === clipId)
    if (c) {
      clip = c
      break
    }
  }
  if (!clip) return { ok: false, problem: 'Select an audio clip first.' }
  let h = historyOf(clip)
  const ids = h.filter((s) => s.op.type === 'samplePencil').map((s) => s.id)
  if (ids.length === 0) return { ok: true, message: 'No sample pencil edits on this clip.' }
  for (const id of ids) {
    const r = removeStep(h, id)
    if (!r.ok) return { ok: false, problem: r.reason.charAt(0).toUpperCase() + r.reason.slice(1) + '.' }
    h = r.history
  }
  return applyClipOffline(clipId, h)
}
