/**
 * Thumbnail maker dialog (IMG-thumbnail): platform sizes, templates, text presets, A/B, real-size preview chrome.
 * No platform logos; OFL fonts via fonts.css; export writes a new file only.
 */
import { useMemo, useState } from 'react'
import { Button, ErrorNotice, Notice, Popover, SegmentedControl, Select, TextField } from '../../ui'
import { IMAGE_PLATFORM_SIZES, imagePlatformSizeById, IMAGE_PLATFORM_SIZES_AS_OF } from '../../../../shared/imagePlatformSizes'
import {
  DEFAULT_IMAGE_THUMBNAIL,
  IMAGE_THUMBNAIL_TEMPLATE_INFO,
  IMAGE_THUMBNAIL_TEXT_PRESET_INFO,
  buildAbVariants,
  cleanImageThumbnailSpec,
  thumbnailLayout,
  type ImageThumbnailSpec,
  type ImageThumbnailTemplate,
  type ImageThumbnailTextPreset,
  type ImageThumbnailVariant
} from '../../../../shared/imageThumbnail'
import type { ImageExportFormat } from '../../../../shared/imageStudio'
import { IMAGE_STUDIO_EXPORT_FORMATS } from '../../../../shared/imageStudio'

const FORMAT_LABEL: Record<ImageExportFormat, string> = { png: 'PNG', jpeg: 'JPEG', webp: 'WebP' }

export interface ThumbnailDialogProps {
  previewSrc: string | null
  busy: boolean
  onClose: () => void
  onExport: (spec: ImageThumbnailSpec) => Promise<void>
  onExportAb: (specs: { A: ImageThumbnailSpec; B: ImageThumbnailSpec }) => Promise<void>
}

