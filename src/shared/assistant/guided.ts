/**
 * Wiring logic for guided creation (AI plan L5 in the UI), pure: recognising a "make a montage" request, reading the
 * length out of the person's own words, choosing the material from the Library's items (protected ones left out unless
 * allowed, missing and audio ones never), and turning that into a plan with `buildMontagePlan`. The model only supplies
 * the style JSON; the length in the person's text always wins over the model's guess.
 */

import type { Batch } from '../oplayer/types'
import { DEFAULT_STYLE, MAX_TARGET_SECONDS, MIN_TARGET_SECONDS, buildMontagePlan, chunk, type MontagePlan, type PlanInput, type MontageStyle, type PlanAsset } from './montagePlan'

/** Seconds named in free text ("about 10 minutes", "1 min", "90 seconds", "an hour"), or null. */
export function parseLength(text: string): number | null {
  const t = text.toLowerCase()
  if (/\b(an|one)\s+hour\b/.test(t) && !/\d\s*(h|hr|hrs|hours?)\b/.test(t)) return 3600
  const m = /(\d+(?:[.,]\d+)?)[\s-]*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/.exec(t)
  if (!m) return /\b(a|one)[\s-]+(minute|min)\b/.test(t) ? 60 : null
  const n = Number(m[1].replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0) return null
  const u = m[2]
  const secs = u.startsWith('h') ? n * 3600 : u.startsWith('m') ? n * 60 : n
  return Math.round(secs)
}

const MAKE = /\b(make|create|build|generate|put together|assemble|produce)\b/
const THING = /\b(montage|video|movie|slideshow|compilation|reel|highlight reel|highlights)\b/

/** What a length in a request means: the whole montage (`total`), more at the end (`append`), or a change of the current length. */
export type LengthIntent = 'total' | 'append' | 'shorter' | 'longer'

