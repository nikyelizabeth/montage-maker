/**
 * Live captions model (LP-captions, LV-3). Pure: no I/O, no Electron, no network. Dark behind `liveStudio`.
 *
 * Design: docs/spec/live-captions.md. A session is opt-in (no model download / network before `optIn`), manual
 * mute/hide always wins, protected sources refuse, and Stop clears every cue. Cue text is never a project field;
 * only the style and the session preferences are (additive). Cue text goes through the shared plain-text sanitizer,
 * and anything that looks like a stream key / ingest URL is dropped before it can reach an overlay or a log.
 */
import { sanitizeChatText } from './chatEvents'
import type { TextStyle } from '../montage/model'

export const CAPTION_LIVE_MAX_CUES = 3
export const CAPTION_LIVE_MAX_TEXT = 120
/** A cue stays up at least this long, and at most this long after its end (ms). */
export const CAPTION_LIVE_HOLD_MS = 4000

export interface CaptionLivePrefs {
  /** The person agreed to local speech-to-text (and, separately, to any model download). */
  optedIn: boolean
  /** Hash-pinned model id from models.ts; unset until installed. */
  modelId?: string
  /** BCP-47-ish code, or 'auto'. */
  language: string
  /** Manual mute: no new cues are produced; always wins. */
  muted: boolean
  /** Manual hide: cues keep being produced but nothing is shown; always wins. */
  hidden: boolean
}

export interface CaptionLiveCue {
  tStartMs: number
  tEndMs: number
  text: string
}

export type CaptionLiveStyle = Pick<
  TextStyle,
  'font' | 'weight' | 'size' | 'color' | 'align' | 'valign' | 'lineHeight' | 'uppercase' | 'outline' | 'shadow' | 'box'
>

export const DEFAULT_CAPTION_PREFS: CaptionLivePrefs = { optedIn: false, language: 'auto', muted: false, hidden: false }

export const DEFAULT_CAPTION_STYLE: CaptionLiveStyle = {
  font: 'sans-serif',
  weight: 700,
  size: 48,
  color: '#ffffff',
  align: 'center',
  valign: 'bottom',
  lineHeight: 1.2,
  outline: { color: '#000000', width: 3 },
  shadow: null,
  box: { color: '#000000', opacity: 0.55, padding: 12, radius: 8 }
}

const HEX = /^#[0-9a-fA-F]{6}$/
const LANG = /^(auto|[a-z]{2,3}(-[A-Za-z0-9]{2,8})?)$/
const MODEL_ID = /^[A-Za-z0-9_.-]{1,64}$/
const clamp = (n: unknown, lo: number, hi: number, d: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d

/** Defensive prefs reader (project/settings load): anything odd falls back; opt-in is never inferred. */
export function normalizeCaptionPrefs(raw: unknown): CaptionLivePrefs {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const out: CaptionLivePrefs = {
    optedIn: r['optedIn'] === true,
    language: typeof r['language'] === 'string' && LANG.test(r['language']) ? r['language'] : 'auto',
    muted: r['muted'] === true,
    hidden: r['hidden'] === true
  }
  if (typeof r['modelId'] === 'string' && MODEL_ID.test(r['modelId'])) out.modelId = r['modelId']
  return out
}

/** Style round-trip: normalize(JSON.parse(JSON.stringify(s))) deep-equals s for every valid style. */
export function normalizeCaptionStyle(raw: unknown): CaptionLiveStyle {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const d = DEFAULT_CAPTION_STYLE
  const col = (v: unknown, f: string): string => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : f)
  const align = r['align'] === 'left' || r['align'] === 'right' || r['align'] === 'center' ? r['align'] : d.align
  const valign = r['valign'] === 'top' || r['valign'] === 'middle' || r['valign'] === 'bottom' ? r['valign'] : d.valign
  const o = r['outline'] && typeof r['outline'] === 'object' ? (r['outline'] as Record<string, unknown>) : null
  const sh = r['shadow'] && typeof r['shadow'] === 'object' ? (r['shadow'] as Record<string, unknown>) : null
  const bx = r['box'] && typeof r['box'] === 'object' ? (r['box'] as Record<string, unknown>) : null
  const out: CaptionLiveStyle = {
    font: typeof r['font'] === 'string' && r['font'].trim() ? r['font'].slice(0, 80) : d.font,
    weight: clamp(r['weight'], 100, 900, d.weight),
    size: clamp(r['size'], 12, 200, d.size),
    color: col(r['color'], d.color),
    align,
    valign,
    lineHeight: clamp(r['lineHeight'], 0.8, 3, d.lineHeight),
    outline: 'outline' in r ? (o ? { color: col(o['color'], '#000000'), width: clamp(o['width'], 0, 20, 3) } : null) : d.outline ?? null,
    shadow:
      'shadow' in r
        ? sh
          ? { color: col(sh['color'], '#000000'), blur: clamp(sh['blur'], 0, 40, 4), x: clamp(sh['x'], -40, 40, 0), y: clamp(sh['y'], -40, 40, 2) }
          : null
        : d.shadow ?? null,
    box:
      'box' in r
        ? bx
          ? {
              color: col(bx['color'], '#000000'),
              opacity: clamp(bx['opacity'], 0, 1, 0.55),
              padding: clamp(bx['padding'], 0, 80, 12),
              radius: clamp(bx['radius'], 0, 80, 8)
            }
          : null
        : d.box ?? null
  }
  if (r['uppercase'] === true) out.uppercase = true
  return out
}

