/**
 * Live graphics (LP-graphics, LV-9). Pure: no I/O, no Electron. Dark behind `liveStudio`.
 *
 * Lower thirds, names, scoreboards, timers, tickers and an optional "now playing" card, built from the
 * existing Live text sources (`LiveSource` kind 'text', styled like the LV-6 templates) so there is no second
 * text engine. Apply ADDS one new scene + new sources and never edits existing ones, so one undo snapshot of
 * the before-set reverses it. Rules: locked => refuse; a protected brand logo is never embedded (its path never
 * enters the scene set); "now playing" needs Music Studio on; all text goes through the shared plain-text
 * sanitizer (no URLs/markup/hidden characters).
 */
import { sanitizeChatText } from './chatEvents'
import { validateLiveSceneSet, type LiveScene, type LiveSceneSet, type LiveSource } from './scene'
import {
  LIVE_TEMPLATE_FONTS,
  defaultLiveBrandStyle,
  formatCountdown,
  resolveLiveBrandStyle,
  type LiveBrandStyle
} from './templates'

export const LIVE_GRAPHIC_KINDS = ['lower-third', 'name', 'scoreboard', 'timer', 'ticker', 'now-playing'] as const
export type LiveGraphicKind = (typeof LIVE_GRAPHIC_KINDS)[number]

export const LIVE_GRAPHIC_LABELS: Record<LiveGraphicKind, string> = {
  'lower-third': 'Lower third',
  name: 'Name tag',
  scoreboard: 'Scoreboard',
  timer: 'Timer',
  ticker: 'Ticker',
  'now-playing': 'Now playing'
}

export const LIVE_GRAPHIC_MAX_TEXT = 60
export const LIVE_TICKER_MAX_ITEMS = 12
export const LIVE_TICKER_WINDOW = 48

export interface LiveGraphicFields {
  /** lower-third / name / now-playing title / scoreboard home name. */
  primary?: string
  /** lower-third subtitle / now-playing artist / scoreboard away name. */
  secondary?: string
  /** scoreboard scores. */
  homeScore?: number
  awayScore?: number
  /** timer seconds (counts down). */
  seconds?: number
  /** ticker items. */
  items?: string[]
}

export interface LiveGraphicOpts {
  /** Brand style (SF-8 later); the built-in Live style by default. */
  brand?: LiveBrandStyle
  /** The brand logo lives in protected media: it is never embedded in a scene. */
  logoProtected?: boolean
  /** Project/profile is locked: refuse. */
  locked?: boolean
  /** Music Studio is on (needed for "now playing"). */
  musicStudio?: boolean
}

export interface LiveGraphicResult {
  set: LiveSceneSet
  error: string | null
  warnings: string[]
  sceneId: string | null
  addedSourceIds: string[]
}