const PART = /\b(scenes?|clips?|intro|outro|titles?|cards?|panels?|photos?|pictures?|images?|music|song|sound)\b/
const ADD = /\b(add|append|another|extra|tack on)\b|\b\d+(?:[.,]\d+)?[\s-]*(?:hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\s+(?:more|extra)\b|\bmore\s+(?:video|footage)\b/

/** "Make it 30 seconds shorter" / "add a 1-minute montage" / "make it about 1 minute". Requests about one scene or clip are not about the whole length. */
export function lengthIntent(q: string): LengthIntent {
  const t = q.toLowerCase()
  if (parseLength(t) !== null && !PART.test(t)) {
    if (/\b(shorter|shorten|trim|cut|reduce)\b/.test(t)) return 'shorter'
    if (/\b(longer|lengthen|extend)\b/.test(t)) return 'longer'
  }
  return ADD.test(t) ? 'append' : 'total'
}

/** "Make a montage", "make it about 10 minutes from my beach clips". Questions about how to make one are not requests. */
export function isGuidedRequest(q: string): boolean {
  const t = q.toLowerCase().trim()
  if (/^(how|what|why|can you explain|where)\b/.test(t) || t.endsWith('?')) return false
  const len = parseLength(t) !== null
  const intent = lengthIntent(t)
  if (intent === 'shorter' || intent === 'longer') return /\b(make|let|get)\b.*\bit\b|\b(shorten|lengthen|trim|cut|reduce|extend)\b|\b(montage|video)\b/.test(t)
  if (MAKE.test(t) && THING.test(t)) return true
  if (len && THING.test(t) && /\b(add|append|another)\b/.test(t)) return true
  return /\b(make|create|build)\s+it\b/.test(t) && len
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
  existing?: { cardIds: readonly string[]; duration: number; scenes?: readonly SceneBrief[] }
}

/** What the planner needs to know about a scene already in the project. */
export interface SceneBrief {
  id: string
  start: number
  duration: number
  /** An inserted scene (title card or one made by the planner); the only kind that can be removed. */
  card: boolean
  hasClips: boolean
  name?: string
  template?: string
  /** The app keeps it fixed against removal. */
  locked?: boolean
}

export const DEFAULT_GUIDED_SECONDS = 60

export type OkGuidedPlan = { ok: true } & Extract<MontagePlan, { ok: true }> & { targetSeconds: number; material: MaterialResult; kind: GuidedKind; removed: number; keptSeconds: number }
export type GuidedPlan = OkGuidedPlan | { ok: false; message: string }
/** `append`: new scenes after everything; `rebuild`: the planner's earlier scenes are replaced so the whole comes to the target. */
export type GuidedKind = 'append' | 'rebuild'

const r1 = (n: number): number => Math.round(n * 10) / 10
const isRemovable = (s: SceneBrief): boolean => s.card && s.hasClips && !s.locked
const titled = (s: SceneBrief, what: 'intro' | 'outro'): boolean => s.card && !s.hasClips && (s.template === what || s.name?.trim().toLowerCase() === what)

/** Length (the person's words first, then the model's, then a minute) -> material -> `buildMontagePlan`. `kind` rebuild: `target` is the total. */
export function planGuided(g: GuidedInput, kind: GuidedKind = 'append', totalTarget?: number): GuidedPlan {
  const asked = totalTarget ?? parseLength(g.request)
  const target = Math.min(MAX_TARGET_SECONDS, Math.max(MIN_TARGET_SECONDS, asked ?? g.modelSeconds ?? DEFAULT_GUIDED_SECONDS))
  const material = planMaterial(g.items, { allowProtected: g.allowProtected, onlyTags: g.onlyTags })
  const style = { ...DEFAULT_STYLE, ...g.style }
  const notes: string[] = []
  let existing: PlanInput['existing'] = g.existing
  let planTarget = target
  const removeIds: string[] = []
  let kept = 0
  if (kind === 'rebuild' && g.existing?.scenes) {
    const scenes = g.existing.scenes
    const rest = scenes.filter((s) => !isRemovable(s))
    removeIds.push(...scenes.filter(isRemovable).map((s) => s.id))
    // Kept scenes keep their order; the new ones go before a kept outro.
    let at = rest.length
    if (rest.length && titled(rest[rest.length - 1], 'outro')) at--
    kept = r1(rest.reduce((n, s) => n + s.duration, 0))
    let time = 0
    for (let i = 0; i < at; i++) time += rest[i].duration
    if (rest.some((s) => titled(s, 'intro'))) style.intro = ''
    if (rest.some((s) => titled(s, 'outro'))) style.outro = ''
    existing = { cardIds: rest.map((s) => s.id), duration: kept, insertAt: { index: at, time: r1(time) } }
    if (kept > 0) notes.push(`${r1(kept)} s of the project stays (title cards and anything not made by the assistant).`)
    planTarget = target - kept
    if (planTarget < MIN_TARGET_SECONDS) {
      notes.push(`What stays is already ${r1(kept)} s, so only ${MIN_TARGET_SECONDS} s were added.`)
      planTarget = MIN_TARGET_SECONDS
    }
  }
  const plan = buildMontagePlan({ targetSeconds: planTarget, assets: material.assets, style, existing })
  if (!plan.ok) return { ok: false, message: plan.message }
  notes.push(...plan.notes)
  if (kind === 'rebuild' && removeIds.length) notes.push(`${removeIds.length} earlier scene${removeIds.length === 1 ? ' is' : 's are'} replaced.`)
  if (g.onlyTags?.length && material.filterIgnored) notes.unshift(`Nothing in the Library matched “${g.onlyTags.join(', ')}”, so all usable items were used.`)
  if (material.skipped) notes.push(`${material.skipped} item${material.skipped === 1 ? ' was' : 's were'} left out (protected, missing or not video/picture).`)
  const removal = chunk(removeIds.map((id, i) => ({ id: `o${i + 1}`, op: 'scene.remove', args: { id } as never })), `Rebuild montage (${Math.round(target)} s)`)
  return { ...plan, batches: [...removal, ...plan.batches], notes, targetSeconds: target, material, kind, removed: removeIds.length, keptSeconds: kept }
}

/** The ways to meet a length request in a project that already has content (the first is the default). */
export interface GuidedOption {
  kind: GuidedKind
  label: string
  plan: OkGuidedPlan
}

const lenText = (s: number): string => (s >= 90 ? `${r1(s / 60)} minutes`.replace('.0 ', ' ') : `${Math.round(s)} seconds`)

/**
 * "Make it about N" means N in total: an empty project gets N; otherwise the person chooses between rebuilding the montage to
 * about N (default) and adding N more at the end. "Add N more" is only the second. `total` overrides the length read from the text.
 */
export function planGuidedOptions(g: GuidedInput, intent: LengthIntent = 'total', o: { total?: number; more?: number } = {}): { ok: true; options: GuidedOption[] } | { ok: false; message: string } {
  const have = g.existing?.duration ?? 0
  const append = planGuided(g, 'append', o.more)
  if (!append.ok) return append
  const appendOption: GuidedOption = { kind: 'append', label: `Add ${lenText(append.targetSeconds)} more at the end`, plan: append }
  if (intent === 'append' || have <= 0) return { ok: true, options: [appendOption] }
  const rebuilt = planGuided(g, 'rebuild', o.total)
  if (!rebuilt.ok) return rebuilt
  const label = rebuilt.removed ? `Rebuild the montage to about ${lenText(rebuilt.targetSeconds)}` : `Extend the montage to about ${lenText(rebuilt.targetSeconds)}`
  return { ok: true, options: [{ kind: 'rebuild', label, plan: rebuilt }, appendOption] }
}

/** "Make it 30 seconds shorter": scenes made by the planner are scaled in proportion (each at least a second); no clip is dropped. */
export function planShorten(scenes: readonly SceneBrief[], seconds: number): { ok: true; batches: Batch[]; text: string; newTotal: number } | { ok: false; message: string } {
  const body = scenes.filter(isRemovable)
  const total = scenes.reduce((n, s) => n + s.duration, 0)
  const bodyTotal = body.reduce((n, s) => n + s.duration, 0)
  const room = bodyTotal - body.length
  if (!body.length || room < 1) return { ok: false, message: 'There are no scenes made by the assistant long enough to shorten. Scenes from your own footage can be shortened in the editor.' }
  const cut = Math.min(seconds, room)
  const f = (bodyTotal - cut) / bodyTotal
  const ops = body.map((s, i) => ({ id: `o${i + 1}`, op: 'scene.setLength', args: { id: s.id, seconds: Math.max(1, r1(s.duration * f)) } as never }))
  const after = r1(total - body.reduce((n, s, i) => n + s.duration - (ops[i].args as { seconds: number }).seconds, 0))
  const capped = cut < seconds
  const text = `Shortening by ${r1(total - after)} s${capped ? ` (the most that can be taken out; you asked for ${r1(seconds)} s)` : ''}: each of the ${body.length} scene${body.length === 1 ? '' : 's'} made by the assistant is trimmed in proportion (to ${Math.round(f * 100)}% of its length), cutting the end of its clips. Title cards and your own footage stay. The montage goes from ${r1(total)} s to about ${after} s. Apply does it as one undo step.`
  return { ok: true, batches: chunk(ops, `Shorten the montage by ${r1(total - after)} s`), text, newTotal: after }
}

/** The plain-language summary shown above the change card. */
export function describeGuided(p: OkGuidedPlan): string {
  const s = p.stats
  const len = s.seconds >= 90 ? `${(s.seconds / 60).toFixed(1)} minutes` : `${Math.round(s.seconds)} seconds`
  const head = `Here is a ${len} montage: ${s.bodyScenes} scene${s.bodyScenes === 1 ? '' : 's'}${s.panels > 1 ? ` of ${s.panels} panels` : ''}, ${s.clips} clips from ${s.assetsUsed} of ${s.assetsAvailable} items.`
  const end = p.kind === 'rebuild' && p.removed ? 'Review it below. Apply replaces the earlier scenes as one undo step.' : 'Review it below. Apply adds it to the end of the project as one undo step.'
  return [head, ...p.notes, end].join(' ')
}
