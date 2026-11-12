import { withoutFiles } from '../../../shared/montage/generate'
import { libraryChoice, type OutputTarget } from '../../../shared/outputTarget'
import type { ExportRequest } from '../../../shared/exportFormats'
import type { Project } from '../../../shared/types'
import { rememberExport, projectKey, type AfterExport } from './afterExport'
import * as store from './project'

const errorText = (err: unknown): string => String((err as Error)?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export type RenderEnqueueResult = { ok: true; id: string; startedFrom: string } | { ok: false; message: string }

export async function enqueueRenderJob(
  project: Project,
  skip: string[],
  request: ExportRequest | null,
  shownTarget: OutputTarget,
  after: AfterExport
): Promise<RenderEnqueueResult> {
  const drop = new Set(skip)
  const p: Project = withoutFiles(project, drop)
  if (!p.media.length) return { ok: false, message: 'Nothing left to render after skipping the missing files.' }
  try {
    const { protection, filePath } = store.getState()
    const id = await window.api.addRenderJob(p, skip, request ?? undefined, protection?.id ?? null, filePath, libraryChoice(shownTarget))
    const startedFrom = projectKey(filePath, protection?.id ?? null)
    rememberExport(id, after, startedFrom)
    return { ok: true, id, startedFrom }
  } catch (err) {
    return { ok: false, message: errorText(err) }
  }
}
