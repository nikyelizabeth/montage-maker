/**
 * Thumbnail / social-template dialog hosts and merge/sync runners split out of ImageWorkspace
 * (health: keep that function under the complexity threshold). Behaviour is unchanged; state stays in ImageWorkspace.
 */
import { Dialog } from '../../ui'
import { imageStudioClient } from '../../store/imageStudioClient'
import { cleanQuickEdit, type QuickEditStack } from '../../../../shared/imageQuickEdit'
import type { SyncSettingId } from '../../../../shared/imageSyncEdits'
import { IMAGE_MERGE_MODE_INFO, type ImageMergeMode } from '../../../../shared/imageMerges'
import type { ImageExportFormat } from '../../../../shared/imageStudio'
import type { ImageThumbnailSpec } from '../../../../shared/imageThumbnail'
import type { SocialTemplateEditDoc } from '../../../../shared/imageSocialTemplates'
import { ThumbnailMakerDialog } from './imageThumbnailUi'
import { SocialTemplatesGallery } from './imageSocialTemplatesUi'

/** The workspace state setters the tool actions write to. */
export interface ToolCtx {
  setBusy: (b: boolean) => void
  setError: (e: string | null) => void
  setSaved: (p: string | null) => void
}

export function ThumbnailHost(props: {
  ctx: ToolCtx
  openedPath: string
  previewSrc: string
  stack: QuickEditStack
  busy: boolean
  setNote: (n: string | null) => void
  onClose: () => void
}): React.JSX.Element {
  const { ctx, openedPath, previewSrc, stack, busy, setNote, onClose } = props
  return (
    <Dialog title="Thumbnail maker" width={920} className="image-tool-dialog" onClose={onClose}>
      <ThumbnailMakerDialog
        previewSrc={previewSrc}
        busy={busy}
        onClose={onClose}
        onExport={async (spec) => {
          ctx.setBusy(true)
          ctx.setError(null)
          setNote(null)
          const dest = await imageStudioClient.thumbnailSave(spec)
          if (!dest) {
            ctx.setBusy(false)
            return
          }
          const r = await imageStudioClient.thumbnail(openedPath, dest, spec, stack)
          ctx.setBusy(false)
          if (!r.ok) throw new Error(r.reason)
          setNote(`Saved thumbnail: ${r.path}`)
          ctx.setSaved(r.path)
        }}
        onExportAb={async (pair) => {
          ctx.setBusy(true)
          ctx.setError(null)
          setNote(null)
          const paths: string[] = []
          for (const variant of [pair.A, pair.B] as ImageThumbnailSpec[]) {
            const dest = await imageStudioClient.thumbnailSave(variant)
            if (!dest) {
              ctx.setBusy(false)
              return
            }
            const r = await imageStudioClient.thumbnail(openedPath, dest, variant, stack)
            if (!r.ok) {
              ctx.setBusy(false)
              throw new Error(r.reason)
            }
            paths.push(r.path)
          }
          ctx.setBusy(false)
          setNote(`Saved A + B: ${paths.join(' · ')}`)
          ctx.setSaved(paths[paths.length - 1] ?? null)
        }}
      />
    </Dialog>
  )
}

