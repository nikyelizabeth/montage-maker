/**
 * Dated platform still / thumbnail sizes (IMG-thumbnail / IM-1). Pure: no I/O, no Electron.
 * Dimensions only — no trademarked logos or platform artwork. Names describe common use; not an endorsement.
 * Table date: 2026-11-22 (public creator-help size guidance as of that day; re-check when platforms change).
 */

export const IMAGE_PLATFORM_SIZES_AS_OF = '2026-11-22' as const

export interface ImagePlatformSize {
  /** Stable id for templates / export. */
  id: string
  /** Neutral label shown in UI (no logos). */
  label: string
  width: number
  height: number
  /** Short note of where this size is commonly used (factual; no brand marks). */
  commonUses: string
  /** Suggested preview chrome: watch page vs mobile feed vs generic. */
  preview: 'watch' | 'mobile' | 'square' | 'landscape'
}

/**
 * In-repo size table for thumbnail / social still export.
 * Sources consulted 2026-11-22: public creator help pages for landscape video thumbs (1280×720),
 * vertical short covers (1080×1920), square and portrait feed posts, and landscape link-share cards.
 */
export const IMAGE_PLATFORM_SIZES: readonly ImagePlatformSize[] = [
  {
    id: 'video-thumb-1280x720',
    label: 'Landscape video thumbnail',
    width: 1280,
    height: 720,
    commonUses: 'Common landscape video watch-page thumbnail (often 1280×720).',
    preview: 'watch'
  },
  {
    id: 'short-cover-1080x1920',
    label: 'Vertical short cover',
    width: 1080,
    height: 1920,
    commonUses: 'Full-bleed vertical short / story cover (1080×1920).',
    preview: 'mobile'
  },
  {
    id: 'square-post-1080x1080',
    label: 'Square post',
    width: 1080,
    height: 1080,
    commonUses: 'Square feed still (1080×1080).',
    preview: 'square'
  },
  {
    id: 'portrait-post-1080x1350',
    label: 'Portrait post',
    width: 1080,
    height: 1350,
    commonUses: 'Tall feed still (often ~4:5 at 1080×1350).',
    preview: 'mobile'
  },
  {
    id: 'link-card-1200x630',
    label: 'Link share card',
    width: 1200,
    height: 630,
    commonUses: 'Landscape link-preview / Open Graph style card (1200×630).',
    preview: 'landscape'
  },
  {
    id: 'wide-post-1600x900',
    label: 'Wide landscape post',
    width: 1600,
    height: 900,
    commonUses: 'Wide 16:9 still for timeline / header-style posts (1600×900).',
    preview: 'landscape'
  }
]

export function imagePlatformSizeById(id: unknown): ImagePlatformSize | null {
  return IMAGE_PLATFORM_SIZES.find((s) => s.id === id) ?? null
}

export function cleanImagePlatformSizeId(raw: unknown): string | null {
  return typeof raw === 'string' && imagePlatformSizeById(raw) ? raw : null
}
