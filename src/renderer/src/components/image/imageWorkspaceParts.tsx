/**
 * Presentational pieces split out of ImageWorkspace (health: keep that function under the complexity threshold).
 * No behaviour of its own: state and handlers stay in ImageWorkspace and arrive as props.
 */
import { Button, Checkbox, Dialog, ErrorNotice, Notice, Popover, SegmentedControl, Select, Slider } from '../../ui'
import { MaskOutline, MaskOverlay, MasksPanel, type useImageMasks } from './imageMasksUi'
import { RetouchOverlay, RetouchPanel, type useImageRetouch } from './imageRetouchUi'
import { t } from '../../store/i18n'
import {
  QUICK_EDIT_FILTERS,
  QUICK_EDIT_FILTER_LABEL,
  type QuickEditFilterName,
  type QuickEditStack
} from '../../../../shared/imageQuickEdit'
import type { SyncSettingId, presentSyncGroups } from '../../../../shared/imageSyncEdits'
import { IMAGE_MERGE_MODE_INFO, type ImageMergeMode } from '../../../../shared/imageMerges'
import type { GradeAdjustments } from '../../../../shared/colour/gradeSpec'
import { ImageFiltersPanel } from './imageFiltersUi'

export type Aspect = 'free' | '1:1' | '4:3' | '3:2' | '16:9'
export const ASPECTS: { value: Aspect; label: string; r?: number }[] = [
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

type Crop = { x: number; y: number; w: number; h: number }
export type Panel = 'crop' | 'adjust' | 'filter' | 'local' | 'retouch'
type Edit = (p: Partial<QuickEditStack>) => void

export function Notices(props: { error: string | null; saved: string | null; notes: { text: string | null; testId: string }[] }): React.JSX.Element {
  return (
    <>
      {props.error ? <ErrorNotice title="Image">{props.error}</ErrorNotice> : null}
      {props.saved ? <Notice tone="accent" testId="image-saved">Saved a new file: {props.saved}. The original was not changed.</Notice> : null}
      {props.notes.map((n) => (n.text ? <Notice key={n.testId} tone="accent" testId={n.testId}>{n.text}</Notice> : null))}
    </>
  )
}

export function PreviewStage(props: {
  src: string
  showBefore: boolean
  panel: Panel
  masks: ReturnType<typeof useImageMasks>
  retouch: ReturnType<typeof useImageRetouch>
  cropGuide: boolean
  crop: Crop
  caption: string
}): React.JSX.Element {
  const { src, showBefore, panel, masks, retouch, cropGuide, crop, caption } = props
  const overlays = !showBefore
  return (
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
          src={src}
          alt={showBefore ? 'The original picture' : 'The open picture with your edits'}
          className="image-preview"
          data-testid="image-preview"
          style={{ maxWidth: '100%', maxHeight: 'min(60vh, 520px)', width: 'auto', height: 'auto', display: 'block', margin: '0 auto', objectFit: 'contain' }}
        />
        {panel === 'local' && overlays ? <MaskOutline m={masks} /> : null}
        {panel === 'local' && overlays ? <MaskOverlay m={masks} /> : null}
        {panel === 'retouch' && overlays ? <RetouchOverlay r={retouch} /> : null}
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
        {caption}
      </figcaption>
    </figure>
  )
}

const PANEL_ITEMS: { id: Panel; label: string; testId: string }[] = [
  { id: 'crop', label: 'Crop', testId: 'qe-tab-crop' },
  { id: 'adjust', label: 'Adjust', testId: 'qe-tab-adjust' },
  { id: 'filter', label: 'Filter', testId: 'qe-tab-filter' },
  { id: 'local', label: 'Local', testId: 'qe-tab-local' },
  { id: 'retouch', label: 'Retouch', testId: 'qe-tab-retouch' }
]

export function EditPanel(props: {
  panel: Panel
  setPanel: (p: Panel) => void
  masks: ReturnType<typeof useImageMasks>
  retouch: ReturnType<typeof useImageRetouch>
  crop: Crop
  aspect: Aspect
  turn: (by: 90 | 270) => void
  applyAspect: (a: Aspect) => void
  setCrop: (c: Partial<Crop>) => void
  stack: QuickEditStack
  edit: Edit
  identity: boolean
  showBefore: boolean
  toggleBefore: () => void
  reset: () => void
}): React.JSX.Element {
  const { panel, masks, retouch, crop, aspect, turn, applyAspect, setCrop, stack, edit, identity, showBefore } = props
  return (
    <div className="image-edit-panel" style={{ flex: '0 1 300px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <SegmentedControl<Panel> label={t('image.quickEdit')} value={panel} onChange={props.setPanel} items={PANEL_ITEMS} />
      {panel === 'local' ? <MasksPanel m={masks} /> : null}
      {panel === 'retouch' ? <RetouchPanel r={retouch} /> : null}
      {panel === 'crop' ? <CropTab crop={crop} aspect={aspect} turn={turn} applyAspect={applyAspect} setCrop={setCrop} /> : null}
      {panel === 'adjust' ? <AdjustTab stack={stack} edit={edit} /> : null}
      {panel === 'filter' ? <FilterTab stack={stack} edit={edit} /> : null}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={props.toggleBefore} disabled={identity} aria-pressed={showBefore} data-testid="qe-before-after">{showBefore ? 'Show edited' : 'Show original'}</Button>
        <Button onClick={props.reset} disabled={identity} data-testid="qe-reset">{t('image.resetEdits')}</Button>
      </div>
    </div>
  )
}

export function CropTab(props: {
  crop: Crop
  aspect: Aspect
  turn: (by: 90 | 270) => void
  applyAspect: (a: Aspect) => void
  setCrop: (c: Partial<Crop>) => void
}): React.JSX.Element {
  const { crop, aspect, turn, applyAspect, setCrop } = props
  return (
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
  )
}

export function AdjustTab({ stack, edit }: { stack: QuickEditStack; edit: (p: Partial<QuickEditStack>) => void }): React.JSX.Element {
  return (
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
  )
}

export function FilterTab({ stack, edit }: { stack: QuickEditStack; edit: (p: Partial<QuickEditStack>) => void }): React.JSX.Element {
  return (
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
  )
}

export function SyncDialog(props: {
  syncList: ReturnType<typeof presentSyncGroups>
  syncGroups: SyncSettingId[]
  setSyncGroups: (f: (cur: SyncSettingId[]) => SyncSettingId[]) => void
  syncError: string | null
  busy: boolean
  onClose: () => void
  onRun: () => void
}): React.JSX.Element {
  const { syncList, syncGroups, setSyncGroups, syncError, busy, onClose, onRun } = props
  return (
    <Dialog
      title="Sync edits"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            kind="primary"
            disabled={!syncGroups.length || busy}
            onClick={onRun}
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
  )
}

export function MergeDialog(props: {
  mergeMode: ImageMergeMode
  setMergeMode: (m: ImageMergeMode) => void
  mergeError: string | null
  busy: boolean
  onClose: () => void
  onRun: () => void
}): React.JSX.Element {
  const { mergeMode, setMergeMode, mergeError, busy, onClose, onRun } = props
  const info = IMAGE_MERGE_MODE_INFO.find((m) => m.id === mergeMode)
  return (
    <Dialog
      title="Merge photos"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            kind="primary"
            disabled={busy || !info?.available}
            onClick={onRun}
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
              Selected: {info?.hint}{' '}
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
  )
}
