import type { Arrangement, ClipInstance } from '../montage/model'
import { fpsToRational, secondsToFrames, type Fps } from '../music/timebase'
import { lowerSwitchPlan, resolveSwitchPlan } from './multicamSwitch'

/**
 * Multicam expansion (MC-switch-export): a clip with `multicamRef` plays its window [in, in + duration) of a
 * group's switch plan. The window is cut from the SAME frame-exact plan (`resolveSwitchPlan` ->
 * `lowerSwitchPlan`) preview and export both read, and each span becomes an ordinary clip (the host's
 * settings, the angle's source, source `in`). Missing/offline angles leave a gap (black), never a substitute.
 * Reference-audio continuity (audioMode 'reference') is NOT yet separate from the video span: a span plays its
 * angle's own sound (recorded as the next step). Pure; never mutates the input.
 */

const round9 = (n: number): number => Math.round(n * 1e9) / 1e9
const DEFAULT_FPS: Fps = { num: 30, den: 1 }

export const projectFps = (render: { fps?: number } | undefined): Fps => (render?.fps ? fpsToRational(render.fps) : null) ?? DEFAULT_FPS

export interface MulticamExpandOptions {
  fps: Fps
  /** `MediaItem.id`s that exist / are reachable (absent: all). */
  available?: ReadonlySet<string>
  online?: ReadonlySet<string>
}

function expandClip(a: Arrangement, c: ClipInstance, o: MulticamExpandOptions): ClipInstance[] | null {
  const group = a.multicam?.find((g) => g.id === c.multicamRef)
  if (!group) return null
  const win0 = c.in ?? 0
  const win1 = round9(win0 + c.duration)
  const frames = secondsToFrames(win1, o.fps, 'ceil')
  const plan = resolveSwitchPlan(group, { fps: o.fps, frames, audioMode: group.audioMode === 'follow' ? 'follow' : 'reference', available: o.available, online: o.online })
  const out: ClipInstance[] = []
  for (const sp of lowerSwitchPlan(group, plan, o.fps).video) {
    const s0 = Math.max(sp.start, win0)
    const s1 = Math.min(round9(sp.start + sp.duration), win1)
    if (s1 - s0 <= 1e-9) continue
    const k: ClipInstance = JSON.parse(JSON.stringify(c))
    delete k.multicamRef
    k.id = `${c.id}.${sp.angleId}.${Math.round(s0 * 1e6)}`
    k.sourceId = sp.sourceId
    k.start = round9(c.start + (s0 - win0))
    k.duration = round9(s1 - s0)
    k.in = round9(sp.in + (s0 - sp.start))
    if (k.hold > k.duration) k.hold = k.duration
    out.push(k)
  }
  return out
}

/** The arrangement with every `multicamRef` clip replaced by its per-angle clips. Unchanged object when there are none. */
export function expandMulticam(a: Arrangement, o: MulticamExpandOptions): Arrangement {
  if (!a.multicam?.length || !a.scenes.some((s) => s.panels.some((p) => p.clips.some((c) => c.multicamRef)))) return a
  return {
    ...a,
    scenes: a.scenes.map((s) => ({
      ...s,
      panels: s.panels.map((p) => {
        if (!p.clips.some((c) => c.multicamRef)) return p
        const clips: ClipInstance[] = []
        for (const c of p.clips) {
          const ex = c.multicamRef ? expandClip(a, c, o) : null
          if (ex) clips.push(...ex)
          else clips.push(c)
        }
        return { ...p, clips: clips.sort((x, y) => x.start - y.start) }
      })
    }))
  }
}
