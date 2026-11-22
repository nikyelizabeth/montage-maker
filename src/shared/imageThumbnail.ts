/**
 * Image Studio thumbnail maker (IMG-thumbnail / IM-1). Pure: no I/O, no Electron, no network.
 * Templates + text/outline presets + A/B variants on dated platform sizes. Bundled licence-clean fonts only.
 * Extends Image Studio export (new file only); subject cut-out uses existing masks / quick-edit — never cloud.
 */
import { IMAGE_STUDIO_EXPORT_FORMATS, type ImageExportFormat } from './imageStudio'
import { IMAGE_PLATFORM_SIZES_AS_OF, cleanImagePlatformSizeId, imagePlatformSizeById } from './imagePlatformSizes'

export const IMAGE_THUMBNAIL_FEATURE = 'image-templates' as const
export const IMAGE_THUMBNAIL_AS_OF = IMAGE_PLATFORM_SIZES_AS_OF

export const IMAGE_THUMBNAIL_TEMPLATES = ['subject-left', 'subject-right', 'subject-center', 'text-heavy'] as const
export type ImageThumbnailTemplate = (typeof IMAGE_THUMBNAIL_TEMPLATES)[number]

export const IMAGE_THUMBNAIL_TEXT_PRESETS = ['bold-fill', 'outline', 'shadow-outline'] as const
export type ImageThumbnailTextPreset = (typeof IMAGE_THUMBNAIL_TEXT_PRESETS)[number]

export const IMAGE_THUMBNAIL_VARIANTS = ['A', 'B'] as const
export type ImageThumbnailVariant = (typeof IMAGE_THUMBNAIL_VARIANTS)[number]

export interface ImageThumbnailTemplateInfo {
  id: ImageThumbnailTemplate
  label: string
  hint: string
}

export const IMAGE_THUMBNAIL_TEMPLATE_INFO: readonly ImageThumbnailTemplateInfo[] = [
  {
    id: 'subject-left',
    label: 'Subject left',
    hint: 'Picture covers the left; bold title sits on the right band.'
  },
  {
    id: 'subject-right',
    label: 'Subject right',
    hint: 'Picture covers the right; bold title sits on the left band.'
  },
  {
    id: 'subject-center',
    label: 'Subject center',
    hint: 'Full-bleed picture with a lower title band.'
  },
  {
    id: 'text-heavy',
    label: 'Text heavy',
    hint: 'Full-bleed picture with a large centred title and subtitle.'
  }
]

export interface ImageThumbnailTextPresetInfo {
  id: ImageThumbnailTextPreset
  label: string
  hint: string
}

export const IMAGE_THUMBNAIL_TEXT_PRESET_INFO: readonly ImageThumbnailTextPresetInfo[] = [
  { id: 'bold-fill', label: 'Bold fill', hint: 'Thick light fill for dark pictures.' },
  { id: 'outline', label: 'Outline', hint: 'Light fill with a dark stroke so letters stay readable.' },
  { id: 'shadow-outline', label: 'Shadow + outline', hint: 'Fill, stroke and a soft shadow for busy pictures.' }
]

/**
 * Licence-clean bundled assets for the thumbnail maker.
 * No platform logos, no trademarked artwork, no network downloads.
 */
export const IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE: readonly {
  asset: string
  licence: string
  use: string
  verdict: 'shipped' | 'forbidden'
}[] = [
  {
    asset: 'Inter (@fontsource/inter, SIL OFL 1.1)',
    licence: 'SIL OFL 1.1',
    use: 'Default bold title / subtitle in UI preview (fonts.css)',
    verdict: 'shipped'
  },
  {
    asset: 'Space Grotesk (@fontsource/space-grotesk, SIL OFL 1.1)',
    licence: 'SIL OFL 1.1',
    use: 'Optional display title preset in UI preview',
    verdict: 'shipped'
  },
  {
    asset: 'First-party geometric accent bars / bands (MIT, ours)',
    licence: 'MIT (ours)',
    use: 'Neutral colour bands behind text; no brand marks',
    verdict: 'shipped'
  },
  {
    asset: 'Trademarked platform logos / official artwork',
    licence: 'Proprietary trademark',
    use: 'Never bundled or drawn',
    verdict: 'forbidden'
  },
  {
    asset: 'Network template / font / asset downloads',
    licence: 'Network',
    use: 'Forbidden — offline bundled assets only',
    verdict: 'forbidden'
  }
]

export function imageThumbnailAssetForbids(name: string): boolean {
  const n = name.toLowerCase()
  return IMAGE_THUMBNAIL_ASSET_LICENCE_TABLE.some(
    (r) => r.verdict === 'forbidden' && (n.includes('logo') || n.includes('trademark') || n.includes('network') || r.asset.toLowerCase().includes(n))
  )
}

