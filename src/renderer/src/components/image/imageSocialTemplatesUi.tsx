/**
 * Social templates gallery (IMG-social-templates): covers, banners, story/post frames on dated platform sizes.
 * Bundled licence-clean starters only; opens a non-destructive draft into Image Studio.
 */
import { useMemo, useState } from 'react'
import { Button, ErrorNotice, Notice, Popover, SegmentedControl, TextField } from '../../ui'
import {
  IMAGE_PLATFORM_SIZES_AS_OF,
  imagePlatformSizeById
} from '../../../../shared/imagePlatformSizes'
import {
  IMAGE_SOCIAL_CATEGORIES,
  IMAGE_SOCIAL_TEMPLATES_AS_OF,
  cleanSocialTemplateEditDoc,
  listImageSocialTemplates,
  openSocialTemplateEditDoc,
  socialTemplateLayout,
  type ImageSocialCategory,
  type SocialTemplateEditDoc
} from '../../../../shared/imageSocialTemplates'

export interface SocialTemplatesGalleryProps {
  /** Optional open picture used as cover when opening a template. */
  coverSrc?: string | null
  coverPreview?: string | null
  busy: boolean
  onClose: () => void
  /** Materialize draft then load it in Image Studio. */
  onOpenDraft: (doc: SocialTemplateEditDoc) => Promise<void>
  /** Export composition as a new file without leaving the gallery. */
  onExport: (doc: SocialTemplateEditDoc) => Promise<void>
}

const CAT_LABEL: Record<ImageSocialCategory | 'all', string> = {
  all: 'All',
  cover: 'Covers',
  banner: 'Banners',
  story: 'Stories',
  post: 'Posts'
}

