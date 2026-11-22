import type { SyncResult } from '../../../shared/ingest/sync'

/** Clip sync: main picks the files and analyses them; this only asks and shows. Nothing is applied to the project here. */
export interface SyncPickReply { cancelled?: boolean; items: { id: string; name: string }[] }
export interface SyncReply { error?: string; results: SyncResult[]; report?: string }

export const pickSyncFiles = async (kind: 'video' | 'recorder'): Promise<SyncPickReply> => (await window.api.ingestSyncPick(kind)) as SyncPickReply
export const runSyncAnalysis = async (): Promise<SyncReply> => (await window.api.ingestSync()) as SyncReply
export const cancelSyncAnalysis = (): Promise<void> => window.api.ingestSyncCancel()

export const METHOD_LABEL: Record<SyncResult['method'], string> = { timecode: 'Timecode', bwf: 'BWF time reference', waveform: 'Waveform' }
export const STATUS_LABEL: Record<SyncResult['status'], string> = { matched: 'Matched', ambiguous: 'Ambiguous', mismatch: 'No match', missing: 'Missing' }

/** Offset as a signed seconds label; an empty string when there is none. */
export const offsetLabel = (r: SyncResult): string => (r.offsetSec === null ? '' : `${r.offsetSec >= 0 ? '+' : '−'}${Math.abs(r.offsetSec).toFixed(3)} s`)