export interface ImageThumbnailSpec {
  sizeId: string
  template: ImageThumbnailTemplate
  textPreset: ImageThumbnailTextPreset
  variant: ImageThumbnailVariant
  title: string
  subtitle: string
  /** Font family name for SVG/CSS: Inter or Space Grotesk (OFL). */
  font: 'Inter' | 'Space Grotesk'
  format: ImageExportFormat
  quality: number
}

export const DEFAULT_IMAGE_THUMBNAIL: ImageThumbnailSpec = {
  sizeId: 'video-thumb-1280x720',
  template: 'subject-center',
  textPreset: 'outline',
  variant: 'A',
  title: 'Your title',
  subtitle: '',
  font: 'Inter',
  format: 'jpeg',
  quality: 90
}

const TITLE_MAX = 80
const SUB_MAX = 120

const clampStr = (s: unknown, max: number, fallback: string): string => {
  if (typeof s !== 'string') return fallback
  const t = s.replace(/\s+/g, ' ').trim()
  return t.slice(0, max) || fallback
}

export function cleanImageThumbnailTemplate(raw: unknown): ImageThumbnailTemplate | null {
  return (IMAGE_THUMBNAIL_TEMPLATES as readonly unknown[]).includes(raw) ? (raw as ImageThumbnailTemplate) : null
}

export function cleanImageThumbnailTextPreset(raw: unknown): ImageThumbnailTextPreset | null {
  return (IMAGE_THUMBNAIL_TEXT_PRESETS as readonly unknown[]).includes(raw) ? (raw as ImageThumbnailTextPreset) : null
}

export function cleanImageThumbnailVariant(raw: unknown): ImageThumbnailVariant | null {
  return (IMAGE_THUMBNAIL_VARIANTS as readonly unknown[]).includes(raw) ? (raw as ImageThumbnailVariant) : null
}

/** Hostile-input cleaner for export / UI. */
export function cleanImageThumbnailSpec(raw: unknown): { ok: true; value: ImageThumbnailSpec } | { ok: false; reason: string } {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const sizeId = cleanImagePlatformSizeId(o.sizeId) ?? DEFAULT_IMAGE_THUMBNAIL.sizeId
  if (!imagePlatformSizeById(sizeId)) return { ok: false, reason: 'Choose a platform size from the dated table.' }
  const template = cleanImageThumbnailTemplate(o.template) ?? DEFAULT_IMAGE_THUMBNAIL.template
  const textPreset = cleanImageThumbnailTextPreset(o.textPreset) ?? DEFAULT_IMAGE_THUMBNAIL.textPreset
  const variant = cleanImageThumbnailVariant(o.variant) ?? DEFAULT_IMAGE_THUMBNAIL.variant
  const title = clampStr(o.title, TITLE_MAX, DEFAULT_IMAGE_THUMBNAIL.title)
  const subtitle = typeof o.subtitle === 'string' ? o.subtitle.replace(/\s+/g, ' ').trim().slice(0, SUB_MAX) : ''
  const font = o.font === 'Space Grotesk' ? 'Space Grotesk' : 'Inter'
  const format = (IMAGE_STUDIO_EXPORT_FORMATS as readonly unknown[]).includes(o.format)
    ? (o.format as ImageExportFormat)
    : DEFAULT_IMAGE_THUMBNAIL.format
  const q = typeof o.quality === 'number' && Number.isFinite(o.quality) ? Math.round(o.quality) : DEFAULT_IMAGE_THUMBNAIL.quality
  return {
    ok: true,
    value: {
      sizeId,
      template,
      textPreset,
      variant,
      title,
      subtitle,
      font,
      format,
      quality: Math.min(100, Math.max(1, q))
    }
  }
}

export interface ThumbnailLayout {
  /** Cover rect for the picture (0..1 of canvas). */
  image: { x: number; y: number; w: number; h: number }
  /** Semi-opaque band behind text (0..1). */
  band: { x: number; y: number; w: number; h: number }
  title: { x: number; y: number; maxW: number; size: number }
  subtitle: { x: number; y: number; maxW: number; size: number }
  titleScale: number
}

