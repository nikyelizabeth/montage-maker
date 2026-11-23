import type { ExportRequest } from '../../../shared/exportFormats'
import type { OutputTarget } from '../../../shared/outputTarget'
import type { Project } from '../../../shared/types'
import type { VariationJobPlan } from '../../../shared/variations/exportPreset'
import type { AfterExport } from './afterExport'
import { enqueueRenderJob } from './renderEnqueue'

export interface VariationBatchResult {
  queued: { variationId: string; id: string }[]
  failed: { variationId: string; message: string }[]
}

/**
 * Queue one render job per planned variation (`planVariationBatch`). Each job renders its pinned effective project,
 * is named `<base> - <variation>` and uses collision `number`, so nothing existing is ever overwritten. A failed job
 * does not stop the others; the caller shows what was queued and what failed.
 */
export async function enqueueVariationBatch(
  jobs: readonly VariationJobPlan[],
  skip: string[],
  baseRequest: ExportRequest | null,
  shownTarget: OutputTarget,
  after: AfterExport
): Promise<VariationBatchResult> {
  const out: VariationBatchResult = { queued: [], failed: [] }
  for (const job of jobs) {
    const project = JSON.parse(job.pinned) as Project
    const request = { ...(baseRequest ?? { scope: 'whole' as const }), name: job.fileStem, collision: 'number' as const } as ExportRequest
    const res = await enqueueRenderJob(project, skip, request, shownTarget, after)
    if (res.ok) out.queued.push({ variationId: job.variationId, id: res.id })
    else out.failed.push({ variationId: job.variationId, message: res.message })
  }
  return out
}