export function ThumbnailMakerDialog({ previewSrc, busy, onClose, onExport, onExportAb }: ThumbnailDialogProps): React.JSX.Element {
  const [spec, setSpec] = useState<ImageThumbnailSpec>(() => ({ ...DEFAULT_IMAGE_THUMBNAIL }))
  const [chrome, setChrome] = useState<'dark' | 'light'>('dark')
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const size = imagePlatformSizeById(spec.sizeId) ?? IMAGE_PLATFORM_SIZES[0]!
  const layout = useMemo(
    () => thumbnailLayout(spec.template, spec.variant, size.width, size.height),
    [spec.template, spec.variant, size.width, size.height]
  )

  const patch = (p: Partial<ImageThumbnailSpec>): void => {
    const next = cleanImageThumbnailSpec({ ...spec, ...p })
    if (next.ok) setSpec(next.value)
  }

  const runOne = async (): Promise<void> => {
    setError(null)
    setNote(null)
    try {
      await onExport(spec)
      setNote(`Saved variant ${spec.variant}. The original was not changed.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.')
    }
  }

  const runAb = async (): Promise<void> => {
    setError(null)
    setNote(null)
    try {
      await onExportAb(buildAbVariants(spec))
      setNote('Saved A and B variants. The original was not changed.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.')
    }
  }

  const maxPreview = 300
  const scale = Math.min(1, maxPreview / size.width, maxPreview / size.height)
  const pw = Math.round(size.width * scale)
  const ph = Math.round(size.height * scale)

  // Preview chrome uses theme tokens only (design:check — no raw hex/rgba in this file).
  const chromeBg = chrome === 'dark' ? 'var(--panel-2)' : 'var(--panel)'
  const chromeFg = 'var(--text)'

  return (
    <>
      <div className="image-tool-split" data-testid="image-thumbnail-dialog">
        <div className="image-tool-form">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="ui-hint">Thumbnail maker</span>
            <Popover label="About thumbnail maker" trigger="?">
              <p className="ui-hint">
                Pick a dated platform size (table as of {IMAGE_PLATFORM_SIZES_AS_OF}), a layout template and a text preset.
                {' '}{size.commonUses}
                Export writes a <strong>new</strong> file; the original stays untouched. No platform logos, no network, no posting.
                Subject framing uses your current quick-edit crop and Local masks when you export.
              </p>
            </Popover>
          </div>
          {error ? <ErrorNotice title="Thumbnail">{error}</ErrorNotice> : null}
          {note ? <Notice tone="accent" testId="image-thumbnail-note">{note}</Notice> : null}
          <Select
            label="Size"
            value={spec.sizeId}
            options={IMAGE_PLATFORM_SIZES.map((s) => ({
              value: s.id,
              label: `${s.label} (${s.width}×${s.height})`
            }))}
            onChange={(id) => patch({ sizeId: id })}
            testId="image-thumbnail-size"
          />
          <SegmentedControl<ImageThumbnailTemplate>
            label="Template"
            value={spec.template}
            onChange={(template) => patch({ template })}
            items={IMAGE_THUMBNAIL_TEMPLATE_INFO.map((t) => ({
              id: t.id,
              label: t.label,
              testId: `image-thumbnail-tpl-${t.id}`
            }))}
          />
          <SegmentedControl<ImageThumbnailTextPreset>
            label="Text style"
            value={spec.textPreset}
            onChange={(textPreset) => patch({ textPreset })}
            items={IMAGE_THUMBNAIL_TEXT_PRESET_INFO.map((t) => ({
              id: t.id,
              label: t.label,
              testId: `image-thumbnail-text-${t.id}`
            }))}
          />
          <SegmentedControl<ImageThumbnailVariant>
            label="Variant"
            value={spec.variant}
            onChange={(variant) => patch({ variant })}
            items={[
              { id: 'A', label: 'A', testId: 'image-thumbnail-var-A' },
              { id: 'B', label: 'B', testId: 'image-thumbnail-var-B' }
            ]}
          />
          <TextField label="Title" value={spec.title} onChange={(title) => patch({ title })} data-testid="image-thumbnail-title" />
          <TextField label="Subtitle" value={spec.subtitle} onChange={(subtitle) => patch({ subtitle })} data-testid="image-thumbnail-subtitle" />
          <Select
            label="Font"
            value={spec.font}
            options={[
              { value: 'Inter', label: 'Inter (OFL)' },
              { value: 'Space Grotesk', label: 'Space Grotesk (OFL)' }
            ]}
            onChange={(font) => patch({ font: font as ImageThumbnailSpec['font'] })}
            testId="image-thumbnail-font"
          />
          <Select
            label="Format"
            value={spec.format}
            options={IMAGE_STUDIO_EXPORT_FORMATS.map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
            onChange={(format) => patch({ format })}
            testId="image-thumbnail-format"
          />
          <SegmentedControl<'dark' | 'light'>
            label="Preview chrome"
            value={chrome}
            onChange={setChrome}
            items={[
              { id: 'dark', label: 'Dark', testId: 'image-thumbnail-chrome-dark' },
              { id: 'light', label: 'Light', testId: 'image-thumbnail-chrome-light' }
            ]}
          />
        </div>
        <div
          data-testid="image-thumbnail-preview"
          className="image-tool-preview"
          style={{ background: chromeBg }}
        >
          <div
            className="ui-hint"
            data-testid="image-thumbnail-real-size"
            style={{ color: chromeFg }}
          >
            Real size {size.width} × {size.height} px
            {scale < 1 ? ` (preview ×${scale.toFixed(2)})` : ''}
            {size.preview === 'watch' ? ' · watch-page frame' : size.preview === 'mobile' ? ' · mobile frame' : ''}
          </div>
          <div
            data-testid="image-thumbnail-frame"
            className={
              size.preview === 'mobile'
                ? 'image-thumbnail-frame image-thumbnail-frame--mobile'
                : size.preview === 'watch'
                  ? 'image-thumbnail-frame image-thumbnail-frame--watch'
                  : 'image-thumbnail-frame'
            }
            style={{
              width: pw,
              height: ph,
              position: 'relative',
              overflow: 'hidden',
              background: 'var(--bg)',
              borderRadius: size.preview === 'mobile' ? 12 : 2
            }}
          >
            {previewSrc ? (
              <img
                src={previewSrc}
                alt=""
                style={{
                  position: 'absolute',
                  left: `${layout.image.x * 100}%`,
                  top: `${layout.image.y * 100}%`,
                  width: `${layout.image.w * 100}%`,
                  height: `${layout.image.h * 100}%`,
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
            ) : null}
            <div
              aria-hidden
              className="image-thumbnail-band"
              style={{
                position: 'absolute',
                left: `${layout.band.x * 100}%`,
                top: `${layout.band.y * 100}%`,
                width: `${layout.band.w * 100}%`,
                height: `${layout.band.h * 100}%`
              }}
            />
            <div
              data-testid="image-thumbnail-preview-title"
              className={
                spec.textPreset === 'shadow-outline'
                  ? 'image-thumbnail-title image-thumbnail-title--shadow'
                  : spec.textPreset === 'outline'
                    ? 'image-thumbnail-title image-thumbnail-title--outline'
                    : 'image-thumbnail-title'
              }
              style={{
                position: 'absolute',
                left: `${layout.title.x * 100}%`,
                top: `${layout.title.y * 100}%`,
                width: `${layout.title.maxW * 100}%`,
                fontFamily: `${spec.font}, Inter, sans-serif`,
                fontWeight: 800,
                fontSize: Math.max(10, Math.round(layout.title.size * scale)),
                lineHeight: 1.1,
                pointerEvents: 'none'
              }}
            >
              {spec.title}
            </div>
            {spec.subtitle ? (
              <div
                className="image-thumbnail-title"
                style={{
                  position: 'absolute',
                  left: `${layout.subtitle.x * 100}%`,
                  top: `${layout.subtitle.y * 100}%`,
                  width: `${layout.subtitle.maxW * 100}%`,
                  fontFamily: `${spec.font}, Inter, sans-serif`,
                  fontWeight: 600,
                  fontSize: Math.max(8, Math.round(layout.subtitle.size * scale)),
                  lineHeight: 1.15,
                  pointerEvents: 'none'
                }}
              >
                {spec.subtitle}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="image-tool-actions">
        <Button onClick={onClose}>Close</Button>
        <Button
          kind="primary"
          disabled={busy || !previewSrc}
          onClick={() => void runOne()}
          data-testid="image-thumbnail-export"
          title="Save the selected variant as a new file"
        >
          Export {spec.variant}…
        </Button>
        <Button
          disabled={busy || !previewSrc}
          onClick={() => void runAb()}
          data-testid="image-thumbnail-export-ab"
          title="Save both A and B as two new files"
        >
          Export A + B…
        </Button>
      </div>
    </>
  )
}
