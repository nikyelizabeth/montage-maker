import { manualOverride, type LiveSwitchState } from '../../../../shared/live/switchRules'

/**
 * Operator program take: cut to `sceneId` and disarm auto-switch until Re-arm (same as scene ListRow).
 * Use for every operator-driven setSceneId cut (list, soundboard scene pad, Apply template, OBS/scene-set apply, Add scene).
 * Do not use for the evaluator `takeScene` path or privacy-curtain system cuts.
 */
export function applyOperatorSceneTake(
  setSwitchState: (updater: (st: LiveSwitchState) => LiveSwitchState) => void,
  setSceneId: (id: string | null) => void,
  sceneId: string,
  nowMs = Date.now()
): void {
  setSwitchState((st) => manualOverride(st, sceneId, nowMs))
  setSceneId(sceneId)
}
