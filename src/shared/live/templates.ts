/**
 * Live scene templates (LV-6 / LIVE-templates). Built-in catalogue — not video `SCENE_TEMPLATES`
 * and not FX-W1 presets. Brand kit SF-8 is still deferred: templates take a thin `LiveBrandStyle`
 * that SF-8 can feed later. Apply always ADDS a new scene + new text sources; it never deletes or
 * replaces existing sources (overwrite would need an explicit future confirm path). Pure data only.
 */
import { validateLiveSceneSet, type LiveScene, type LiveSceneSet, type LiveSource } from './scene'
import { cloneSceneSet } from './filters'

/** The five LV-6 template ids. */
export const LIVE_TEMPLATE_IDS = [
  'starting-soon',
  'be-right-back',
  'ending',
  'intermission',
  'countdown'
] as const

export type LiveTemplateId = (typeof LIVE_TEMPLATE_IDS)[number]

/**
 * Licence-clean fonts already bundled for the app (SIL OFL 1.1 via `@fontsource/*`).
 * Template apply refuses unknown families and reports them honestly.
 */
export const LIVE_TEMPLATE_FONTS = {
  'Space Grotesk': { css: '"Space Grotesk", system-ui, sans-serif', licence: 'SIL OFL 1.1', package: '@fontsource/space-grotesk' },
  Inter: { css: 'Inter, system-ui, sans-serif', licence: 'SIL OFL 1.1', package: '@fontsource/inter' },
  'Share Tech Mono': { css: '"Share Tech Mono", ui-monospace, monospace', licence: 'SIL OFL 1.1', package: '@fontsource/share-tech-mono' },
  'Courier Prime': { css: '"Courier Prime", ui-monospace, monospace', licence: 'SIL OFL 1.1', package: '@fontsource/courier-prime' }
} as const

export type LiveTemplateFontId = keyof typeof LIVE_TEMPLATE_FONTS

/** Thin brand style for Live templates until SF-8 brand kit lands. */
export interface LiveBrandStyle {
  /** Shown as the creator / show name on cards. */
  title: string
  /** Primary fill (hex). */
  primary: string
  /** Accent fill (hex). */
  accent: string
  /** Title font id from `LIVE_TEMPLATE_FONTS`. */
  titleFont: LiveTemplateFontId
  /** Body / countdown font id from `LIVE_TEMPLATE_FONTS`. */
  bodyFont: LiveTemplateFontId
  /**
   * Optional logo image path. Missing or empty → apply skips the logo source and reports
   * `missingAssets`. Never invents a remote URL.
   */
  logoPath?: string
}

export interface LiveTemplateDef {
  id: LiveTemplateId
  label: string
  hint: string
  /** Default headline before brand title substitution. */
  headline: string
  /** Default subline (may be empty). */
  subline: string
  /** Countdown templates start at this many seconds when opts omit countdownSec. */
  defaultCountdownSec?: number
}

export const LIVE_TEMPLATES: Record<LiveTemplateId, LiveTemplateDef> = {
  'starting-soon': {
    id: 'starting-soon',
    label: 'Starting Soon',
    hint: 'Waiting card before the show starts.',
    headline: 'Starting Soon',
    subline: 'Hang tight — we will be right with you.'
  },
  'be-right-back': {
    id: 'be-right-back',
    label: 'Be Right Back',
    hint: 'Short break card.',
    headline: 'Be Right Back',
    subline: 'A short break. Stay tuned.'
  },
  ending: {
    id: 'ending',
    label: 'Ending',
    hint: 'Closing card after the show.',
    headline: 'Thanks for watching',
    subline: 'See you next time.'
  },
  intermission: {
    id: 'intermission',
    label: 'Intermission',
    hint: 'Longer break between segments.',
    headline: 'Intermission',
    subline: 'We will resume shortly.'
  },
  countdown: {
    id: 'countdown',
    label: 'Countdown',
    hint: 'Timed countdown to the next segment.',
    headline: 'Starting in',
    subline: '',
    defaultCountdownSec: 300
  }
}

export const LIVE_TEMPLATE_LIST: LiveTemplateDef[] = LIVE_TEMPLATE_IDS.map((id) => LIVE_TEMPLATES[id])

/** Default Mirage-leaning style (no third-party product names). */
export function defaultLiveBrandStyle(): LiveBrandStyle {
  return {
    title: 'Live',
    primary: '#1a1a24',
    accent: '#7c6af2',
    titleFont: 'Space Grotesk',
    bodyFont: 'Inter'
  }
}