export function SocialTemplatesGallery({
  coverSrc,
  coverPreview,
  busy,
  onClose,
  onOpenDraft,
  onExport
}: SocialTemplatesGalleryProps): React.JSX.Element {
  const [category, setCategory] = useState<ImageSocialCategory | 'all'>('all')
  const [selectedId, setSelectedId] = useState(listImageSocialTemplates()[0]?.id ?? 'post-square')
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const templates = useMemo(
    () => (category === 'all' ? listImageSocialTemplates() : listImageSocialTemplates(category)),
    [category]
  )

  const selected = templates.find((t) => t.id === selectedId) ?? templates[0] ?? null
  const size = selected ? imagePlatformSizeById(selected.sizeId) : null

  const doc: SocialTemplateEditDoc | null = useMemo(() => {
    if (!selected) return null
    const opened = openSocialTemplateEditDoc(selected.id, {
      title: title || selected.defaultTitle,
      subtitle: subtitle || selected.defaultSubtitle,
      coverSrc: coverSrc ?? undefined,
      format: 'png'
    })
    return opened.ok ? opened.value : null
  }, [selected, title, subtitle, coverSrc])

  const layout = doc && size ? socialTemplateLayout(doc.layout, 'A', size.width, size.height) : null
  const previewScale = size ? Math.min(1, 280 / size.width, 360 / size.height) : 0.25

  const run = async (fn: () => Promise<void>): Promise<void> => {
    setError(null)
    setNote(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    }
  }

  return (
    <div className="image-social-gallery" data-testid="image-social-gallery">
      <div className="image-tool-split">
        <div className="image-tool-form">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="ui-hint">Social templates</span>
            <Popover label="About social templates" trigger="?">
              <p className="ui-hint">
                Bundled starter layouts for common creator sizes (dated {IMAGE_SOCIAL_TEMPLATES_AS_OF}
                ). No platform logos, no downloads, no posting. Opening makes a new draft in Image Studio; the original
                picture is never changed.
              </p>
            </Popover>
          </div>
          {error ? <ErrorNotice title="Social templates">{error}</ErrorNotice> : null}
          {note ? <Notice tone="accent" testId="image-social-note">{note}</Notice> : null}
          <SegmentedControl<ImageSocialCategory | 'all'>
            label="Category"
            value={category}
            onChange={setCategory}
            items={[
              { id: 'all' as const, label: CAT_LABEL.all, testId: 'image-social-cat-all' },
              ...IMAGE_SOCIAL_CATEGORIES.map((c) => ({
                id: c,
                label: CAT_LABEL[c],
                testId: `image-social-cat-${c}`
              }))
            ]}
          />
          <p className="ui-hint" data-testid="image-social-size-asof">
            Platform sizes as of {IMAGE_PLATFORM_SIZES_AS_OF}. Labels describe common uses only.
          </p>
          <div className="image-social-list" data-testid="image-social-list" role="list">
            {templates.map((t) => {
              const s = imagePlatformSizeById(t.sizeId)
              const active = selected?.id === t.id
              return (
                <Button
                  key={t.id}
                  kind="ghost"
                  selected={active}
                  className="image-social-card"
                  data-testid={`image-social-tpl-${t.id}`}
                  role="listitem"
                  onClick={() => {
                    setSelectedId(t.id)
                    setTitle('')
                    setSubtitle('')
                  }}
                >
                  <span className="image-social-card-title">{t.title}</span>
                  <span className="ui-hint">
                    {CAT_LABEL[t.category]}
                    {s ? ` · ${s.width} × ${s.height}` : ''}
                  </span>
                </Button>
              )
            })}
          </div>
          {selected ? (
            <>
              <TextField
                label="Title"
                value={title || selected.defaultTitle}
                onChange={setTitle}
                data-testid="image-social-title"
              />
              <TextField
                label="Subtitle"
                value={subtitle || selected.defaultSubtitle}
                onChange={setSubtitle}
                data-testid="image-social-subtitle"
              />
              <p className="ui-hint" data-testid="image-social-hint">
                {selected.hint}
              </p>
            </>
          ) : null}
        </div>
        <div
          className="image-social-preview image-tool-preview"
          data-testid="image-social-preview"
        >
          {size && layout && doc ? (
            <>
              <p className="ui-hint" data-testid="image-social-real-size">
                Real size {size.width} × {size.height} px (preview ×{previewScale.toFixed(2)})
              </p>
              <div
                className={`image-social-frame image-social-frame--${selected?.starterBg ?? 'slate'}`}
                data-testid="image-social-frame"
                data-bg={selected?.starterBg ?? 'slate'}
                style={{
                  width: Math.round(size.width * previewScale),
                  height: Math.round(size.height * previewScale),
                  position: 'relative',
                  overflow: 'hidden',
                  backgroundImage: coverPreview ? `url(${coverPreview})` : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              >
                <div
                  className="image-social-band"
                  style={{
                    position: 'absolute',
                    left: `${layout.band.x * 100}%`,
                    top: `${layout.band.y * 100}%`,
                    width: `${layout.band.w * 100}%`,
                    height: `${layout.band.h * 100}%`
                  }}
                />
                <div
                  className="image-social-title"
                  data-testid="image-social-preview-title"
                  style={{
                    position: 'absolute',
                    left: `${layout.title.x * 100}%`,
                    top: `${layout.title.y * 100}%`,
                    width: `${layout.title.maxW * 100}%`,
                    fontSize: Math.max(10, Math.round(layout.title.size * previewScale)),
                    fontFamily: `${doc.font}, Inter, sans-serif`,
                    fontWeight: 800
                  }}
                >
                  {doc.title}
                </div>
              </div>
            </>
          ) : (
            <p className="ui-hint">Pick a template</p>
          )}
        </div>
      </div>
      <div className="image-tool-actions">
        <Button onClick={onClose} disabled={busy}>
          Close
        </Button>
        <Button
          disabled={busy || !doc}
          data-testid="image-social-export"
          onClick={() => {
            if (!doc) return
            const cleaned = cleanSocialTemplateEditDoc(doc)
            if (!cleaned.ok) {
              setError(cleaned.reason)
              return
            }
            void run(async () => {
              await onExport(cleaned.value)
              setNote('Exported a new file.')
            })
          }}
        >
          Export new file…
        </Button>
        <Button
          kind="primary"
          disabled={busy || !doc}
          data-testid="image-social-open"
          title="Save a new draft, then open it in Image Studio for editing"
          onClick={() => {
            if (!doc) return
            const cleaned = cleanSocialTemplateEditDoc(doc)
            if (!cleaned.ok) {
              setError(cleaned.reason)
              return
            }
            void run(async () => {
              await onOpenDraft(cleaned.value)
            })
          }}
        >
          Open in Image Studio…
        </Button>
      </div>
    </div>
  )
}
