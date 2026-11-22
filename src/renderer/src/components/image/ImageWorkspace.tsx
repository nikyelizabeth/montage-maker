/**
 * Image page (IMG-core + IMG-quick-edit + IMG-metadata-privacy + IMG-sync-edits, dark behind `imageStudio`).
 * Open a still, quick-edit it, copy/sync settings to many via the existing job queue, export a NEW file.
 * Edit stacks stay beside the picture (this profile, keyed by path); originals are never changed.
 */
import { useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Dialog, ErrorNotice, Notice, Popover, SegmentedControl, Select, Slider } from '../../ui'
import { imageStudioClient } from '../../store/imageStudioClient'
import { t } from '../../store/i18n'
import { takeImageHandoff, usePendingImageHandoff } from '../../store/imageHandoff'
import { takeImageCommand, usePendingImageCommand } from '../../store/imageCommands'
import { DEFAULT_IMAGE_EXPORT, IMAGE_STUDIO_EXPORT_FORMATS, type ImageExportFormat } from '../../../../shared/imageStudio'
import {
  QUICK_EDIT_FILTERS,
  QUICK_EDIT_FILTER_LABEL,
  cleanQuickEdit,
  identityQuickEdit,
  isIdentityQuickEdit,
  type QuickEditFilterName,
  type QuickEditStack,
  type QuickEditTurn
} from '../../../../shared/imageQuickEdit'
import {
  presentSyncGroups,
  type SyncSettingId
} from '../../../../shared/imageSyncEdits'
import {
  IMAGE_MERGE_MODE_INFO,
  type ImageMergeMode
} from '../../../../shared/imageMerges'
import type { ImageThumbnailSpec } from '../../../../shared/imageThumbnail'
import type { SocialTemplateEditDoc } from '../../../../shared/imageSocialTemplates'
import type { GradeAdjustments } from '../../../../shared/colour/gradeSpec'
import { editedOutputSize } from './editedOutputSize'
import { ImageFiltersPanel } from './imageFiltersUi'
import { MaskOutline, MaskOverlay, MasksPanel, useImageMasks } from './imageMasksUi'
import { RetouchOverlay, RetouchPanel, useImageRetouch } from './imageRetouchUi'
import { ThumbnailMakerDialog } from './imageThumbnailUi'
import { SocialTemplatesGallery } from './imageSocialTemplatesUi'

export { editedOutputSize } from './editedOutputSize'

interface Opened { path: string; width: number; height: number; preview: string }

