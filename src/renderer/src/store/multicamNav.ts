/**
 * Multicam switching, editor side (MC-switch-export): cut the multicam group the selection (or the project's only
 * group) belongs to to an angle at the playhead, step to the next / previous angle, and choose the audio mode.
 * Every change is a `multicam.cut|setAudioMode` op through `applyProjectOps`: one undo step, refusals come back as text.
 */
import type { MulticamAngle, MulticamGroup } from '../../../shared/montage/model'
import { angleState, type AngleState } from '../../../shared/oplayer/multicam'
import type { Project } from '../../../shared/types'
import { projectFps } from '../../../shared/oplayer/multicamExpand'
import { secondsToFrames, type Fps } from '../../../shared/music/timebase'
import { segmentAtFrame, resolveSwitchPlan } from '../../../shared/oplayer/multicamSwitch'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { activePreview } from '../preview/active'
import { registerCommands } from './commands'
import { sayRefusal } from './compoundNav'
import { applyProjectOps } from './ops'
import { getState } from './project'
import { selectedRefs } from './selection'

const run = (label: string, op: string, args: Record<string, unknown>): string | null => {
  const r = applyProjectOps({ v: OPS_VERSION, label, ops: [{ id: 'o1', op, args }] }, 'user')
  return r.ok ? null : `${label}: not done. ${r.error}`
}

/** The group to act on: the one the single selected clip plays, else the only group; null when ambiguous or none. Pure. */
export function targetGroup(project: Project, refs: { scene: string; panel: string; clip: string }[]): MulticamGroup | null {
  const groups = project.arrangement.multicam ?? []
  if (refs.length === 1) {
    const r = refs[0]
    const id = project.arrangement.scenes.find((s) => s.id === r.scene)?.panels.find((p) => p.id === r.panel)?.clips.find((c) => c.id === r.clip)?.multicamRef
    const hit = id ? groups.find((g) => g.id === id) : undefined
    if (hit) return hit
  }
  return groups.length === 1 ? groups[0] : null
}

/** State of an angle's source in this project: no library item = 'absent', file not found on the last check = 'offline'. Pure. */
export function projectAngleState(project: Project, angle: Pick<MulticamAngle, 'sourceId'>): AngleState {
  const ids = new Set(project.media.map((m) => m.id))
  const online = new Set(project.media.filter((m) => !m.missing).map((m) => m.id))
  return angleState(angle, ids, online)
}

/** Why a cut to this angle is refused (a gap would play black/silence), or null when it is ready. Pure. */
export function angleGapReason(project: Project, angle: MulticamAngle, index: number): string | null {
  const st = projectAngleState(project, angle)
  if (st === 'ready') return null
  const name = angle.label ?? `angle ${index + 1}`
  return st === 'offline'
    ? `${name} is offline: its file can't be found. Reconnect it in the Library, then cut to it.`
    : `${name} has no source in this project (it was removed). Cutting to it would leave a gap.`
}

/** Index of the angle showing at group time `t` (0-based), or -1 before the first cut. Pure. */
export function currentAngleIndex(group: MulticamGroup, t: number, fps: Fps): number {
  const frame = secondsToFrames(Math.max(0, t), fps, 'round')
  const plan = resolveSwitchPlan(group, { fps, frames: frame + 1 })
  const seg = segmentAtFrame(plan, frame)
  return seg?.videoAngleId ? group.angles.findIndex((a) => a.id === seg.videoAngleId) : -1
}

/** Playhead (montage time) -> group time: inside a selected multicam clip it is offset by the clip's start and in-point. Pure. */
export function groupTime(project: Project, refs: { scene: string; panel: string; clip: string }[], group: MulticamGroup, now: number): number {
  if (refs.length === 1) {
    const r = refs[0]
    const c = project.arrangement.scenes.find((x) => x.id === r.scene)?.panels.find((p) => p.id === r.panel)?.clips.find((k) => k.id === r.clip)
    if (c?.multicamRef === group.id) return Math.max(0, now - c.start + (c.in ?? 0))
  }
  return now
}

const here = (): { group: MulticamGroup; t: number } | string => {
  const s = getState()
  const group = targetGroup(s.project, selectedRefs())
  if (!group) return (s.project.arrangement.multicam?.length ?? 0) > 1 ? 'Select a multicam clip to choose its group.' : 'This project has no multicam group.'
  const now = activePreview()?.now() ?? 0
  return { group, t: groupTime(s.project, selectedRefs(), group, now) }
}

/** Cuts to angle number `n` (1-based) at the playhead. Returns a refusal message or null. */
export function cutToAngleNumber(n: number): string | null {
  const h = here()
  if (typeof h === 'string') return h
  const angle = h.group.angles[n - 1]
  if (!angle) return `This group has no angle ${n}.`
  const gap = angleGapReason(getState().project, angle, n - 1)
  if (gap) return gap
  return run('Cut to angle', 'multicam.cut', { group: h.group.id, angle: angle.id, at: h.t })
}

/** Cuts to the next (1) or previous (-1) angle at the playhead, wrapping. Returns a refusal message or null. */
export function stepAngle(dir: 1 | -1): string | null {
  const h = here()
  if (typeof h === 'string') return h
  const n = h.group.angles.length
  if (!n) return 'This group has no angles.'
  const fps = projectFps(getState().project.render)
  const cur = currentAngleIndex(h.group, h.t, fps)
  const next = cur < 0 ? (dir === 1 ? 0 : n - 1) : (cur + dir + n) % n
  const gap = angleGapReason(getState().project, h.group.angles[next], next)
  if (gap) return gap
  return run('Cut to angle', 'multicam.cut', { group: h.group.id, angle: h.group.angles[next].id, at: h.t })
}

/** Sets the audio mode of the target group. Returns a refusal message or null. */
export function setAudioMode(mode: 'reference' | 'follow'): string | null {
  const h = here()
  if (typeof h === 'string') return h
  return run('Multicam audio mode', 'multicam.setAudioMode', { group: h.group.id, mode })
}

const RUNNERS: Record<string, () => string | null> = {
  'multicam.nextAngle': () => stepAngle(1),
  'multicam.prevAngle': () => stepAngle(-1),
  'multicam.audioReference': () => setAudioMode('reference'),
  'multicam.audioFollow': () => setAudioMode('follow'),
  ...Object.fromEntries(['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'].map((w, i) => [`multicam.cutAngle${w}`, () => cutToAngleNumber(i + 1)]))
}

/** Binds the Ctrl K commands; called once by the multicam monitor. */
export function registerMulticamCommands(): () => void {
  return registerCommands(Object.fromEntries(Object.entries(RUNNERS).map(([id, fn]) => [id, { run: () => sayRefusal(fn()) }])))
}
