/**
 * Match frame / reverse match frame command bodies (1.6.18 CE-match-frame). View-only: opens the source
 * monitor and moves playheads; no undo. Pure mapping lives in shared/montage/matchFrame.ts.
 */
import { allRefs, locate, refKey, type ClipRef } from '../../../shared/montage/edit'
import {
  NO_USE_MESSAGE,
  nextUseTime,
  sourceTimeAtProgram,
  sourceUsesOnClips,
  type MatchClip
} from '../../../shared/montage/matchFrame'
import type { Arrangement, ScenePanel } from '../../../shared/montage/model'
import { activePreview } from '../preview/active'
import * as store from './project'
import { getSelection, setSelection } from './selection'
import {
  getLastMatchedSource,
  getSourceMonitorId,
  getSourceMonitorTime,
  openSourceMonitor,
  setLastMatchedSource,
  setPendingSourceSeek
} from './sourceMonitor'

export type MatchFrameResult = { ok: true; note: string } | { ok: false; note: string }

const playheadNow = (): number => activePreview()?.now() ?? 0

/** Absolute program time for a local offset inside a clip. */
function absOf(sceneStart: number, panel: ScenePanel, clipStart: number, local: number): number {
  return sceneStart + clipStart + local - panel.offset
}

function clipsUnderPlayhead(a: Arrangement, t: number): ClipRef[] {
  const scene = a.scenes.find((s) => t >= s.start - 1e-9 && t < s.start + s.duration - 1e-9)
  if (!scene) return []
  const local = t - scene.start
  return allRefs(a, (s, p, c) => s.id === scene.id && c.start < local + p.offset + 1e-9 && c.start + c.duration > local + p.offset + 1e-9)
}

function pickClip(under: ClipRef[]): ClipRef | null {
  if (!under.length) return null
  const keys = getSelection().keys
  const chosen = under.find((r) => keys.has(refKey(r)))
  return chosen ?? under[under.length - 1]!
}

/** Match frame: source monitor at the source frame under the program playhead. */
export function applyMatchFrame(): MatchFrameResult {
  const p = store.getState().project
  const a = p.arrangement
  const fps = p.render.fps
  const t = playheadNow()
  const ref = pickClip(clipsUnderPlayhead(a, t))
  if (!ref) return { ok: false, note: 'Move the playhead onto a clip to match frame.' }
  const loc = locate(a, ref)
  if (!loc || !loc.clip.sourceId) return { ok: false, note: 'The clip under the playhead has no source.' }
  const item = p.media.find((m) => m.id === loc.clip.sourceId)
  if (!item || item.missing) return { ok: false, note: 'The source media is missing.' }
  const laneLocal = t - loc.scene.start + loc.panel.offset - loc.clip.start
  const src = sourceTimeAtProgram(loc.clip, laneLocal, fps, item.naturalDuration ?? null)
  if (src === null) return { ok: false, note: 'No source frame at the playhead.' }
  openSourceMonitor(item.id)
  setPendingSourceSeek(src)
  setLastMatchedSource(item.id, src)
  setSelection([refKey(ref)], refKey(ref))
  return { ok: true, note: `Matched source at ${src.toFixed(3)}s` }
}

/** Source time for reverse match: live source-monitor time, else last match, else 0 on the open item. */
function reverseSourceTime(mediaId: string): number {
  if (getSourceMonitorId() === mediaId) {
    const live = getSourceMonitorTime()
    if (Number.isFinite(live) && live >= 0) return live
  }
  const last = getLastMatchedSource()
  if (last && last.mediaId === mediaId) return last.srcT
  return 0
}

/**
 * Reverse match frame: next timeline use of the source-monitor frame (wraps). Ctrl K lists Match frame /
 * Reverse match frame; the note names use N of M.
 */
export function applyReverseMatchFrame(): MatchFrameResult {
  const p = store.getState().project
  const a = p.arrangement
  const fps = p.render.fps
  const mediaId = getSourceMonitorId()
  if (!mediaId) return { ok: false, note: 'Open a clip in the source monitor first (or match frame).' }
  const item = p.media.find((m) => m.id === mediaId)
  if (!item) return { ok: false, note: 'The source media is missing.' }
  const srcT = reverseSourceTime(mediaId)
  const natural = item.naturalDuration ?? null

  type Hit = { abs: number; key: string }
  const hits: Hit[] = []
  for (const scene of a.scenes) {
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null) continue
      for (const clip of panel.clips) {
        if (clip.sourceId !== mediaId) continue
        const mc: MatchClip & { id: string } = { ...clip, id: clip.id }
        for (const use of sourceUsesOnClips([mc], mediaId, srcT, fps, natural)) {
          hits.push({
            abs: absOf(scene.start, panel, clip.start, use.localSec),
            key: refKey({ scene: scene.id, panel: panel.id, clip: clip.id })
          })
        }
      }
    }
  }
  if (!hits.length) return { ok: false, note: NO_USE_MESSAGE }
  hits.sort((x, y) => x.abs - y.abs)
  const times = hits.map((h) => h.abs)
  const after = playheadNow()
  const next = nextUseTime(times, after)
  if (next === null) return { ok: false, note: NO_USE_MESSAGE }
  const hit = hits.find((h) => Math.abs(h.abs - next) < 1e-6) ?? hits[0]!
  const index = hits.findIndex((h) => h === hit) + 1
  activePreview()?.seek(hit.abs)
  setSelection([hit.key], hit.key)
  setLastMatchedSource(mediaId, srcT)
  return { ok: true, note: `Use ${index} of ${hits.length}` }
}
