/**
 * Labs track import/export IPC helpers (control plane). Lives in store/ so
 * Arrangement (view) does not grow the UI-layer IPC ratchet. Main never decrypts
 * sealed media — copyMedia is ciphertext/plain byte copy or library reference.
 *
 * The opaque `sourceToken` from readSource is kept here (not in Arrangement) so
 * copyMedia can prove the plan refs came from a project main opened itself.
 */
import {
  extractTrackBundle,
  patchImportCommandMediaRefs,
  planTrackExport,
  type MediaCopyPlanItem,
  type TrackTransferBundle
} from '../../../shared/music/trackTransfer'
import type { MusicCommand, MusicSection } from '../../../shared/music/model'

export type ReadSourceOutcome =
  | {
      ok: true
      section: MusicSection
      protected: boolean
      protectionId: string | null
      sourceToken: string
    }
  | { ok: false; reason: string; needsUnlock?: boolean; cancelled?: boolean }

export type CopyMediaOutcome =
  | {
      ok: true
      destDir: string
      copied: { sourceId: string; destSourceId: string; ref: string; copyMode: string; ok: boolean; reason?: string }[]
      failed: { sourceId: string; destSourceId: string; ref: string; copyMode: string; ok: boolean; reason?: string }[]
    }
  | { ok: false; reason: string }

export type ExportPackageOutcome =
  | { ok: true; file: string; mediaDir: string; copied: number }
  | { ok: false; reason: string; cancelled?: boolean }

type ReadReply = {
  ok?: boolean
  cancelled?: boolean
  reason?: string
  needsUnlock?: boolean
  section?: MusicSection
  protected?: boolean
  protectionId?: string | null
  sourceToken?: string
}

type CopyReply = {
  ok?: boolean
  reason?: string
  destDir?: string
  copied?: CopyMediaOutcome extends { ok: true } ? CopyMediaOutcome['copied'] : never
  failed?: CopyMediaOutcome extends { ok: true } ? CopyMediaOutcome['failed'] : never
}

type ExportReply = {
  ok?: boolean
  cancelled?: boolean
  reason?: string
  file?: string
  mediaDir?: string
  copied?: number
}

/** Last sourceToken from a successful readSource (per renderer); cleared on failure. */
let lastSourceToken: string | null = null

/** Open-dialog + read source project music section (unlock required when sealed). */
export async function readSourceProjectMusicIpc(): Promise<ReadSourceOutcome> {
  const r = (await window.api.audio.trackTransfer.readSource()) as ReadReply | undefined
  if (!r) {
    lastSourceToken = null
    return { ok: false, reason: 'The app did not answer.' }
  }
  if (r.cancelled) {
    lastSourceToken = null
    return { ok: false, reason: 'cancelled', cancelled: true }
  }
  if (r.ok === false || !r.section) {
    lastSourceToken = null
    return { ok: false, reason: r.reason ?? 'Could not read the project', needsUnlock: r.needsUnlock }
  }
  if (typeof r.sourceToken !== 'string' || !r.sourceToken) {
    lastSourceToken = null
    return { ok: false, reason: 'Source token missing from main; import cannot continue safely.' }
  }
  lastSourceToken = r.sourceToken
  return {
    ok: true,
    section: r.section,
    protected: !!r.protected,
    protectionId: r.protectionId ?? null,
    sourceToken: r.sourceToken
  }
}

/** Byte-copy plan into a userData track-import folder (ciphertext stays sealed). */
export async function copyTrackMediaIpc(plan: readonly MediaCopyPlanItem[]): Promise<CopyMediaOutcome> {
  if (!plan.length) return { ok: true, destDir: '', copied: [], failed: [] }
  if (!lastSourceToken) {
    return { ok: false, reason: 'Source token is missing; read the source project again.' }
  }
  const r = (await window.api.audio.trackTransfer.copyMedia({
    sourceToken: lastSourceToken,
    plan
  })) as CopyReply | undefined
  if (!r || r.ok === false) return { ok: false, reason: r?.reason ?? 'Media copy failed' }
  return {
    ok: true,
    destDir: r.destDir ?? '',
    copied: r.copied ?? [],
    failed: r.failed ?? []
  }
}

/** Build a full-project extract from a source section (dialog filters afterwards). */
export function bundleFromSourceSection(section: MusicSection): ReturnType<typeof extractTrackBundle> {
  return extractTrackBundle(
    section,
    section.tracks.map((t) => t.id)
  )
}

/**
 * Copy media (if needed), patch source refs on the batch, return the command ready
 * for one undo Apply. Fails when any copy fails.
 */
export async function prepareImportApply(
  command: MusicCommand,
  mediaCopy: readonly MediaCopyPlanItem[]
): Promise<{ ok: true; command: MusicCommand } | { ok: false; reason: string }> {
  if (!mediaCopy.length) return { ok: true, command }
  const copy = await copyTrackMediaIpc(mediaCopy)
  if (!copy.ok) return copy
  if (copy.failed.length) {
    return { ok: false, reason: copy.failed[0]?.reason ?? 'A media file could not be copied' }
  }
  return { ok: true, command: patchImportCommandMediaRefs(command, copy.copied) }
}

/** Export selected tracks as a .mmtracks.json package (main save dialog + media copy). */
export async function exportSelectedTracksPackage(
  section: MusicSection,
  trackIds: readonly string[]
): Promise<ExportPackageOutcome> {
  const ex = planTrackExport(section, trackIds)
  if (!ex.ok) return { ok: false, reason: ex.reason }
  const r = (await window.api.audio.trackTransfer.exportPackage(ex.bundle)) as ExportReply | undefined
  if (!r) return { ok: false, reason: 'The app did not answer.' }
  if (r.cancelled) return { ok: false, reason: 'cancelled', cancelled: true }
  if (r.ok === false || !r.file) return { ok: false, reason: r.reason ?? 'Export failed' }
  return { ok: true, file: r.file, mediaDir: r.mediaDir ?? '', copied: r.copied ?? 0 }
}

export type { TrackTransferBundle, MediaCopyPlanItem }

/** Test helper. */
export function resetTrackTransferIpcTokenForTests(): void {
  lastSourceToken = null
}
