import type { OffloadReport } from '../../../shared/ingest/types'
import { getState } from './project'

/** File › Import › Ingest: offload a card. Main picks folders, copies and verifies; this only asks and shows. */
export interface PickReply {
  cancelled?: boolean
  path?: string
  files?: number
  bytes?: number
  error?: string
}
export interface IngestProgress {
  file: string
  doneFiles: number
  totalFiles: number
  doneBytes: number
  totalBytes: number
}

export const pickIngestFolder = async (kind: 'source' | 'dest'): Promise<PickReply> => (await window.api.ingestPick(kind)) as PickReply
export const cancelIngest = (): Promise<void> => window.api.ingestCancel()
export const ejectIngestCard = async (): Promise<{ ok: boolean; error?: string }> => (await window.api.ingestEject()) as { ok: boolean; error?: string }
export const onIngestProgress = (cb: (p: IngestProgress) => void): (() => void) => window.api.onIngestProgress(cb)

export async function runIngest(req: { source: string; destinations: string[]; organise: string; camera: string }): Promise<OffloadReport> {
  const protectedBy = getState().protection?.id ?? null
  return (await window.api.ingestRun({ ...req, camera: req.camera.trim() || null }, protectedBy)) as OffloadReport
}

export const formatBytes = (n: number): string => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(0, Math.round(n / 1e3))} KB`)
