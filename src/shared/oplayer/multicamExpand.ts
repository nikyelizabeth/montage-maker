import type { Arrangement, ClipInstance } from '../montage/model'
import { fpsToRational, secondsToFrames, type Fps } from '../music/timebase'
import { lowerSwitchPlan, resolveSwitchPlan } from './multicamSwitch'

/**
 * Multicam expansion (MC-switch-export): a clip with `multicamRef` plays its window [in, in + duration) of a
 * group's switch plan. The window is cut from the SAME frame-exact plan (`resolveSwitchPlan` ->
 * `lowerSwitchPlan`) preview and export both read, and each span becomes an ordinary clip (the host's
 * settings, the angle's source, source `in`). Missing/offline angles leave a gap (black), never a substitute.
 * Sound follows the plan's AUDIO angle, not the picture span: where it differs from the picture's source the
 * clip carries a derived `audioFrom` ({sourceId, in}) that `audioEvents` reads (reference audio stays
 * continuous across cuts); no audio angle there = `muteAudio`. Pure; never mutates the input.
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
  const lowered = lowerSwitchPlan(group, plan, o.fps)
  const audio = lowered.audio
  for (const sp of lowered.video) {
    const s0 = Math.max(sp.start, win0)
    const s1 = Math.min(round9(sp.start + sp.duration), win1)
    if (s1 - s0 <= 1e-9) continue
    // Split the picture span where the sound span changes, so each piece has one sound source (or none).
    const cuts = [s0]
    for (const as of audio) for (const b of [as.start, round9(as.start + as.duration)]) if (b > s0 + 1e-9 && b < s1 - 1e-9) cuts.push(b)
    cuts.push(s1)
    cuts.sort((x, y) => x - y)
    for (let i = 0; i + 1 < cuts.length; i++) {
      const t0 = cuts[i]
      const t1 = cuts[i + 1]
      if (t1 - t0 <= 1e-9) continue
      const k: ClipInstance = JSON.parse(JSON.stringify(c))
      delete k.multicamRef
      k.id = `${c.id}.${sp.angleId}.${Math.round(t0 * 1e6)}`
      k.sourceId = sp.sourceId
      k.start = round9(c.start + (t0 - win0))
      k.duration = round9(t1 - t0)
      k.in = round9(sp.in + (t0 - sp.start))
      if (k.hold > k.duration) k.hold = k.duration
      // Sound: the plan's audio angle at this time (reference = one continuous angle). Missing = silent, never another angle.
      const as = audio.find((x) => x.start <= t0 + 1e-9 && round9(x.start + x.duration) >= t1 - 1e-9)
      if (!as) k.muteAudio = true
      else {
        const ain = round9(as.in + (t0 - as.start))
        if (as.sourceId !== sp.sourceId || Math.abs(ain - k.in) > 1e-6) k.audioFrom = { sourceId: as.sourceId, in: ain }
      }
      out.push(k)
    }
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
