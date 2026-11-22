/**
 * Social templates gallery (IMG-social-templates). Pure: no I/O, no Electron, no network.
 * Bundled starter layouts on the dated platform size table from IMG-thumbnail.
 * Licence-clean fonts/assets only; no brand logos, no trademarked artwork, no posting APIs.
 */
import { IMAGE_STUDIO_EXPORT_FORMATS, type ImageExportFormat } from './imageStudio'
import {
  IMAGE_PLATFORM_SIZES_AS_OF,
  cleanImagePlatformSizeId,
  imagePlatformSizeById
} from './imagePlatformSizes'
import {
  IMAGE_THUMBNAIL_TEMPLATES,
  cleanImageThumbnailTemplate,
  thumbnailLayout,
  thumbnailOverlaySvg,
  type ImageThumbnailTemplate
} from './imageThumbnail'

export const IMAGE_SOCIAL_TEMPLATES_FEATURE = 'image-social-templates' as const
export const IMAGE_SOCIAL_TEMPLATES_AS_OF = IMAGE_PLATFORM_SIZES_AS_OF
export const IMAGE_SOCIAL_MANIFEST_VERSION = 1 as const

export const IMAGE_SOCIAL_CATEGORIES = ['cover', 'banner', 'story', 'post'] as const
export type ImageSocialCategory = (typeof IMAGE_SOCIAL_CATEGORIES)[number]

/** Starter background fill (first-party geometric; no photos bundled). */
export const IMAGE_SOCIAL_STARTER_BGS = ['slate', 'dawn', 'mint', 'ink'] as const
export type ImageSocialStarterBg = (typeof IMAGE_SOCIAL_STARTER_BGS)[number]

export interface ImageSocialTemplateManifestEntry {
  /** Stable id for gallery / open / export. */
  id: string
  /** Manifest schema version this entry was authored for. */
  version: typeof IMAGE_SOCIAL_MANIFEST_VERSION
  title: string
  category: ImageSocialCategory
  /** Must resolve in IMAGE_PLATFORM_SIZES. */
  sizeId: string
  /** Reuses thumbnail layout kinds (subject bands / text-heavy). */
  layout: ImageThumbnailTemplate
  starterBg: ImageSocialStarterBg
  defaultTitle: string
  defaultSubtitle: string
  font: 'Inter' | 'Space Grotesk'
  hint: string
}

/**
 * Licence-clean bundled assets for social templates.
 * No platform logos, no trademarked artwork, no network downloads.
 */
export const IMAGE_SOCIAL_ASSET_LICENCE_TABLE: readonly {
  asset: string
  licence: string
  use: string
  verdict: 'shipped' | 'forbidden'
}[] = [
  {
    asset: 'Inter (@fontsource/inter, SIL OFL 1.1)',
    licence: 'SIL OFL 1.1',
    use: 'Default title / subtitle in gallery preview and SVG overlay',
    verdict: 'shipped'
  },
  {
    asset: 'Space Grotesk (@fontsource/space-grotesk, SIL OFL 1.1)',
    licence: 'SIL OFL 1.1',
    use: 'Optional display title on cover / banner starters',
    verdict: 'shipped'
  },
  {
    asset: 'First-party geometric starter fills + bands (MIT, ours)',
    licence: 'MIT (ours)',
    use: 'Neutral slate/dawn/mint/ink canvases and text bands; no brand marks',
    verdict: 'shipped'
  },
  {
    asset: 'Dated platform size table (imagePlatformSizes, descriptive labels)',
    licence: 'MIT (ours)',
    use: 'Cover / banner / story / post pixel sizes only',
    verdict: 'shipped'
  },
  {
    asset: 'Trademarked platform logos / official brand kits / artwork',
    licence: 'Proprietary trademark',
    use: 'Never bundled or drawn',
    verdict: 'forbidden'
  },
  {
    asset: 'Network template / font / asset downloads',
    licence: 'Network',
    use: 'Forbidden — offline bundled assets only',
    verdict: 'forbidden'
  },
  {
    asset: 'Posting / share / upload APIs',
    licence: 'Network',
    use: 'Forbidden — export local new files only',
    verdict: 'forbidden'
  }
]

export function imageSocialAssetForbids(name: string): boolean {
  const n = name.toLowerCase()
  return (
    /logo|trademark|brand.?kit|network|download|posting|upload|share.?api/.test(n) ||
    IMAGE_SOCIAL_ASSET_LICENCE_TABLE.some(
      (r) => r.verdict === 'forbidden' && r.asset.toLowerCase().includes(n)
    )
  )
}