const LABEL: Record<ImageExportFormat, string> = { png: 'PNG (lossless)', jpeg: 'JPEG', webp: 'WebP' }
type Panel = 'crop' | 'adjust' | 'filter' | 'local' | 'retouch'
type Aspect = 'free' | '1:1' | '4:3' | '3:2' | '16:9'
const ASPECTS: { value: Aspect; label: string; r?: number }[] = [
  { value: 'free', label: 'Free' }, { value: '1:1', label: '1 : 1', r: 1 }, { value: '4:3', label: '4 : 3', r: 4 / 3 },
  { value: '3:2', label: '3 : 2', r: 3 / 2 }, { value: '16:9', label: '16 : 9', r: 16 / 9 }
]
const ADJUSTMENTS: { key: keyof GradeAdjustments; label: string; max: number; step: number }[] = [
  { key: 'exposure', label: 'Exposure', max: 5, step: 0.1 },
  { key: 'contrast', label: 'Contrast', max: 1, step: 0.01 },
  { key: 'highlights', label: 'Highlights', max: 1, step: 0.01 },
  { key: 'shadows', label: 'Shadows', max: 1, step: 0.01 },
  { key: 'whites', label: 'Whites', max: 1, step: 0.01 },
  { key: 'blacks', label: 'Blacks', max: 1, step: 0.01 },
  { key: 'temperature', label: 'Temperature', max: 1, step: 0.01 },
  { key: 'tint', label: 'Tint', max: 1, step: 0.01 },
  { key: 'saturation', label: 'Saturation', max: 1, step: 0.01 },
  { key: 'vibrance', label: 'Vibrance', max: 1, step: 0.01 }
]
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

  const runMerge = async (): Promise<void> => {
    const info = IMAGE_MERGE_MODE_INFO.find((m) => m.id === mergeMode)
    if (!info?.available) {
      setMergeError(info?.unavailableReason ?? 'This merge is unavailable (licence).')
      return
    }
    setBusy(true)
    setError(null)
    setMergeError(null)
    setMergeNote(null)
    const sources = await imageStudioClient.mergePick()
    if (sources.length < info.minSources) {
      setBusy(false)
      setMergeError(`${info.label} needs at least ${info.minSources} pictures.`)
      return
    }
    const dest = await imageStudioClient.mergeSave(mergeMode, format)
    if (!dest) {
      setBusy(false)
      return
    }
    const r = await imageStudioClient.merge({ mode: mergeMode, sources, dest, format })
    setBusy(false)
    setMergeOpen(false)
    if (!r.ok) {
      setError(r.reason)
      return
    }
    setMergeNote(`${info.label} queued in Jobs. The new file will be ${r.dest}. Sources stay untouched; cancel in Jobs if needed.`)
  }

  const runSync = async (): Promise<void> => {
    if (!syncGroups.length) return
    setBusy(true); setError(null); setSyncNote(null); setSyncError(null)
    const paths = await imageStudioClient.pickMany()
    const sourcePath = opened?.path
    const targets = paths
      .filter((p) => p && p !== sourcePath)
      .map((p) => ({ path: p, stack: loadStack(p) }))
    if (!targets.length) {
      setBusy(false)
      setSyncError('Choose at least one other picture to sync onto.')
      return
    }
    const source = copied ?? stack
    const r = await imageStudioClient.sync(source, syncGroups, targets)
    setBusy(false)
    setSyncOpen(false)
    if (!r.ok) { setError(r.reason); return }
    for (const row of r.results) saveStack(row.path, cleanQuickEdit(row.stack))
    if (opened && r.results.some((row) => row.path === opened.path)) {
      setStack(loadStack(opened.path))
    }
    setSyncNote(`Synced edits to ${r.count} picture${r.count === 1 ? '' : 's'}. Progress is in Jobs (cancel there if needed). Originals were not changed.`)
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
      {error ? <ErrorNotice title="Image">{error}</ErrorNotice> : null}
      {saved ? <Notice tone="accent" testId="image-saved">Saved a new file: {saved}. The original was not changed.</Notice> : null}
      {syncNote ? <Notice tone="accent" testId="image-sync-note">{syncNote}</Notice> : null}
      {mergeNote ? <Notice tone="accent" testId="image-merge-note">{mergeNote}</Notice> : null}
      {thumbNote ? <Notice tone="accent" testId="image-thumbnail-saved">{thumbNote}</Notice> : null}
      {socialNote ? <Notice tone="accent" testId="image-social-saved">{socialNote}</Notice> : null}
      {opened ? (
        <div
          className="image-edit"
          data-testid="image-quick-edit"
          style={{ display: 'flex', gap: 16, alignItems: 'stretch', flexWrap: 'wrap', minHeight: 'min(70vh, 560px)' }}
        >
          <figure
            className="image-stage"
            style={{
              flex: '1 1 360px',
              margin: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 'min(60vh, 480px)',
              background: 'var(--surface-2, transparent)',
              borderRadius: 'var(--radius-2, 4px)',
              padding: 12,
              boxSizing: 'border-box'
            }}
          >
            <div
              data-testid="image-preview-frame"
              style={{ position: 'relative', maxWidth: '100%', maxHeight: 'min(60vh, 520px)', lineHeight: 0 }}
            >
              <img
                src={shown ?? opened.preview}
                alt={showBefore ? 'The original picture' : 'The open picture with your edits'}
                className="image-preview"
                data-testid="image-preview"
                style={{ maxWidth: '100%', maxHeight: 'min(60vh, 520px)', width: 'auto', height: 'auto', display: 'block', margin: '0 auto', objectFit: 'contain' }}
              />
              {panel === 'local' && !showBefore ? <MaskOutline m={masks} /> : null}
              {panel === 'local' && !showBefore ? <MaskOverlay m={masks} /> : null}
              {panel === 'retouch' && !showBefore ? <RetouchOverlay r={retouch} /> : null}
              {cropGuide ? (
                <div
                  data-testid="qe-crop-guide"
                  aria-hidden
                  className="image-crop-guide"
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.w * 100}%`,
                    height: `${crop.h * 100}%`
                  }}
                />
              ) : null}
            </div>
            <figcaption className="ui-hint" data-testid="image-size-caption" style={{ marginTop: 8, textAlign: 'center' }}>
              {sizeCaption(opened, outSize, identity)}
            </figcaption>
          </figure>
          <div className="image-edit-panel" style={{ flex: '0 1 300px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <SegmentedControl<Panel>
              label={t('image.quickEdit')}
              value={panel}
              onChange={setPanel}
              items={[{ id: 'crop', label: 'Crop', testId: 'qe-tab-crop' }, { id: 'adjust', label: 'Adjust', testId: 'qe-tab-adjust' }, { id: 'filter', label: 'Filter', testId: 'qe-tab-filter' }, { id: 'local', label: 'Local', testId: 'qe-tab-local' }, { id: 'retouch', label: 'Retouch', testId: 'qe-tab-retouch' }]}
            />
            {panel === 'local' ? <MasksPanel m={masks} /> : null}
            {panel === 'retouch' ? <RetouchPanel r={retouch} /> : null}
            {panel === 'crop' ? (
              <div data-testid="qe-crop" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button onClick={() => turn(270)} data-testid="qe-turn-left">{t('image.turnLeft')}</Button>
                  <Button onClick={() => turn(90)} data-testid="qe-turn-right">{t('image.turnRight')}</Button>
                </div>
                <Select<Aspect> label={t('image.shape')} value={aspect} options={ASPECTS.map((a) => ({ value: a.value, label: a.label }))} onChange={applyAspect} testId="qe-aspect" />
                <Slider label={t('image.left')} value={Math.round(crop.x * 100)} min={0} max={99} reset={0} format={(v) => `${v}%`} onChange={(v) => setCrop({ x: v / 100 })} />
                <Slider label={t('image.top')} value={Math.round(crop.y * 100)} min={0} max={99} reset={0} format={(v) => `${v}%`} onChange={(v) => setCrop({ y: v / 100 })} />
                <Slider label={t('image.width')} value={Math.round(crop.w * 100)} min={1} max={100} reset={100} format={(v) => `${v}%`} onChange={(v) => setCrop({ w: v / 100 })} />
                <Slider label={t('image.height')} value={Math.round(crop.h * 100)} min={1} max={100} reset={100} format={(v) => `${v}%`} onChange={(v) => setCrop({ h: v / 100 })} />
              </div>
            ) : null}
            {panel === 'adjust' ? (
              <div data-testid="qe-adjust" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {ADJUSTMENTS.map((a) => (
                  <Slider
                    key={a.key}
                    label={a.label}
                    value={stack.adjust[a.key]}
                    min={-a.max}
                    max={a.max}
                    step={a.step}
                    reset={0}
                    format={(v) => (a.key === 'exposure' ? `${v.toFixed(1)} EV` : `${Math.round(v * 100)}`)}
                    onChange={(v) => edit({ adjust: { ...stack.adjust, [a.key]: v } })}
                  />
                ))}
              </div>
            ) : null}
            {panel === 'filter' ? (
              <div data-testid="qe-filter" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Select<QuickEditFilterName | 'none'>
                  label={t('image.filter')}
                  value={stack.filter?.name ?? 'none'}
                  options={[{ value: 'none', label: 'None' }, ...QUICK_EDIT_FILTERS.map((f) => ({ value: f, label: QUICK_EDIT_FILTER_LABEL[f] }))]}
                  onChange={(v) => edit({ filter: v === 'none' ? undefined : { name: v, strength: stack.filter?.strength ?? 1 } })}
                  testId="qe-filter-name"
                />
                {stack.filter ? (
                  <Slider label={t('image.strength')} value={Math.round(stack.filter.strength * 100)} min={1} max={100} reset={100} format={(v) => `${v}%`} onChange={(v) => edit({ filter: { name: stack.filter!.name, strength: v / 100 } })} />
                ) : null}
                <ImageFiltersPanel filters={stack.filters ?? []} onChange={(filters) => edit({ filters })} />
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 8 }}>
              <Button onClick={() => setShowBefore((b) => !b)} disabled={identity} aria-pressed={showBefore} data-testid="qe-before-after">{showBefore ? 'Show edited' : 'Show original'}</Button>
              <Button onClick={() => { setStack(identityQuickEdit()); setAspect('free'); setShowBefore(false) }} disabled={identity} data-testid="qe-reset">{t('image.resetEdits')}</Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="ui-hint" data-testid="image-empty">{t('image.empty')}</p>
      )}
      {syncOpen ? (
        <Dialog
          title="Sync edits"
          onClose={() => { setSyncOpen(false); setSyncError(null) }}
          actions={
            <>
              <Button onClick={() => { setSyncOpen(false); setSyncError(null) }}>Cancel</Button>
              <Button
                kind="primary"
                disabled={!syncGroups.length || busy}
                onClick={() => void runSync()}
                data-testid="image-sync-apply"
                title="Apply the ticked settings to pictures you choose next. Progress appears in Jobs."
              >
                Choose pictures…
              </Button>
            </>
          }
        >
          <>
            <p className="ui-hint">
              Tick which settings to copy. Only settings the source picture has are listed. Originals stay untouched; progress and cancel are in Jobs.
            </p>
            {syncError ? <ErrorNotice title="Sync">{syncError}</ErrorNotice> : null}
            <div style={{ display: 'grid', gap: 6, margin: '8px 0' }} data-testid="image-sync-checklist">
              {syncList.length === 0 ? (
                <p className="ui-hint">The source has no edits to sync. Adjust the open picture (or copy settings from one that has edits) first.</p>
              ) : (
                syncList.map((g) => (
                  <Checkbox
                    key={g.id}
                    label={`${g.label} · ${g.hint}`}
                    checked={syncGroups.includes(g.id)}
                    onChange={() =>
                      setSyncGroups((cur) => (cur.includes(g.id) ? cur.filter((x) => x !== g.id) : [...cur, g.id]))
                    }
                    testId={`image-sync-${g.id}`}
                  />
                ))
              )}
            </div>
          </>
        </Dialog>
      ) : null}
      {mergeOpen ? (
        <Dialog
          title="Merge photos"
          onClose={() => { setMergeOpen(false); setMergeError(null) }}
          actions={
            <>
              <Button onClick={() => { setMergeOpen(false); setMergeError(null) }}>Cancel</Button>
              <Button
                kind="primary"
                disabled={busy || !IMAGE_MERGE_MODE_INFO.find((m) => m.id === mergeMode)?.available}
                onClick={() => void runMerge()}
                data-testid="image-merge-run"
                title="Choose pictures, then a new file name. Progress and cancel are in Jobs."
              >
                Choose pictures…
              </Button>
            </>
          }
        >
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span className="ui-hint">Mode</span>
              <Popover label="About photo merges" trigger="?">
                <p className="ui-hint">
                  Panorama stitches left-to-right overlaps. HDR blends exposure brackets. Focus stack keeps the sharpest regions.
                  Selected: {IMAGE_MERGE_MODE_INFO.find((m) => m.id === mergeMode)?.hint}{' '}
                  Every merge writes a new file; sources are never changed. Progress and cancel live in Jobs.
                </p>
              </Popover>
            </div>
            {mergeError ? <ErrorNotice title="Merge">{mergeError}</ErrorNotice> : null}
            <div style={{ display: 'grid', gap: 8 }} data-testid="image-merge-modes">
              <SegmentedControl<ImageMergeMode>
                label="Merge mode"
                value={mergeMode}
                onChange={setMergeMode}
                items={IMAGE_MERGE_MODE_INFO.map((m) => ({
                  id: m.id,
                  label: m.available ? m.label : `${m.label} (unavailable)`,
                  disabled: !m.available,
                  testId: `image-merge-${m.id}`
                }))}
              />
            </div>
          </>
        </Dialog>
      ) : null}
      {thumbOpen && opened ? (
        <Dialog title="Thumbnail maker" width={920} className="image-tool-dialog" onClose={() => setThumbOpen(false)}>
          <ThumbnailMakerDialog
            previewSrc={edited ?? opened.preview}
            busy={busy}
            onClose={() => setThumbOpen(false)}
            onExport={async (spec) => {
              setBusy(true)
              setError(null)
              setThumbNote(null)
              const dest = await imageStudioClient.thumbnailSave(spec)
              if (!dest) {
                setBusy(false)
                return
              }
              const r = await imageStudioClient.thumbnail(opened.path, dest, spec, stack)
              setBusy(false)
              if (!r.ok) throw new Error(r.reason)
              setThumbNote(`Saved thumbnail: ${r.path}`)
              setSaved(r.path)
            }}
            onExportAb={async (pair) => {
              setBusy(true)
              setError(null)
              setThumbNote(null)
              const paths: string[] = []
              for (const variant of [pair.A, pair.B] as ImageThumbnailSpec[]) {
                const dest = await imageStudioClient.thumbnailSave(variant)
                if (!dest) {
                  setBusy(false)
                  return
                }
                const r = await imageStudioClient.thumbnail(opened.path, dest, variant, stack)
                if (!r.ok) {
                  setBusy(false)
                  throw new Error(r.reason)
                }
                paths.push(r.path)
              }
              setBusy(false)
              setThumbNote(`Saved A + B: ${paths.join(' · ')}`)
              setSaved(paths[paths.length - 1] ?? null)
            }}
          />
        </Dialog>
      ) : null}
      {socialOpen ? (
        <Dialog title="Social templates" width={920} className="image-tool-dialog" onClose={() => setSocialOpen(false)}>
          <SocialTemplatesGallery
            coverSrc={opened?.path}
            coverPreview={opened ? edited ?? opened.preview : null}
            busy={busy}
            onClose={() => setSocialOpen(false)}
            onOpenDraft={async (doc: SocialTemplateEditDoc) => {
              setBusy(true)
              setError(null)
              setSocialNote(null)
              const dest = await imageStudioClient.socialSave(doc)
              if (!dest) {
                setBusy(false)
                return
              }
              const r = await imageStudioClient.socialOpen(doc, dest)
              setBusy(false)
              if (!r.ok) throw new Error(r.reason)
              setSocialOpen(false)
              setSocialNote(`Opened template draft: ${r.path}`)
              await load(r.path)
            }}
            onExport={async (doc: SocialTemplateEditDoc) => {
              setBusy(true)
              setError(null)
              setSocialNote(null)
              const dest = await imageStudioClient.socialSave(doc)
              if (!dest) {
                setBusy(false)
                return
              }
              const r = await imageStudioClient.socialExport(doc, dest, opened ? stack : undefined)
              setBusy(false)
              if (!r.ok) throw new Error(r.reason)
              setSocialNote(`Saved social template: ${r.path}`)
              setSaved(r.path)
            }}
          />
        </Dialog>
      ) : null}
    </section>
  )
}
