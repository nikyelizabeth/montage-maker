/**
 * Image page (IMG-core + IMG-quick-edit + IMG-metadata-privacy + IMG-sync-edits, dark behind `imageStudio`).
 * Open a still, quick-edit it, copy/sync settings to many via the existing job queue, export a NEW file.
 * Edit stacks stay beside the picture (this profile, keyed by path); originals are never changed.
 */
import { useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Popover, Select, Slider } from '../../ui'
import { imageStudioClient } from '../../store/imageStudioClient'
import { t } from '../../store/i18n'
import { takeImageHandoff, usePendingImageHandoff } from '../../store/imageHandoff'
import { takeImageCommand, usePendingImageCommand } from '../../store/imageCommands'
import { DEFAULT_IMAGE_EXPORT, IMAGE_STUDIO_EXPORT_FORMATS, type ImageExportFormat } from '../../../../shared/imageStudio'
import {
  cleanQuickEdit,
  identityQuickEdit,
  isIdentityQuickEdit,
  type QuickEditStack,
  type QuickEditTurn
} from '../../../../shared/imageQuickEdit'
import {
  presentSyncGroups,
  type SyncSettingId
} from '../../../../shared/imageSyncEdits'
import type { ImageMergeMode } from '../../../../shared/imageMerges'
import { editedOutputSize } from './editedOutputSize'
import { ASPECTS, EditPanel, MergeDialog, Notices, PreviewStage, SyncDialog, type Aspect, type Panel } from './imageWorkspaceParts'
import { useImageMasks } from './imageMasksUi'
import { useImageRetouch } from './imageRetouchUi'
import { SocialHost, ThumbnailHost, runMergeAction, runSyncAction, type ToolCtx } from './imageWorkspaceTools'

export { editedOutputSize } from './editedOutputSize'

interface Opened { path: string; width: number; height: number; preview: string }

const LABEL: Record<ImageExportFormat, string> = { png: 'PNG (lossless)', jpeg: 'JPEG', webp: 'WebP' }
const KEY = (p: string): string => `mm.imageQuickEdit.${p}`

function loadStack(path: string): QuickEditStack {
  try {
    const raw = window.localStorage.getItem(KEY(path))
    return raw ? cleanQuickEdit(JSON.parse(raw)) : identityQuickEdit()
  } catch { return identityQuickEdit() }
}
function saveStack(path: string, s: QuickEditStack): void {
  try {
    if (isIdentityQuickEdit(s)) window.localStorage.removeItem(KEY(path))
    else window.localStorage.setItem(KEY(path), JSON.stringify(s))
  } catch { /* storage unavailable: edits stay for this session only */ }
}

/** Crop for an aspect choice: a rect, `undefined` to clear the crop ("free"), or `null` to leave it alone. */
function aspectCrop(a: Aspect, opened: Opened | null, turn: number): { x: number; y: number; w: number; h: number } | undefined | null {
  const r = ASPECTS.find((x) => x.value === a)?.r
  if (!r || !opened) return a === 'free' ? undefined : null
  const sideways = turn === 90 || turn === 270
  const W = sideways ? opened.height : opened.width, H = sideways ? opened.width : opened.height
  const w = Math.min(1, (H * r) / W), h = Math.min(1, W / r / H)
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h }
}

function isPartialCrop(c: { x: number; y: number; w: number; h: number }): boolean {
  return c.x > 0 || c.y > 0 || c.w < 1 || c.h < 1
}

function sizeCaption(opened: Opened, outSize: { width: number; height: number } | null, identity: boolean): string {
  const tail = 'The original stays untouched; export makes a new file.'
  if (outSize && (outSize.width !== opened.width || outSize.height !== opened.height || !identity))
    return `Edited ${outSize.width} × ${outSize.height} px (source ${opened.width} × ${opened.height}). ${tail}`
  return `${opened.width} × ${opened.height} px. ${tail}`
}