const clean = (v: unknown): string => sanitizeChatText(v, LIVE_GRAPHIC_MAX_TEXT)
const score = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(999, Math.round(n))) : 0)
const nextId = (prefix: string, taken: string[]): string => {
  let n = taken.length + 1
  while (taken.includes(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

export function scoreboardText(home: string, a: number, b: number, away: string): string {
  return `${home || 'Home'} ${score(a)} – ${score(b)} ${away || 'Away'}`
}

/** The visible ticker text: items joined, rotated by `offset` characters, windowed. */
export function tickerWindow(items: string[], offset = 0, width = LIVE_TICKER_WINDOW): string {
  const line = items.filter(Boolean).join('   •   ')
  if (!line) return ''
  if (line.length <= width) return line
  const loop = `${line}   •   `
  const o = ((Math.floor(offset) % loop.length) + loop.length) % loop.length
  return (loop + loop).slice(o, o + width)
}

function fail(set: LiveSceneSet, error: string, warnings: string[] = []): LiveGraphicResult {
  return { set, error, warnings, sceneId: null, addedSourceIds: [] }
}

/** Add one graphic as a new scene. Never mutates `set`. Caller pushes the before-set for undo. */
export function applyLiveGraphic(set: LiveSceneSet, kind: LiveGraphicKind, fields: LiveGraphicFields = {}, opts: LiveGraphicOpts = {}): LiveGraphicResult {
  if (opts.locked) return fail(set, 'Locked: unlock to add graphics.')
  if (!LIVE_GRAPHIC_KINDS.includes(kind)) return fail(set, 'Unknown graphic.')
  if (kind === 'now-playing' && !opts.musicStudio) return fail(set, 'Now playing needs Music Studio to be on.')

  const resolved = resolveLiveBrandStyle(opts.brand ?? defaultLiveBrandStyle())
  const style = resolved.style
  const warnings = [...resolved.warnings]
  if (opts.logoProtected && style.logoPath) warnings.push('The brand logo is protected and was left out.')

  const label = LIVE_GRAPHIC_LABELS[kind]
  const base = (role: string) => ({
    fill: style.accent,
    fontFamily: LIVE_TEMPLATE_FONTS[style.titleFont].css,
    role,
    graphicKind: kind
  })
  const taken = set.sources.map((s) => s.id)
  const added: LiveSource[] = []
  const add = (src: Omit<LiveSource, 'id' | 'kind'>): void => {
    added.push({ id: nextId('gfx', [...taken, ...added.map((s) => s.id)]), kind: 'text', ...src })
  }

  const primary = clean(fields.primary)
  const secondary = clean(fields.secondary)

  switch (kind) {
    case 'lower-third':
      if (!primary) return fail(set, 'Enter a name or headline.')
      add({ label, text: primary, style: base('headline') })
      if (secondary) add({ label: `${label} subtitle`, text: secondary, style: { ...base('subline'), fill: style.primary, fontFamily: LIVE_TEMPLATE_FONTS[style.bodyFont].css } })
      break
    case 'name':
      if (!primary) return fail(set, 'Enter a name.')
      add({ label, text: primary, style: base('headline') })
      break
    case 'scoreboard':
      add({ label, text: scoreboardText(primary, fields.homeScore ?? 0, fields.awayScore ?? 0, secondary), style: { ...base('scoreboard'), home: primary, away: secondary, homeScore: score(fields.homeScore), awayScore: score(fields.awayScore) } })
      break
    case 'timer': {
      const sec = Math.max(1, Math.min(24 * 3600, Math.round(typeof fields.seconds === 'number' && Number.isFinite(fields.seconds) ? fields.seconds : 60)))
      add({ label, text: formatCountdown(sec), countdownSec: sec, style: { ...base('countdown'), fontFamily: LIVE_TEMPLATE_FONTS[style.bodyFont].css } })
      break
    }
    case 'ticker': {
      const items = (fields.items ?? []).map(clean).filter(Boolean).slice(0, LIVE_TICKER_MAX_ITEMS)
      if (!items.length) return fail(set, 'Add at least one ticker item.')
      add({ label, text: tickerWindow(items, 0), style: { ...base('ticker'), items, offset: 0 } })
      break
    }
    case 'now-playing':
      if (!primary) return fail(set, 'Nothing is playing.')
      add({ label, text: secondary ? `♪ ${primary} — ${secondary}` : `♪ ${primary}`, style: base('now-playing') })
      break
  }

  const scene: LiveScene = {
    id: nextId('scene', set.scenes.map((s) => s.id)),
    name: label,
    layout: { id: added.length > 1 ? 'grid' : 'single' },
    sources: added.map((s) => s.id)
  }
  const next: LiveSceneSet = { sources: [...set.sources, ...added], scenes: [...set.scenes, scene] }
  const bad = validateLiveSceneSet(next)
  if (bad) return fail(set, bad, warnings)
  return { set: next, error: null, warnings, sceneId: scene.id, addedSourceIds: added.map((s) => s.id) }
}

const mapSource = (set: LiveSceneSet, id: string, fn: (s: LiveSource) => LiveSource): LiveSceneSet => ({
  ...set,
  sources: set.sources.map((s) => (s.id === id ? fn(s) : s))
})

/** Operator: set scoreboard scores (clamped, never negative). */
export function setScore(set: LiveSceneSet, id: string, home: number, away: number): LiveSceneSet {
  return mapSource(set, id, (s) => {
    if (s.style?.['graphicKind'] !== 'scoreboard') return s
    const h = String(s.style['home'] ?? '')
    const a = String(s.style['away'] ?? '')
    return { ...s, text: scoreboardText(h, home, away, a), style: { ...s.style, homeScore: score(home), awayScore: score(away) } }
  })
}

/** Operator: advance a ticker by `step` characters. */
export function scrollTicker(set: LiveSceneSet, id: string, step = 1): LiveSceneSet {
  return mapSource(set, id, (s) => {
    const items = s.style?.['items']
    if (s.style?.['graphicKind'] !== 'ticker' || !Array.isArray(items)) return s
    const offset = (typeof s.style['offset'] === 'number' ? s.style['offset'] : 0) + step
    return { ...s, text: tickerWindow(items as string[], offset), style: { ...s.style, offset } }
  })
}

/** Update the now-playing card from Music Studio; refuses when Music Studio is off or locked. */
export function setNowPlaying(set: LiveSceneSet, id: string, title: string, artist: string, opts: LiveGraphicOpts = {}): LiveSceneSet {
  if (opts.locked || !opts.musicStudio) return set
  const t = clean(title)
  const a = clean(artist)
  if (!t) return set
  return mapSource(set, id, (s) => (s.style?.['graphicKind'] === 'now-playing' ? { ...s, text: a ? `♪ ${t} — ${a}` : `♪ ${t}` } : s))
}