/**
 * Bundled gallery (covers, banners, story/post frames). Sizes from IMAGE_PLATFORM_SIZES only.
 */
export const IMAGE_SOCIAL_TEMPLATES: readonly ImageSocialTemplateManifestEntry[] = [
  {
    id: 'cover-vertical-center',
    version: 1,
    title: 'Vertical cover',
    category: 'cover',
    sizeId: 'short-cover-1080x1920',
    layout: 'subject-center',
    starterBg: 'ink',
    defaultTitle: 'Cover title',
    defaultSubtitle: 'Your subtitle',
    font: 'Space Grotesk',
    hint: 'Full-bleed vertical cover with a lower title band.'
  },
  {
    id: 'cover-landscape-watch',
    version: 1,
    title: 'Landscape cover',
    category: 'cover',
    sizeId: 'video-thumb-1280x720',
    layout: 'subject-center',
    starterBg: 'slate',
    defaultTitle: 'Watch title',
    defaultSubtitle: '',
    font: 'Inter',
    hint: 'Landscape watch-page style cover with a lower band.'
  },
  {
    id: 'banner-wide',
    version: 1,
    title: 'Wide banner',
    category: 'banner',
    sizeId: 'wide-post-1600x900',
    layout: 'text-heavy',
    starterBg: 'dawn',
    defaultTitle: 'Banner headline',
    defaultSubtitle: 'Supporting line',
    font: 'Space Grotesk',
    hint: 'Wide landscape banner with centred type.'
  },
  {
    id: 'banner-link-card',
    version: 1,
    title: 'Link card',
    category: 'banner',
    sizeId: 'link-card-1200x630',
    layout: 'subject-left',
    starterBg: 'mint',
    defaultTitle: 'Link title',
    defaultSubtitle: 'Short description',
    font: 'Inter',
    hint: 'Landscape link-preview card with subject left and type on the right.'
  },
  {
    id: 'story-safe-frame',
    version: 1,
    title: 'Story safe frame',
    category: 'story',
    sizeId: 'short-cover-1080x1920',
    layout: 'text-heavy',
    starterBg: 'ink',
    defaultTitle: 'Story',
    defaultSubtitle: 'Safe margins',
    font: 'Inter',
    hint: 'Vertical story frame with inset safe margins for UI chrome.'
  },
  {
    id: 'story-bottom-band',
    version: 1,
    title: 'Story bottom band',
    category: 'story',
    sizeId: 'short-cover-1080x1920',
    layout: 'subject-center',
    starterBg: 'slate',
    defaultTitle: 'Story title',
    defaultSubtitle: '',
    font: 'Space Grotesk',
    hint: 'Vertical story with a strong lower title band.'
  },
  {
    id: 'post-square',
    version: 1,
    title: 'Square post',
    category: 'post',
    sizeId: 'square-post-1080x1080',
    layout: 'subject-center',
    starterBg: 'dawn',
    defaultTitle: 'Post title',
    defaultSubtitle: '',
    font: 'Inter',
    hint: 'Square feed still with a lower band.'
  },
  {
    id: 'post-portrait',
    version: 1,
    title: 'Portrait post',
    category: 'post',
    sizeId: 'portrait-post-1080x1350',
    layout: 'subject-right',
    starterBg: 'mint',
    defaultTitle: 'Post title',
    defaultSubtitle: 'Caption',
    font: 'Inter',
    hint: 'Tall feed still with subject on the right and type on the left.'
  }
]

export function imageSocialTemplateById(id: unknown): ImageSocialTemplateManifestEntry | null {
  return IMAGE_SOCIAL_TEMPLATES.find((t) => t.id === id) ?? null
}

export function cleanImageSocialTemplateId(raw: unknown): string | null {
  return typeof raw === 'string' && imageSocialTemplateById(raw) ? raw : null
}

export function cleanImageSocialCategory(raw: unknown): ImageSocialCategory | null {
  return (IMAGE_SOCIAL_CATEGORIES as readonly unknown[]).includes(raw) ? (raw as ImageSocialCategory) : null
}

export function listImageSocialTemplates(category?: unknown): readonly ImageSocialTemplateManifestEntry[] {
  const cat = cleanImageSocialCategory(category)
  if (!cat) return IMAGE_SOCIAL_TEMPLATES
  return IMAGE_SOCIAL_TEMPLATES.filter((t) => t.category === cat)
}

