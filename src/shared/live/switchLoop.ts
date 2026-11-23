/**
 * One evaluator tick for auto scene-switch (LV-8 cp3). Pure: all inputs are injected so it is testable without React.
 * It never starts Go Live or touches the network; applying a `switch` goes through the caller's normal scene-take path.
 */
import { evaluateSwitch, noteProgramScene } from './switchRules'
import type { LiveSwitchConfig, LiveSwitchDecision, LiveSwitchState } from './switchRules'

export interface SwitchTickDeps {
  nowMs: number
  cfg: LiveSwitchConfig
  state: LiveSwitchState
  sceneIds: readonly string[]
  /** Peak 0..1 per running source (from the existing live meters; no second audio engine). */
  peaks: Record<string, number>
  /** Read-only focused app/window title; '' when the platform cannot tell. */
  focusedApp: string
  activity: boolean
  locked: boolean
  /** Normal scene-take path. Returns false when the take was refused. */
  takeScene: (sceneId: string) => boolean
}

export const peakToDb = (p: number): number => (p > 0 && Number.isFinite(p) ? 20 * Math.log10(Math.min(p, 1)) : -120)

export function runSwitchTick(d: SwitchTickDeps): { state: LiveSwitchState; decision: LiveSwitchDecision } {
  const levelsDb: Record<string, number> = {}
  for (const [id, p] of Object.entries(d.peaks)) levelsDb[id] = peakToDb(p)
  const r = evaluateSwitch(d.cfg, d.state, {
    nowMs: d.nowMs, levelsDb, focusedApp: d.focusedApp, activity: d.activity, locked: d.locked
  }, d.sceneIds)
  if (r.decision.action === 'switch') {
    if (!d.takeScene(r.decision.sceneId)) return { state: r.state, decision: { action: 'refuse', reason: 'Scene take refused' } }
    return { state: noteProgramScene(r.state, r.decision.sceneId, d.nowMs), decision: r.decision }
  }
  return r
}