export interface LiveTemplateApplyOpts {
  /** Override countdown start (seconds). Clamped to [1, 24*3600]. */
  countdownSec?: number
  /**
   * When true, a missing logoPath is treated as an error and nothing is applied.
   * Default false: apply text-only and report the missing asset.
   */
  requireLogo?: boolean
}

export interface LiveTemplateApplyResult {
  set: LiveSceneSet
  error: string | null
  /** Non-fatal issues (missing font/logo) — UI must show these. */
  warnings: string[]
  missingAssets: string[]
  /** New scene id when applied. */
  sceneId: string | null
  /** Source ids added by this apply (never existing ids). */
  addedSourceIds: string[]
}

const HEX = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/

export function isLiveTemplateFont(id: string): id is LiveTemplateFontId {
  return Object.prototype.hasOwnProperty.call(LIVE_TEMPLATE_FONTS, id)
}

export function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

const nextId = (prefix: string, taken: string[]): string => {
  let n = taken.length + 1
  while (taken.includes(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

const clampCountdown = (n: number | undefined, fallback: number): number => {
  const v = n === undefined ? fallback : n
  if (!Number.isFinite(v)) return fallback
  return Math.max(1, Math.min(24 * 3600, Math.round(v)))
}

/** Resolve fonts/colours; collect honest missing-asset / unknown-font warnings. */
export function resolveLiveBrandStyle(brand: LiveBrandStyle): {
  style: LiveBrandStyle
  warnings: string[]
  missingAssets: string[]
} {
  const warnings: string[] = []
  const missingAssets: string[] = []
  const style: LiveBrandStyle = {
    title: (brand.title || 'Live').trim() || 'Live',
    primary: HEX.test(brand.primary) ? brand.primary : defaultLiveBrandStyle().primary,
    accent: HEX.test(brand.accent) ? brand.accent : defaultLiveBrandStyle().accent,
    titleFont: isLiveTemplateFont(brand.titleFont) ? brand.titleFont : 'Space Grotesk',
    bodyFont: isLiveTemplateFont(brand.bodyFont) ? brand.bodyFont : 'Inter',
    logoPath: brand.logoPath?.trim() || undefined
  }
  if (!HEX.test(brand.primary)) warnings.push('Primary colour was not a hex value; used the default.')
  if (!HEX.test(brand.accent)) warnings.push('Accent colour was not a hex value; used the default.')
  if (!isLiveTemplateFont(brand.titleFont)) {
    warnings.push(`Title font "${brand.titleFont}" is not a licence-clean bundled font; used Space Grotesk.`)
    missingAssets.push(`font:${brand.titleFont}`)
  }
  if (!isLiveTemplateFont(brand.bodyFont)) {
    warnings.push(`Body font "${brand.bodyFont}" is not a licence-clean bundled font; used Inter.`)
    missingAssets.push(`font:${brand.bodyFont}`)
  }
  if (brand.logoPath !== undefined && brand.logoPath.trim() === '') {
    warnings.push('Logo path was empty; the template was applied without a logo.')
    missingAssets.push('logo')
  } else if (brand.logoPath === undefined) {
    // No logo requested — fine.
  } else {
    // Pure module cannot stat the disk; callers that know the file is missing should pass
    // logoPath and also push into missingAssets via `noteMissingLogo`, or clear logoPath.
  }
  return { style, warnings, missingAssets }
}

/**
 * Apply a Live template: adds one scene and new text sources styled from the brand.
 * Never mutates or removes existing sources. Caller wraps with undo (pushLiveUndo of the before set).
 */
export function applyLiveTemplate(
  set: LiveSceneSet,
  templateId: LiveTemplateId,
  brand: LiveBrandStyle = defaultLiveBrandStyle(),
  opts: LiveTemplateApplyOpts = {}
): LiveTemplateApplyResult {
  const def = LIVE_TEMPLATES[templateId]
  if (!def) {
    return {
      set,
      error: 'Unknown Live template.',
      warnings: [],
      missingAssets: [],
      sceneId: null,
      addedSourceIds: []
    }
  }

  const resolved = resolveLiveBrandStyle(brand)
  const warnings = [...resolved.warnings]
  const missingAssets = [...resolved.missingAssets]
  const style = resolved.style

  if (opts.requireLogo && (!style.logoPath || missingAssets.includes('logo'))) {
    return {
      set,
      error: 'This template needs a logo, and none was available.',
      warnings,
      missingAssets: missingAssets.includes('logo') ? missingAssets : [...missingAssets, 'logo'],
      sceneId: null,
      addedSourceIds: []
    }
  }

  const takenSrc = set.sources.map((s) => s.id)
  const takenScene = set.scenes.map((s) => s.id)
  const added: LiveSource[] = []
  const sceneSources: string[] = []

  const headlineId = nextId('tpl', [...takenSrc, ...added.map((s) => s.id)])
  const headlineText =
    templateId === 'ending'
      ? `${def.headline} — ${style.title}`
      : templateId === 'countdown'
        ? def.headline
        : `${def.headline}${style.title && style.title !== 'Live' ? ` · ${style.title}` : ''}`

  added.push({
    id: headlineId,
    kind: 'text',
    label: def.label,
    text: headlineText,
    style: {
      fill: style.accent,
      fontFamily: LIVE_TEMPLATE_FONTS[style.titleFont].css,
      role: 'headline',
      templateId
    }
  })
  sceneSources.push(headlineId)

  if (templateId === 'countdown') {
    const sec = clampCountdown(opts.countdownSec, def.defaultCountdownSec ?? 300)
    const countId = nextId('tpl', [...takenSrc, ...added.map((s) => s.id)])
    added.push({
      id: countId,
      kind: 'text',
      label: 'Countdown',
      text: formatCountdown(sec),
      countdownSec: sec,
      style: {
        fill: style.primary,
        fontFamily: LIVE_TEMPLATE_FONTS[style.bodyFont].css,
        role: 'countdown',
        templateId
      }
    })
    sceneSources.push(countId)
  } else if (def.subline) {
    const subId = nextId('tpl', [...takenSrc, ...added.map((s) => s.id)])
    added.push({
      id: subId,
      kind: 'text',
      label: `${def.label} note`,
      text: def.subline,
      style: {
        fill: style.primary,
        fontFamily: LIVE_TEMPLATE_FONTS[style.bodyFont].css,
        role: 'subline',
        templateId
      }
    })
    sceneSources.push(subId)
  }

  // Logo: only when a non-empty path is provided. Disk existence is the caller's job; if they
  // already know it is missing they should omit logoPath (and we already warn on empty).
  if (style.logoPath) {
    const logoId = nextId('tpl', [...takenSrc, ...added.map((s) => s.id)])
    added.push({
      id: logoId,
      kind: 'image',
      label: 'Logo',
      ref: style.logoPath,
      style: { role: 'logo', templateId }
    })
    sceneSources.push(logoId)
  } else if (brand.logoPath !== undefined) {
    missingAssets.push('logo')
    warnings.push('Logo was not available; the template was applied without a logo.')
  }

  const scene: LiveScene = {
    id: nextId('scene', takenScene),
    name: def.label,
    layout: { id: sceneSources.length > 1 ? 'grid' : 'single' },
    sources: sceneSources,
    templateId
  }

  const next: LiveSceneSet = {
    sources: [...set.sources, ...added],
    scenes: [...set.scenes, scene]
  }
  const bad = validateLiveSceneSet(next)
  if (bad) {
    return { set, error: bad, warnings, missingAssets, sceneId: null, addedSourceIds: [] }
  }

  return {
    set: next,
    error: null,
    warnings,
    missingAssets,
    sceneId: scene.id,
    addedSourceIds: added.map((s) => s.id)
  }
}

/**
 * Mark a logo path as missing before apply (pure modules cannot stat). Clears logoPath and
 * records the asset so UI can show an honest message.
 */
export function brandWithoutMissingLogo(brand: LiveBrandStyle): LiveBrandStyle {
  if (!brand.logoPath) return brand
  const { logoPath: _drop, ...rest } = brand
  return { ...rest, logoPath: '' }
}

/** Decrement a countdown text source by `by` seconds (default 1). Pure; UI/timer drives ticks. */
export function tickCountdown(set: LiveSceneSet, sourceId: string, by = 1): LiveSceneSet {
  return {
    ...set,
    sources: set.sources.map((s) => {
      if (s.id !== sourceId || s.countdownSec === undefined) return s
      const next = Math.max(0, s.countdownSec - by)
      return { ...s, countdownSec: next, text: formatCountdown(next) }
    })
  }
}

/** Deep-clone helper re-exported for undo tests (same as filter undo). */
export { cloneSceneSet }