/** Validate a manifest entry (fixtures / hostile input). */
export function validateSocialTemplateEntry(
  raw: unknown
): { ok: true; value: ImageSocialTemplateManifestEntry } | { ok: false; reason: string } {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  if (o.version !== IMAGE_SOCIAL_MANIFEST_VERSION) return { ok: false, reason: 'Unknown social template manifest version.' }
  if (typeof o.id !== 'string' || !o.id.trim()) return { ok: false, reason: 'Template id is required.' }
  if (typeof o.title !== 'string' || !o.title.trim()) return { ok: false, reason: 'Template title is required.' }
  const category = cleanImageSocialCategory(o.category)
  if (!category) return { ok: false, reason: 'Choose cover, banner, story or post.' }
  const sizeId = cleanImagePlatformSizeId(o.sizeId)
  if (!sizeId || !imagePlatformSizeById(sizeId)) return { ok: false, reason: 'Size must come from the dated platform table.' }
  const layout = cleanImageThumbnailTemplate(o.layout)
  if (!layout || !(IMAGE_THUMBNAIL_TEMPLATES as readonly string[]).includes(layout)) {
    return { ok: false, reason: 'Layout must be a known thumbnail layout.' }
  }
  const starterBg = (IMAGE_SOCIAL_STARTER_BGS as readonly unknown[]).includes(o.starterBg)
    ? (o.starterBg as ImageSocialStarterBg)
    : null
  if (!starterBg) return { ok: false, reason: 'Starter background must be a bundled fill.' }
  const font = o.font === 'Space Grotesk' ? 'Space Grotesk' : o.font === 'Inter' ? 'Inter' : null
  if (!font) return { ok: false, reason: 'Font must be Inter or Space Grotesk (OFL).' }
  const defaultTitle = typeof o.defaultTitle === 'string' ? o.defaultTitle.replace(/\s+/g, ' ').trim().slice(0, 80) : 'Title'
  const defaultSubtitle =
    typeof o.defaultSubtitle === 'string' ? o.defaultSubtitle.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
  const hint = typeof o.hint === 'string' ? o.hint.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
  return {
    ok: true,
    value: {
      id: o.id.trim().slice(0, 64),
      version: IMAGE_SOCIAL_MANIFEST_VERSION,
      title: o.title.trim().slice(0, 80),
      category,
      sizeId,
      layout,
      starterBg,
      defaultTitle: defaultTitle || 'Title',
      defaultSubtitle,
      font,
      hint
    }
  }
}

/** Non-destructive edit document opened from a gallery pick (additive; originals never modified). */
export interface SocialTemplateEditDoc {
  kind: 'social-template'
  templateId: string
  sizeId: string
  title: string
  subtitle: string
  font: 'Inter' | 'Space Grotesk'
  layout: ImageThumbnailTemplate
  starterBg: ImageSocialStarterBg
  /** Optional cover picture path; never written back. */
  coverSrc?: string
  format: ImageExportFormat
  quality: number
}

export const DEFAULT_SOCIAL_EDIT_DOC: SocialTemplateEditDoc = {
  kind: 'social-template',
  templateId: 'post-square',
  sizeId: 'square-post-1080x1080',
  title: 'Post title',
  subtitle: '',
  font: 'Inter',
  layout: 'subject-center',
  starterBg: 'dawn',
  format: 'png',
  quality: 90
}

const TITLE_MAX = 80
const SUB_MAX = 120

const clampStr = (s: unknown, max: number, fallback: string): string => {
  if (typeof s !== 'string') return fallback
  const t = s.replace(/\s+/g, ' ').trim()
  return t.slice(0, max) || fallback
}

