import { checkBeforeExport, loudnessFix, type CheckInput, type Finding, type LoudnessInfo } from '../../../shared/assistant/preExport'
import type { Batch } from '../../../shared/oplayer/types'
import type { Project } from '../../../shared/types'
import { applyOps } from './ops'

export interface ExportCheckResult {
  findings: Finding[]
  loudness: Record<string, LoudnessInfo>
}

/** Runs the L6 checks on the open project; loudness numbers come from main (the Library's analysis never reaches the window). */
export async function runExportChecks(project: Project): Promise<ExportCheckResult> {
  const ids = [...new Set(project.audio.map((a) => a.assetId).filter((x): x is string => !!x))]
  const loudness: Record<string, LoudnessInfo> = ids.length ? await window.api.assistant.loudness(ids).catch(() => ({})) : {}
  const input: CheckInput = { project, loudness }
  return { findings: checkBeforeExport(input), loudness }
}

/** The fix for a finding as a batch, or null when none exists. */
export const fixFor = (project: Project, finding: Finding, loudness: Record<string, LoudnessInfo>): Batch | null => loudnessFix(project, finding, loudness)

/** Applies a fix as the person's own action: one undo step. */
export async function applyFix(batch: Batch): Promise<boolean> {
  const r = await applyOps(batch, 'user')
  return r.ok
}