export function ImageWorkspace(): React.JSX.Element {
  const [opened, setOpened] = useState<Opened | null>(null)
  const [edited, setEdited] = useState<string | null>(null)
  const [stack, setStack] = useState<QuickEditStack>(identityQuickEdit())
  const [panel, setPanel] = useState<Panel>('adjust')
  const [aspect, setAspect] = useState<Aspect>('free')
  const [showBefore, setShowBefore] = useState(false)
  const [format, setFormat] = useState<ImageExportFormat>(DEFAULT_IMAGE_EXPORT.format)
  const [quality, setQuality] = useState<number>(DEFAULT_IMAGE_EXPORT.quality)
  const [stripMetadata, setStripMetadata] = useState(DEFAULT_IMAGE_EXPORT.stripMetadata)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [copied, setCopied] = useState<QuickEditStack | null>(null)
  const [syncOpen, setSyncOpen] = useState(false)
  const [syncGroups, setSyncGroups] = useState<SyncSettingId[]>([])
  const [syncNote, setSyncNote] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeMode, setMergeMode] = useState<ImageMergeMode>('hdr')
  const [mergeError, setMergeError] = useState<string | null>(null)
  const [mergeNote, setMergeNote] = useState<string | null>(null)
  const [thumbOpen, setThumbOpen] = useState(false)
  const [thumbNote, setThumbNote] = useState<string | null>(null)
  const [socialOpen, setSocialOpen] = useState(false)
  const [socialNote, setSocialNote] = useState<string | null>(null)
  const asked = usePendingImageHandoff()
  const seq = useRef(0)

  const load = async (file: string): Promise<void> => {
    setBusy(true); setError(null); setSaved(null); setSyncNote(null)
    const r = await imageStudioClient.open(file)
    setBusy(false)
    if (r.ok) {
      setOpened({ path: file, width: r.width, height: r.height, preview: r.preview })
      setStack(loadStack(file)); setEdited(null); setShowBefore(false); setAspect('free')
    } else setError(r.reason)
  }

  useEffect(() => {
    if (!asked) return
    const p = takeImageHandoff()
    if (p) void load(p)
  }, [asked])

  // IMG-keymaps: registry commands (rotate, reset) arrive here; most act only on a picture that is open.
  // Social templates gallery may open with no picture (blank starter draft).
  const askedCommand = usePendingImageCommand()
  useEffect(() => {
    if (!askedCommand) return
    const k = takeImageCommand()
    if (!k) return
    if (k === 'openSocialTemplates') { setSocialOpen(true); setSocialNote(null); return }
    if (!opened) return
    if (k === 'rotateLeft') turn(270)
    else if (k === 'rotateRight') turn(90)
    else if (k === 'openMerges') { setMergeError(null); setMergeOpen(true) }
    else if (k === 'openThumbnail') { setThumbOpen(true); setThumbNote(null) }
    else { setStack(identityQuickEdit()); setAspect('free'); setShowBefore(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- turn/opened read the current render; the take is one-shot
  }, [askedCommand, opened])

  useEffect(() => {
    if (!opened) return
    saveStack(opened.path, stack)
    if (isIdentityQuickEdit(stack)) { setEdited(null); return }
    const mine = ++seq.current
    const t = window.setTimeout(() => {
      void imageStudioClient.open(opened.path, stack).then((r) => {
        if (mine === seq.current && r.ok) setEdited(r.preview)
      })
    }, 150)
    return () => window.clearTimeout(t)
  }, [opened, stack])

  const pick = async (): Promise<void> => {
    const file = await imageStudioClient.pick()
    if (file) await load(file)
  }

  const exportNew = async (): Promise<void> => {
    if (!opened) return
    setBusy(true); setError(null); setSaved(null)
    const r = await imageStudioClient.export(opened.path, { format, quality, stripMetadata }, stack)
    setBusy(false)
    if (r.ok) setSaved(r.path)
    else if (r.reason !== 'Export cancelled.') setError(r.reason)
  }

  const copySettings = (): void => {
    if (isIdentityQuickEdit(stack)) {
      setSyncNote('Nothing to copy — adjust the picture first.')
      return
    }
    setCopied(cleanQuickEdit(stack))
    setSyncNote('Settings copied. Open Sync edits… to apply them to other pictures.')
  }

  const openSync = (): void => {
    const src = copied ?? stack
    const present = presentSyncGroups(src).map((g) => g.id)
    setSyncGroups(present)
    setSyncError(null)
    setSyncOpen(true)
  }

  const openMerge = (): void => {
    setMergeError(null)
    setMergeOpen(true)
  }

  const ctx: ToolCtx = { setBusy, setError, setSaved }

  const runMerge = (): Promise<void> =>
    runMergeAction({ mode: mergeMode, format, ctx, setMergeError, setMergeNote, closeDialog: () => setMergeOpen(false) })

  const runSync = async (): Promise<void> => {
    if (!syncGroups.length) return
    await runSyncAction({
      source: copied ?? stack,
      groups: syncGroups,
      openedPath: opened?.path,
      ctx,
      loadStack,
      saveStack,
      setSyncNote,
      setSyncError,
      closeDialog: () => setSyncOpen(false),
      reloadOpened: () => { if (opened) setStack(loadStack(opened.path)) }
    })
  }

  const edit = (patch: Partial<QuickEditStack>): void => setStack((s) => cleanQuickEdit({ ...s, ...patch }))
  const masks = useImageMasks(stack, edit)
  const retouch = useImageRetouch(stack, edit)
  const turn = (by: 90 | 270): void => edit({ turn: (((stack.turn + by) % 360) as QuickEditTurn), crop: undefined })
  const crop = stack.crop ?? { x: 0, y: 0, w: 1, h: 1 }
  const setCrop = (c: Partial<typeof crop>): void => edit({ crop: { ...crop, ...c } })
  const applyAspect = (a: Aspect): void => {
    setAspect(a)
    const next = aspectCrop(a, opened, stack.turn)
    if (next !== null) edit({ crop: next })
  }
  const identity = isIdentityQuickEdit(stack)
  const shown = opened ? (showBefore || !edited ? opened.preview : edited) : null
  const syncSource = copied ?? stack
  const syncList = presentSyncGroups(syncSource)
  const canCopy = Boolean(opened) && !busy && !identity
  const canSync = !busy && presentSyncGroups(syncSource).length > 0
  const outSize = opened ? editedOutputSize(opened, stack) : null
  const showingSource = Boolean(opened && (showBefore || !edited))
  const cropGuide = panel === 'crop' && showingSource && isPartialCrop(crop)

  return (
    <section className="image-workspace" aria-label="Image" data-testid="image-workspace">
      <div className="image-toolbar">
        <Button kind="primary" onClick={() => void pick()} loading={busy} data-testid="image-open">Open picture</Button>
        <Select<ImageExportFormat>
          label="Export as"
          value={format}
          options={IMAGE_STUDIO_EXPORT_FORMATS.map((f) => ({ value: f, label: LABEL[f] }))}
          onChange={setFormat}
          testId="image-format"
        />
        {format !== 'png' ? <Slider label="Quality" value={quality} min={1} max={100} reset={DEFAULT_IMAGE_EXPORT.quality} onChange={setQuality} /> : null}
        <span className="image-meta-privacy" data-testid="image-meta-privacy">
          <Checkbox
            label="Remove camera and location data"
            checked={stripMetadata}
            onChange={setStripMetadata}
            testId="image-strip-metadata"
          />
          <Popover label="About export metadata" trigger="?">
            <p className="ui-hint">
              By default the new file keeps the picture&apos;s camera, GPS and other EXIF/IPTC/XMP tags. Tick this only when you
              want those removed from the export. The original file is never changed. Editing individual tags is not in this build.
            </p>
          </Popover>
        </span>
        <Button onClick={() => void exportNew()} disabled={!opened || busy} data-testid="image-export">Export as new file</Button>
        <Button
          onClick={copySettings}
          disabled={!canCopy}
          data-testid="image-copy-settings"
          title={identity ? 'Nothing to copy — adjust the picture first.' : 'Copy the current edit stack'}
        >
          Copy settings
        </Button>
        <Button
          onClick={openSync}
          disabled={!canSync}
          data-testid="image-sync-edits"
          title={canSync ? 'Choose which settings to sync onto other pictures' : 'Nothing to sync — adjust the picture or copy settings first.'}
        >
          Sync edits…
        </Button>
        <Button onClick={openMerge} disabled={busy} data-testid="image-merges">
          Merge photos…
        </Button>
        <Button
          onClick={() => { setThumbOpen(true); setThumbNote(null) }}
          disabled={busy || !opened}
          data-testid="image-thumbnail"
          title={opened ? 'Make a social / video thumbnail from this picture' : 'Open a picture first'}
        >
          Thumbnail…
        </Button>
        <Button
          onClick={() => { setSocialOpen(true); setSocialNote(null) }}
          disabled={busy}
          data-testid="image-social-templates"
          title="Bundled cover, banner, story and post starters — opens a new draft in Image Studio"
        >
          Templates…
        </Button>
      </div>
      <Notices
        error={error}
        saved={saved}
        notes={[
          { text: syncNote, testId: 'image-sync-note' },
          { text: mergeNote, testId: 'image-merge-note' },
          { text: thumbNote, testId: 'image-thumbnail-saved' },
          { text: socialNote, testId: 'image-social-saved' }
        ]}
      />
      {opened ? (
        <div
          className="image-edit"
          data-testid="image-quick-edit"
          style={{ display: 'flex', gap: 16, alignItems: 'stretch', flexWrap: 'wrap', minHeight: 'min(70vh, 560px)' }}
        >
          <PreviewStage
            src={shown ?? opened.preview}
            showBefore={showBefore}
            panel={panel}
            masks={masks}
            retouch={retouch}
            cropGuide={cropGuide}
            crop={crop}
            caption={sizeCaption(opened, outSize, identity)}
          />
          <EditPanel
            panel={panel}
            setPanel={setPanel}
            masks={masks}
            retouch={retouch}
            crop={crop}
            aspect={aspect}
            turn={turn}
            applyAspect={applyAspect}
            setCrop={setCrop}
            stack={stack}
            edit={edit}
            identity={identity}
            showBefore={showBefore}
            toggleBefore={() => setShowBefore((b) => !b)}
            reset={() => { setStack(identityQuickEdit()); setAspect('free'); setShowBefore(false) }}
          />
        </div>
      ) : (
        <p className="ui-hint" data-testid="image-empty">{t('image.empty')}</p>
      )}
      {syncOpen ? (
        <SyncDialog
          syncList={syncList}
          syncGroups={syncGroups}
          setSyncGroups={setSyncGroups}
          syncError={syncError}
          busy={busy}
          onClose={() => { setSyncOpen(false); setSyncError(null) }}
          onRun={() => void runSync()}
        />
      ) : null}
      {mergeOpen ? (
        <MergeDialog
          mergeMode={mergeMode}
          setMergeMode={setMergeMode}
          mergeError={mergeError}
          busy={busy}
          onClose={() => { setMergeOpen(false); setMergeError(null) }}
          onRun={() => void runMerge()}
        />
      ) : null}
      {thumbOpen && opened ? (
        <ThumbnailHost
          ctx={ctx}
          openedPath={opened.path}
          previewSrc={edited ?? opened.preview}
          stack={stack}
          busy={busy}
          setNote={setThumbNote}
          onClose={() => setThumbOpen(false)}
        />
      ) : null}
      {socialOpen ? (
        <SocialHost
          ctx={ctx}
          coverSrc={opened?.path}
          coverPreview={opened ? edited ?? opened.preview : null}
          stack={opened ? stack : undefined}
          busy={busy}
          setNote={setSocialNote}
          onClose={() => setSocialOpen(false)}
          openDraft={load}
        />
      ) : null}
    </section>
  )
}
