/**
 * FC3: apply tempo-map changes to beat-anchored video clips as one project edit.
 * Conversion rules live in shared/music/timebase.ts + videoAnchors.ts.
 */
import { relocateArrangementClipsAfterTempoChange, setVideoClipAnchor } from '../../../shared/music/videoAnchors'
import { TempoMap, type Fps, type TempoMapData, type TimeAnchorKind } from '../../../shared/music/timebase'
import type { ClipInstance } from '../../../shared/montage/model'
import * as store from './project'

function projectFps(fps: number): Fps {
  if (Math.abs(fps - 29.97) < 0.02) return { num: 30000, den: 1001 }
  if (Math.abs(fps - 23.976) < 0.02) return { num: 24000, den: 1001 }
  if (Math.abs(fps - 59.94) < 0.02) return { num: 60000, den: 1001 }
  const n = Math.round(fps)
  return { num: n > 0 ? n : 30, den: 1 }
}

/** Opt-in: mark a clip beat-anchored from its current absolute start (one undo step). */
export function markClipBeatAnchored(sceneId: string, panelId: string, clipId: string, tempoData: TempoMapData, sampleRate: number): string {
  const p = store.getState().project
  const scene = p.arrangement.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((x) => x.id === panelId)
  const clip = panel?.clips.find((c) => c.id === clipId)
  if (!clip) return 'Clip not found.'
  let tempo: TempoMap
  try {
    tempo = new TempoMap(tempoData, sampleRate)
  } catch (e) {
    return e instanceof Error ? e.message : 'Invalid tempo map.'
  }
  const fps = projectFps(p.render.fps)
  store.edit('Beat-anchor video clip', (d) => {
    const s = d.arrangement.scenes.find((x) => x.id === sceneId)
    const pan = s?.panels.find((x) => x.id === panelId)
    const c = pan?.clips.find((x) => x.id === clipId) as ClipInstance | undefined
    if (!c) return
    setVideoClipAnchor(c, 'beat', tempo, fps)
    d.arrangement.edited = true
  })
  return ''
}

/**
 * After the music tempo map changes: relocate beat-anchored video clips only.
 * Call from the same undo recipe as the tempo edit when doing a cross-studio atomic change,
 * or alone when tempo was already updated.
 */
export function relocateBeatAnchoredClips(beforeData: TempoMapData, afterData: TempoMapData, sampleRate: number): number {
  let moved = 0
  const fps = projectFps(store.getState().project.render.fps)
  store.edit('Relocate beat-anchored video', (d) => {
    const before = new TempoMap(beforeData, sampleRate)
    const after = new TempoMap(afterData, sampleRate)
    moved = relocateArrangementClipsAfterTempoChange(d.arrangement.scenes, before, after, fps)
    if (moved) d.arrangement.edited = true
  })
  return moved
}

export type { TimeAnchorKind }