export function SocialHost(props: {
  ctx: ToolCtx
  coverSrc: string | undefined
  coverPreview: string | null
  stack: QuickEditStack | undefined
  busy: boolean
  setNote: (n: string | null) => void
  onClose: () => void
  openDraft: (path: string) => Promise<void>
}): React.JSX.Element {
  const { ctx, coverSrc, coverPreview, stack, busy, setNote, onClose, openDraft } = props
  return (
    <Dialog title="Social templates" width={920} className="image-tool-dialog" onClose={onClose}>
      <SocialTemplatesGallery
        coverSrc={coverSrc}
        coverPreview={coverPreview}
        busy={busy}
        onClose={onClose}
        onOpenDraft={async (doc: SocialTemplateEditDoc) => {
          ctx.setBusy(true)
          ctx.setError(null)
          setNote(null)
          const dest = await imageStudioClient.socialSave(doc)
          if (!dest) {
            ctx.setBusy(false)
            return
          }
          const r = await imageStudioClient.socialOpen(doc, dest)
          ctx.setBusy(false)
          if (!r.ok) throw new Error(r.reason)
          onClose()
          setNote(`Opened template draft: ${r.path}`)
          await openDraft(r.path)
        }}
        onExport={async (doc: SocialTemplateEditDoc) => {
          ctx.setBusy(true)
          ctx.setError(null)
          setNote(null)
          const dest = await imageStudioClient.socialSave(doc)
          if (!dest) {
            ctx.setBusy(false)
            return
          }
          const r = await imageStudioClient.socialExport(doc, dest, stack)
          ctx.setBusy(false)
          if (!r.ok) throw new Error(r.reason)
          setNote(`Saved social template: ${r.path}`)
          ctx.setSaved(r.path)
        }}
      />
    </Dialog>
  )
}

/** Merge: returns false when nothing was queued and the dialog should stay open with `setMergeError`. */
export async function runMergeAction(a: {
  mode: ImageMergeMode
  format: ImageExportFormat
  ctx: ToolCtx
  setMergeError: (e: string | null) => void
  setMergeNote: (n: string | null) => void
  closeDialog: () => void
}): Promise<void> {
  const { mode, format, ctx, setMergeError, setMergeNote, closeDialog } = a
  const info = IMAGE_MERGE_MODE_INFO.find((m) => m.id === mode)
  if (!info?.available) {
    setMergeError(info?.unavailableReason ?? 'This merge is unavailable (licence).')
    return
  }
  ctx.setBusy(true)
  ctx.setError(null)
  setMergeError(null)
  setMergeNote(null)
  const sources = await imageStudioClient.mergePick()
  if (sources.length < info.minSources) {
    ctx.setBusy(false)
    setMergeError(`${info.label} needs at least ${info.minSources} pictures.`)
    return
  }
  const dest = await imageStudioClient.mergeSave(mode, format)
  if (!dest) {
    ctx.setBusy(false)
    return
  }
  const r = await imageStudioClient.merge({ mode, sources, dest, format })
  ctx.setBusy(false)
  closeDialog()
  if (!r.ok) {
    ctx.setError(r.reason)
    return
  }
  setMergeNote(`${info.label} queued in Jobs. The new file will be ${r.dest}. Sources stay untouched; cancel in Jobs if needed.`)
}

/** Sync: `loadStack`/`saveStack` are the workspace's per-path stack storage helpers. */
export async function runSyncAction(a: {
  source: QuickEditStack
  groups: SyncSettingId[]
  openedPath: string | undefined
  ctx: ToolCtx
  loadStack: (p: string) => QuickEditStack
  saveStack: (p: string, s: QuickEditStack) => void
  setSyncNote: (n: string | null) => void
  setSyncError: (e: string | null) => void
  closeDialog: () => void
  reloadOpened: () => void
}): Promise<void> {
  const { source, groups, openedPath, ctx, loadStack, saveStack, setSyncNote, setSyncError, closeDialog, reloadOpened } = a
  ctx.setBusy(true); ctx.setError(null); setSyncNote(null); setSyncError(null)
  const paths = await imageStudioClient.pickMany()
  const targets = paths
    .filter((p) => p && p !== openedPath)
    .map((p) => ({ path: p, stack: loadStack(p) }))
  if (!targets.length) {
    ctx.setBusy(false)
    setSyncError('Choose at least one other picture to sync onto.')
    return
  }
  const r = await imageStudioClient.sync(source, groups, targets)
  ctx.setBusy(false)
  closeDialog()
  if (!r.ok) { ctx.setError(r.reason); return }
  for (const row of r.results) saveStack(row.path, cleanQuickEdit(row.stack))
  if (openedPath && r.results.some((row) => row.path === openedPath)) reloadOpened()
  setSyncNote(`Synced edits to ${r.count} picture${r.count === 1 ? '' : 's'}. Progress is in Jobs (cancel there if needed). Originals were not changed.`)
}