/** Layout fractions for a template × A/B variant (A = base; B = larger type / alternate band). */
export function thumbnailLayout(template: ImageThumbnailTemplate, variant: ImageThumbnailVariant, width: number, height: number): ThumbnailLayout {
  const titleScale = variant === 'B' ? 1.18 : 1
  const short = Math.min(width, height)
  const titlePx = Math.round(short * 0.09 * titleScale)
  const subPx = Math.round(short * 0.045 * titleScale)

  if (template === 'subject-left') {
    return {
      image: { x: 0, y: 0, w: 0.58, h: 1 },
      band: { x: 0.55, y: 0, w: 0.45, h: 1 },
      title: { x: 0.58, y: 0.38, maxW: 0.38, size: titlePx },
      subtitle: { x: 0.58, y: 0.55, maxW: 0.38, size: subPx },
      titleScale
    }
  }
  if (template === 'subject-right') {
    return {
      image: { x: 0.42, y: 0, w: 0.58, h: 1 },
      band: { x: 0, y: 0, w: 0.45, h: 1 },
      title: { x: 0.04, y: 0.38, maxW: 0.38, size: titlePx },
      subtitle: { x: 0.04, y: 0.55, maxW: 0.38, size: subPx },
      titleScale
    }
  }
  if (template === 'text-heavy') {
    return {
      image: { x: 0, y: 0, w: 1, h: 1 },
      band: { x: 0.08, y: 0.28, w: 0.84, h: 0.44 },
      title: { x: 0.12, y: 0.42, maxW: 0.76, size: Math.round(titlePx * 1.15) },
      subtitle: { x: 0.12, y: 0.58, maxW: 0.76, size: subPx },
      titleScale
    }
  }
  // subject-center
  const bandH = variant === 'B' ? 0.34 : 0.28
  return {
    image: { x: 0, y: 0, w: 1, h: 1 },
    band: { x: 0, y: 1 - bandH, w: 1, h: bandH },
    title: { x: 0.06, y: 1 - bandH + 0.1, maxW: 0.88, size: titlePx },
    subtitle: { x: 0.06, y: 1 - bandH + 0.2, maxW: 0.88, size: subPx },
    titleScale
  }
}

/** Build A and B variants from a cleaned base (same size/title; B bumps type / band). */
export function buildAbVariants(base: unknown): { A: ImageThumbnailSpec; B: ImageThumbnailSpec } {
  const cleaned = cleanImageThumbnailSpec(base)
  const v = cleaned.ok ? cleaned.value : { ...DEFAULT_IMAGE_THUMBNAIL }
  return {
    A: { ...v, variant: 'A' },
    B: { ...v, variant: 'B', textPreset: v.textPreset === 'bold-fill' ? 'outline' : v.textPreset }
  }
}

const escapeXml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** SVG overlay (text + band) composited onto the cover picture. Uses OFL font names; sharp falls back to sans-serif. */
export function thumbnailOverlaySvg(spec: ImageThumbnailSpec, width: number, height: number): string {
  const layout = thumbnailLayout(spec.template, spec.variant, width, height)
  const bandX = Math.round(layout.band.x * width)
  const bandY = Math.round(layout.band.y * height)
  const bandW = Math.round(layout.band.w * width)
  const bandH = Math.round(layout.band.h * height)
  const titleX = Math.round(layout.title.x * width)
  const titleY = Math.round(layout.title.y * height)
  const subX = Math.round(layout.subtitle.x * width)
  const subY = Math.round(layout.subtitle.y * height)
  const titleMax = Math.round(layout.title.maxW * width)
  const font = escapeXml(spec.font)
  const title = escapeXml(spec.title)
  const subtitle = escapeXml(spec.subtitle)

  let fill = '#f5f5f5'
  let stroke = 'none'
  let strokeW = 0
  let filter = ''
  if (spec.textPreset === 'outline') {
    stroke = '#111111'
    strokeW = Math.max(2, Math.round(layout.title.size * 0.08))
  } else if (spec.textPreset === 'shadow-outline') {
    stroke = '#111111'
    strokeW = Math.max(2, Math.round(layout.title.size * 0.08))
    filter = 'url(#thumbShadow)'
  }

  const shadowDef =
    spec.textPreset === 'shadow-outline'
      ? `<defs><filter id="thumbShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="${Math.max(2, Math.round(layout.title.size * 0.06))}" stdDeviation="${Math.max(2, Math.round(layout.title.size * 0.05))}" flood-color="#000" flood-opacity="0.55"/></filter></defs>`
      : ''

  const subBlock = subtitle
    ? `<text x="${subX}" y="${subY}" font-family="${font}, Inter, Arial, sans-serif" font-size="${layout.subtitle.size}" font-weight="600" fill="${fill}" ${stroke !== 'none' ? `stroke="${stroke}" stroke-width="${Math.max(1, Math.round(strokeW * 0.6))}" paint-order="stroke"` : ''} ${filter ? `filter="${filter}"` : ''}>${subtitle}</text>`
    : ''

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${shadowDef}
<rect x="${bandX}" y="${bandY}" width="${bandW}" height="${bandH}" fill="#0a0a0a" fill-opacity="0.55"/>
<text x="${titleX}" y="${titleY}" font-family="${font}, Inter, Arial, sans-serif" font-size="${layout.title.size}" font-weight="800" fill="${fill}" ${stroke !== 'none' ? `stroke="${stroke}" stroke-width="${strokeW}" paint-order="stroke"` : ''} ${filter ? `filter="${filter}"` : ''}>
  <tspan x="${titleX}" textLength="${titleMax}" lengthAdjust="spacingAndGlyphs">${title}</tspan>
</text>
${subBlock}
</svg>`
}

export interface ImageThumbnailExportRequest {
  src: string
  dest: string
  spec: ImageThumbnailSpec
  /** Optional quick-edit stack (masks / crop / adjust) — originals untouched. */
  edits?: unknown
}
