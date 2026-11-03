/**
 * Wiring logic for guided creation (AI plan L5 in the UI), pure: recognising a "make a montage" request, reading the
 * length out of the person's own words, choosing the material from the Library's items (protected ones left out unless
 * allowed, missing and audio ones never), and turning that into a plan with `buildMontagePlan`. The model only supplies
 * the style JSON; the length in the person's text always wins over the model's guess.
 */

import { DEFAULT_STYLE, MAX_TARGET_SECONDS, MIN_TARGET_SECONDS, buildMontagePlan, type MontagePlan, type MontageStyle, type PlanAsset } from './montagePlan'

/** Seconds named in free text ("about 10 minutes", "1 min", "90 seconds", "an hour"), or null. */
export function parseLength(text: string): number | null {
  const t = text.toLowerCase()
  if (/\b(an|one)\s+hour\b/.test(t) && !/\d\s*(h|hr|hrs|hours?)\b/.test(t)) return 3600
  const m = /(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/.exec(t)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0) return null
  const u = m[2]
  const secs = u.startsWith('h') ? n * 3600 : u.startsWith('m') ? n * 60 : n
  return Math.round(secs)
}

const MAKE = /\b(make|create|build|generate|put together|assemble|produce)\b/
const THING = /\b(montage|video|movie|slideshow|compilation|reel|highlight reel|highlights)\b/

/** "Make a montage", "make it about 10 minutes from my beach clips". Questions about how to make one are not requests. */
export function isGuidedRequest(q: string): boolean {
  const t = q.toLowerCase().trim()
  if (/^(how|what|why|can you explain|where)\b/.test(t) || t.endsWith('?')) return false
  if (MAKE.test(t) && THING.test(t)) return true
  return /\b(make|create|build)\s+it\b/.test(t) && parseLength(t) !== null
}

/** "Is this ready to export?" and close variants. */
export function isExportCheckRequest(q: string): boolean {
  const t = q.toLowerCase()
  return /\b(ready|good|fine|okay|ok|safe)\s+(to|for)\s+(export|exporting|render)/.test(t) || /\b(check|review)\b.*\b(before|prior to)\b.*\bexport/.test(t) || /\bbefore (i |we )?(export|exporting|render)/.test(t) || /\bpre-?export\b/.test(t)
}

/** The part of an Asset the planner needs; a Library `AssetView` fits. */
export interface AssetLike {
  id: string
  kind: string
  duration?: number | null
  tags: string[]
  title?: string
  originalName: string
  terms?: string
  missing?: boolean
  moving?: unknown
  domain?: string | null
  storage: { type: string; encrypted?: boolean }
}

export interface MaterialResult {
  assets: PlanAsset[]
  /** Items left out because they are protected (and not allowed), missing, or audio. */
  skipped: number
  /** True when the word filter matched nothing and every usable item was used instead. */
  filterIgnored: boolean
}

const words = (s: string): string[] => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1)

function matches(a: AssetLike, terms: readonly string[]): boolean {
  const hay = new Set([...a.tags.flatMap(words), ...words(a.title ?? ''), ...words(a.originalName), ...words(a.terms ?? '')])
  return terms.some((t) => words(t).every((w) => hay.has(w) || [...hay].some((h) => h.startsWith(w))))
}

/** Library items as plan material. `onlyTags` keeps items that match any of the words (tags, title, file name, search words). */
export function planMaterial(items: readonly AssetLike[], opts: { allowProtected: boolean; onlyTags?: readonly string[] }): MaterialResult {
  let skipped = 0
  const usable: AssetLike[] = []
  for (const a of items) {
    if (a.kind !== 'video' && a.kind !== 'image') continue
    const isProtected = !!a.domain || (a.storage.type === 'object' && a.storage.encrypted === true)
    if (a.missing || a.moving || (isProtected && !opts.allowProtected)) {
      skipped++
      continue
    }
    usable.push(a)
  }
  const terms = (opts.onlyTags ?? []).filter(Boolean)
  let chosen = usable
  let filterIgnored = false
  if (terms.length) {
    const hit = usable.filter((a) => matches(a, terms))
    if (hit.length) chosen = hit
    else filterIgnored = true
  }
  const assets = chosen.map<PlanAsset>((a) => ({ assetId: a.id, kind: a.kind === 'image' ? 'image' : 'video', seconds: a.kind === 'image' ? null : (a.duration ?? null), tags: a.tags }))
  return { assets, skipped, filterIgnored }
}

export interface GuidedInput {
  request: string
  /** From the model's JSON, if it was asked. */
  modelSeconds?: number | null
  style?: Partial<MontageStyle>
  onlyTags?: readonly string[]
  items: readonly AssetLike[]
  allowProtected: boolean
  existing?: { cardIds: readonly string[]; duration: number }
}

export const DEFAULT_GUIDED_SECONDS = 60

export type GuidedPlan = ({ ok: true } & Extract<MontagePlan, { ok: true }> & { targetSeconds: number; material: MaterialResult }) | { ok: false; message: string }

/** Length (the person's words first, then the model's, then a minute) -> material -> `buildMontagePlan`. */
export function planGuided(g: GuidedInput): GuidedPlan {
  const asked = parseLength(g.request)
  const target = Math.min(MAX_TARGET_SECONDS, Math.max(MIN_TARGET_SECONDS, asked ?? g.modelSeconds ?? DEFAULT_GUIDED_SECONDS))
  const material = planMaterial(g.items, { allowProtected: g.allowProtected, onlyTags: g.onlyTags })
  const plan = buildMontagePlan({ targetSeconds: target, assets: material.assets, style: { ...DEFAULT_STYLE, ...g.style }, existing: g.existing })
  if (!plan.ok) return { ok: false, message: plan.message }
  const notes = [...plan.notes]
  if (g.onlyTags?.length && material.filterIgnored) notes.unshift(`Nothing in the Library matched “${g.onlyTags.join(', ')}”, so all usable items were used.`)
  if (material.skipped) notes.push(`${material.skipped} item${material.skipped === 1 ? ' was' : 's were'} left out (protected, missing or not video/picture).`)
  return { ...plan, notes, targetSeconds: target, material }
}

/** The plain-language summary shown above the change card. */
export function describeGuided(p: Extract<GuidedPlan, { ok: true }>): string {
  const s = p.stats
  const len = s.seconds >= 90 ? `${(s.seconds / 60).toFixed(1)} minutes` : `${Math.round(s.seconds)} seconds`
  const head = `Here is a ${len} montage: ${s.bodyScenes} scene${s.bodyScenes === 1 ? '' : 's'}${s.panels > 1 ? ` of ${s.panels} panels` : ''}, ${s.clips} clips from ${s.assetsUsed} of ${s.assetsAvailable} items.`
  return [head, ...p.notes, 'Review it below. Apply adds it to the end of the project as one undo step.'].join(' ')
}