// Stream keys / ingest URLs must never reach a cue. Spoken text rarely has them, but a model can hallucinate or
// the person can read one aloud; drop the whole cue rather than try to mask part of it.
const KEY_LIKE = /\b(?:rtmps?|srt|rist):\/\/|\blive_\d{5,}_[A-Za-z0-9]{8,}|\b(?:[A-Za-z0-9]{4,}-){3,}[A-Za-z0-9]{4,}\b|\bstream[\s_-]?key\b/i

export function sanitizeCaptionText(raw: unknown): string {
  const t = sanitizeChatText(raw, CAPTION_LIVE_MAX_TEXT)
  return KEY_LIKE.test(t) ? '' : t
}

export type CaptionRefusal = 'not-opted-in' | 'model-missing' | 'protected' | 'locked' | 'muted'

export interface CaptionGateInput {
  prefs: CaptionLivePrefs
  /** Verified, installed model + runtime present. */
  modelInstalled: boolean
  /** The source feeding the transcriber is protected / decoy-isolated. */
  sourceProtected: boolean
  /** Profile locked or in decoy. */
  locked: boolean
}

/** Why captions may not start, or null. Order: security refusals first, then opt-in, then model, then manual mute. */
export function captionStartRefusal(g: CaptionGateInput): CaptionRefusal | null {
  if (g.locked) return 'locked'
  if (g.sourceProtected) return 'protected'
  if (!g.prefs.optedIn) return 'not-opted-in'
  if (!g.modelInstalled) return 'model-missing'
  if (g.prefs.muted) return 'muted'
  return null
}

/** Honest, user-facing text for a refusal. */
export function captionRefusalMessage(r: CaptionRefusal): string {
  switch (r) {
    case 'locked': return 'Captions are off while the profile is locked.'
    case 'protected': return 'Protected sources are never captioned.'
    case 'not-opted-in': return 'Captions are off until you turn them on.'
    case 'model-missing': return 'The captions model is not installed. Install it from Models to use captions.'
    case 'muted': return 'Captions are muted.'
  }
}

export interface CaptionLiveState {
  active: boolean
  cues: readonly CaptionLiveCue[]
}

export const idleCaptions = (): CaptionLiveState => ({ active: false, cues: [] })

/** Add a cue. Inactive, muted or empty-after-sanitizing text changes nothing. Newest last, bounded. */
export function pushCaptionCue(s: CaptionLiveState, prefs: CaptionLivePrefs, cue: CaptionLiveCue): CaptionLiveState {
  if (!s.active || prefs.muted || !prefs.optedIn) return s
  const text = sanitizeCaptionText(cue.text)
  if (!text) return s
  const start = Number.isFinite(cue.tStartMs) ? Math.max(0, cue.tStartMs) : 0
  const end = Number.isFinite(cue.tEndMs) ? Math.max(start, cue.tEndMs) : start
  const cues = [...s.cues, { tStartMs: start, tEndMs: end, text }].slice(-CAPTION_LIVE_MAX_CUES)
  return { active: true, cues }
}

/** Cues to draw at `nowMs` (program time). Hidden wins over everything. */
export function visibleCaptionCues(s: CaptionLiveState, prefs: CaptionLivePrefs, nowMs: number): CaptionLiveCue[] {
  if (!s.active || prefs.hidden) return []
  return s.cues.filter((c) => nowMs >= c.tStartMs && nowMs <= Math.max(c.tEndMs, c.tStartMs) + CAPTION_LIVE_HOLD_MS)
}

/** Live Stop / program stop / Go Live stop / lock: clears every cue. */
export const stopCaptions = (): CaptionLiveState => idleCaptions()
