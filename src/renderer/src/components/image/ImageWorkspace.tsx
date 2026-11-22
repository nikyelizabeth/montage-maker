/**
 * Image page (IMG-core + IMG-quick-edit, dark behind `imageStudio`). Open a still through the shared decoder, quick-edit it
 * (turn, crop, adjust, filter) and export a NEW file (PNG / JPEG / WebP). The edits are a small non-destructive stack kept beside
 * the picture (this browser profile, keyed by path); the original is never changed. Layers, retouch and AI stay out of this slice.
 */
import { useEffect, useRef, useState } from 'react'
import { Button, ErrorNotice, Notice, SegmentedControl, Select, Slider } from '../../ui'
import { imageStudioClient } from '../../store/imageStudioClient'
import { t } from '../../store/i18n'
import { takeImageHandoff, usePendingImageHandoff } from '../../store/imageHandoff'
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
import type { GradeAdjustments } from '../../../../shared/colour/gradeSpec'

interface Opened { path: string; width: number; height: number; preview: string }

const LABEL: Record<ImageExportFormat, string> = { png: 'PNG (lossless)', jpeg: 'JPEG', webp: 'WebP' }
type Panel = 'crop' | 'adjust' | 'filter'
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

export function ImageWorkspace(): React.JSX.Element {
  const [opened, setOpened] = useState<Opened | null>(null)
  const [edited, setEdited] = useState<string | null>(null)
  const [stack, setStack] = useState<QuickEditStack>(identityQuickEdit())
  const [panel, setPanel] = useState<Panel>('adjust')
  const [aspect, setAspect] = useState<Aspect>('free')
  const [showBefore, setShowBefore] = useState(false)
  const [format, setFormat] = useState<ImageExportFormat>(DEFAULT_IMAGE_EXPORT.format)
  const [quality, setQuality] = useState<number>(DEFAULT_IMAGE_EXPORT.quality)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const asked = usePendingImageHandoff()
  const seq = useRef(0)

  const load = async (file: string): Promise<void> => {
    setBusy(true); setError(null); setSaved(null)
    const r = await imageStudioClient.open(file)
    setBusy(false)
    if (r.ok) {
      setOpened({ path: file, width: r.width, height: r.height, preview: r.preview })
      setStack(loadStack(file)); setEdited(null); setShowBefore(false); setAspect('free')
    } else setError(r.reason)
  }

  // Edit in Image Studio (from Library / Player / Capture): open what was asked for, once.
  useEffect(() => {
    if (!asked) return
    const p = takeImageHandoff()
    if (p) void load(p)
  }, [asked])

  // Re-render the edited preview shortly after the stack changes (stale answers are dropped).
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
    const r = await imageStudioClient.export(opened.path, { format, quality }, stack)
    setBusy(false)
    if (r.ok) setSaved(r.path)
    else if (r.reason !== 'Export cancelled.') setError(r.reason)
  }

  const edit = (patch: Partial<QuickEditStack>): void => setStack((s) => cleanQuickEdit({ ...s, ...patch }))
  const turn = (by: 90 | 270): void => edit({ turn: (((stack.turn + by) % 360) as QuickEditTurn), crop: undefined })
  const crop = stack.crop ?? { x: 0, y: 0, w: 1, h: 1 }
  const setCrop = (c: Partial<typeof crop>): void => edit({ crop: { ...crop, ...c } })
  const applyAspect = (a: Aspect): void => {
    setAspect(a)
    const r = ASPECTS.find((x) => x.value === a)?.r
    if (!r || !opened) { if (a === 'free') edit({ crop: undefined }); return }
    const sideways = stack.turn === 90 || stack.turn === 270
    const W = sideways ? opened.height : opened.width, H = sideways ? opened.width : opened.height
    const w = Math.min(1, (H * r) / W), h = Math.min(1, W / r / H)
    edit({ crop: { x: (1 - w) / 2, y: (1 - h) / 2, w, h } })
  }
  const identity = isIdentityQuickEdit(stack)
  const shown = opened ? (showBefore || !edited ? opened.preview : edited) : null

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
        <Button onClick={() => void exportNew()} disabled={!opened || busy} data-testid="image-export">Export as new file</Button>
      </div>
      {error ? <ErrorNotice title="Image">{error}</ErrorNotice> : null}
      {saved ? <Notice tone="accent" testId="image-saved">Saved a new file: {saved}. The original was not changed.</Notice> : null}
      {opened ? (
        <div className="image-edit" data-testid="image-quick-edit" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <figure className="image-stage" style={{ flex: '1 1 320px', margin: 0 }}>
            <img src={shown ?? opened.preview} alt={showBefore ? 'The original picture' : 'The open picture with your edits'} className="image-preview" data-testid="image-preview" style={{ maxWidth: '100%' }} />
            <figcaption className="ui-hint">{opened.width} × {opened.height} px. The original stays untouched; export makes a new file.</figcaption>
          </figure>
          <div className="image-edit-panel" style={{ flex: '0 1 300px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <SegmentedControl<Panel>
              label={t('image.quickEdit')}
              value={panel}
              onChange={setPanel}
              items={[{ id: 'crop', label: 'Crop', testId: 'qe-tab-crop' }, { id: 'adjust', label: 'Adjust', testId: 'qe-tab-adjust' }, { id: 'filter', label: 'Filter', testId: 'qe-tab-filter' }]}
            />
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
    </section>
  )
}