/** Hostile-input cleaner for open / export / UI. */
export function cleanSocialTemplateEditDoc(
  raw: unknown
): { ok: true; value: SocialTemplateEditDoc } | { ok: false; reason: string } {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const fromId = cleanImageSocialTemplateId(o.templateId)
  const bundled = fromId ? imageSocialTemplateById(fromId) : null
  if (!bundled) return { ok: false, reason: 'Choose a bundled social template.' }
  const sizeId = cleanImagePlatformSizeId(o.sizeId) ?? bundled.sizeId
  if (!imagePlatformSizeById(sizeId)) return { ok: false, reason: 'Choose a platform size from the dated table.' }
  const layout = cleanImageThumbnailTemplate(o.layout) ?? bundled.layout
  const starterBg = (IMAGE_SOCIAL_STARTER_BGS as readonly unknown[]).includes(o.starterBg)
    ? (o.starterBg as ImageSocialStarterBg)
    : bundled.starterBg
  const title = clampStr(o.title, TITLE_MAX, bundled.defaultTitle)
  const subtitle =
    typeof o.subtitle === 'string' ? o.subtitle.replace(/\s+/g, ' ').trim().slice(0, SUB_MAX) : bundled.defaultSubtitle
  const font = o.font === 'Space Grotesk' || o.font === 'Inter' ? o.font : bundled.font
  const format = (IMAGE_STUDIO_EXPORT_FORMATS as readonly unknown[]).includes(o.format)
    ? (o.format as ImageExportFormat)
    : DEFAULT_SOCIAL_EDIT_DOC.format
  const q =
    typeof o.quality === 'number' && Number.isFinite(o.quality) ? Math.round(o.quality) : DEFAULT_SOCIAL_EDIT_DOC.quality
  const coverSrc = typeof o.coverSrc === 'string' && o.coverSrc.trim() ? o.coverSrc.trim() : undefined
  return {
    ok: true,
    value: {
      kind: 'social-template',
      templateId: bundled.id,
      sizeId,
      title,
      subtitle,
      font,
      layout,
      starterBg,
      coverSrc,
      format,
      quality: Math.min(100, Math.max(1, q))
    }
  }
}

/** Open a gallery pick into a non-destructive edit document (defaults from the bundled manifest). */
export function openSocialTemplateEditDoc(
  templateId: unknown,
  extras?: { title?: string; subtitle?: string; coverSrc?: string; format?: ImageExportFormat }
): { ok: true; value: SocialTemplateEditDoc } | { ok: false; reason: string } {
  const t = imageSocialTemplateById(templateId)
  if (!t) return { ok: false, reason: 'Choose a bundled social template.' }
  return cleanSocialTemplateEditDoc({
    templateId: t.id,
    sizeId: t.sizeId,
    layout: t.layout,
    starterBg: t.starterBg,
    title: extras?.title ?? t.defaultTitle,
    subtitle: extras?.subtitle ?? t.defaultSubtitle,
    font: t.font,
    coverSrc: extras?.coverSrc,
    format: extras?.format ?? 'png',
    quality: 90
  })
}

export const STARTER_BG_RGB: Record<ImageSocialStarterBg, { r: number; g: number; b: number }> = {
  slate: { r: 36, g: 42, b: 54 },
  dawn: { r: 72, g: 48, b: 64 },
  mint: { r: 28, g: 64, b: 56 },
  ink: { r: 12, g: 14, b: 20 }
}

/** SVG overlay for a social edit doc (reuses thumbnail text/band maths + optional story safe frame). */
export function socialTemplateOverlaySvg(doc: SocialTemplateEditDoc, width: number, height: number): string {
  const base = thumbnailOverlaySvg(
    {
      sizeId: doc.sizeId,
      template: doc.layout,
      textPreset: 'outline',
      variant: 'A',
      title: doc.title,
      subtitle: doc.subtitle,
      font: doc.font,
      format: doc.format,
      quality: doc.quality
    },
    width,
    height
  )
  if (doc.templateId !== 'story-safe-frame') return base
  const insetX = Math.round(width * 0.06)
  const insetY = Math.round(height * 0.1)
  const frame = `<rect x="${insetX}" y="${insetY}" width="${width - insetX * 2}" height="${height - insetY * 2}" fill="none" stroke="#f5f5f5" stroke-opacity="0.35" stroke-width="4" stroke-dasharray="12 10"/>`
  return base.replace('</svg>', `${frame}\n</svg>`)
}

export function socialTemplateDefaultFileName(doc: SocialTemplateEditDoc): string {
  const size = imagePlatformSizeById(doc.sizeId)
  const tag = size ? `${size.width}x${size.height}` : 'social'
  const ext = doc.format === 'jpeg' ? '.jpg' : `.${doc.format}`
  const safeId = doc.templateId.replace(/[^a-zA-Z0-9._-]+/g, '-')
  return `social-${safeId}-${tag}${ext}`
}

/** Layout fractions for gallery preview chrome (re-export of thumbnail maths). */
export { thumbnailLayout as socialTemplateLayout }
