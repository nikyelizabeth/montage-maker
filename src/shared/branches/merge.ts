/**
 * Selective three-way merge of two branch documents (BRANCH-core). `planMerge(base, ours, theirs)` lists every
 * incoming change with an action; `applyMerge` applies only what the user selected. Never auto-resolves: a unit changed
 * on both sides is a conflict (shared `conflicts` model) and is applied only when the caller passes an explicit
 * `take-theirs` resolution. Dependencies (a clip needs its track and source, a track needs its scene) are refused with a
 * reason, and so are their dependents. Opaque music / instrument data and the arrangement `structure` unit are
 * reported but not merged (a generic JSON merge would drop unknown music fields). Pure: inputs are never mutated.
 */
import { ABSENT_HASH, classifyThreeWay, makeConflict, type ConflictRecord } from '../conflicts/model'
import { propagate } from '../variations/model'
import { trackKey, unitsOf, type DiffKind, type Unit, type UnitKind } from './diff'
import type { BranchDoc } from './model'

export type PlanAction = 'apply' | 'conflict' | 'refuse'
/** `take-theirs` takes the incoming branch's version; `keep-ours` leaves the target untouched. */
export type Resolution = 'take-theirs' | 'keep-ours'

export interface PlanItem {
  key: string
  unit: UnitKind
  id: string
  /** What the incoming branch did relative to the fork point. */
  kind: DiffKind
  action: PlanAction
  reason?: string
  /** Set for `conflict`: the shared-model record. Mapping: its "master" side is the INCOMING branch, its "overlay" side is the target. */
  conflict?: ConflictRecord
}

export interface MergePlan {
  items: PlanItem[]
  conflicts: ConflictRecord[]
}

export interface PlanOptions {
  /** Ids of every media/audio source in the project; when given, a clip whose source is missing is refused. */
  sourceIds?: ReadonlySet<string>
}

const NOT_MERGED: Partial<Record<UnitKind, string>> = {
  instrument: 'Music and instrument choices are not merged in this version; switch to that branch to use them.',
  structure: 'Scene timing, markers and other structure are not merged in this version; switch to that branch to use them.'
}

const locOf = (u: Unit | undefined): string | undefined => u?.loc

function kindOf(b: Unit | undefined, t: Unit | undefined): DiffKind {
  if (!b) return 'added'
  if (!t) return 'removed'
  return locOf(b) !== locOf(t) && JSON.stringify(b.value) === JSON.stringify(t.value) ? 'moved' : 'changed'
}

interface Ctx {
  ours: Map<string, Unit>
  theirs: Map<string, Unit>
  scenes: Set<string>
  sources?: ReadonlySet<string>
}

/** Why an item cannot be applied given which keys are being applied (null: fine). */
function missing(item: PlanItem, ctx: Ctx, applies: (key: string) => boolean, applied: (key: string) => PlanItem | undefined): string | null {
  const t = ctx.theirs.get(item.key)
  const present = (key: string): boolean => {
    const it = applied(key)
    return applies(key) ? it?.kind !== 'removed' : ctx.ours.has(key)
  }
  if (item.unit === 'clip' && item.kind !== 'removed' && t) {
    const track = `track:${t.loc}`
    if (!present(track)) return `Its track (${track.slice(6)}) is not in the target branch${applied(track) ? ' and is not being applied' : ''}.`
    const src = (t.value as { sourceId?: string | null }).sourceId
    if (src && ctx.sources && !ctx.sources.has(src)) return `Its source (${src}) is not in this project.`
  }
  if (item.unit === 'track' && item.kind === 'added' && t && !ctx.scenes.has(t.loc ?? '')) return `Its scene (${t.loc}) is not in the target branch.`
  if (item.unit === 'track' && item.kind === 'removed') {
    const leaving = [...ctx.ours.values()].filter((u) => u.unit === 'clip' && u.loc === item.key.slice(6)).filter((u) => {
      const c = applied(u.key)
      return !(applies(u.key) && c && (c.kind === 'removed' || ctx.theirs.get(u.key)?.loc !== u.loc))
    })
    if (leaving.length) return `The track still has ${leaving.length} clip${leaving.length === 1 ? '' : 's'} in the target branch.`
  }
  return null
}

/** Three-way plan of `theirs` (incoming) into `ours` (target), from the fork point `base`. */
export function planMerge(base: BranchDoc, ours: BranchDoc, theirs: BranchDoc, opts: PlanOptions = {}): MergePlan {
  const ub = unitsOf(base)
  const uo = unitsOf(ours)
  const ut = unitsOf(theirs)
  const items = new Map<string, PlanItem>()
  const conflicts: ConflictRecord[] = []
  for (const key of [...new Set([...ub.keys(), ...uo.keys(), ...ut.keys()])].sort()) {
    const b = ub.get(key)
    const o = uo.get(key)
    const t = ut.get(key)
    const hb = b?.hash ?? null
    const ho = o?.hash ?? null
    const ht = t?.hash ?? null
    if (ht === hb || ho === ht) continue
    const u = (t ?? o ?? b) as Unit
    const item: PlanItem = { key, unit: u.unit, id: u.id, kind: kindOf(b, t), action: 'apply' }
    const blocked = NOT_MERGED[u.unit]
    if (blocked) {
      item.action = 'refuse'
      item.reason = blocked
    } else if (ho !== hb) {
      const ck = classifyThreeWay(hb, ht, ho) ?? 'both-changed'
      item.action = 'conflict'
      item.conflict = makeConflict(key, ck, hb ?? ABSENT_HASH, ht, ho)
      conflicts.push(item.conflict)
    }
    items.set(key, item)
  }
  const ctx: Ctx = { ours: uo, theirs: ut, scenes: new Set(ours.arrangement.scenes.map((s) => s.id)), sources: opts.sourceIds }
  // Dependents of a refused item are refused too: repeat until nothing changes.
  for (let changed = true, guard = items.size + 2; changed && guard > 0; guard--) {
    changed = false
    const applies = (k: string): boolean => items.get(k)?.action === 'apply'
    for (const item of items.values()) {
      if (item.action !== 'apply') continue
      const why = missing(item, ctx, applies, (k) => items.get(k))
      if (why) {
        item.action = 'refuse'
        item.reason = why
        changed = true
      }
    }
  }
  return { items: [...items.values()], conflicts }
}

export interface MergeSelection {
  /** Item keys to apply; undefined = every item the plan marks `apply`. Conflicts are never included implicitly. */
  keys?: string[]
  /** Explicit decisions by conflict id. Only `take-theirs` changes the document. */
  resolutions?: Record<string, Resolution>
}

export interface MergeResult {
  doc: BranchDoc
  applied: string[]
  skipped: Array<{ key: string; reason: string }>
  /** Conflict ids still waiting for an explicit decision (nothing was applied for them). */
  unresolved: string[]
  /** Variation conflicts found after re-resolving variations against the merged document (VAR-core model). */
  variationConflicts: number
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

/** Which plan items are actually applied: selection, conflict resolutions, then the dependency check. */
function effectiveItems(
  ours: BranchDoc,
  plan: MergePlan,
  sel: MergeSelection,
  opts: PlanOptions,
  uo: Map<string, Unit>,
  ut: Map<string, Unit>
): { eff: Map<string, PlanItem>; skipped: Array<{ key: string; reason: string }>; unresolved: string[] } {
  const chosen = sel.keys ? new Set(sel.keys) : null
  const skipped: Array<{ key: string; reason: string }> = []
  const unresolved: string[] = []
  const byKey = new Map(plan.items.map((i) => [i.key, i]))
  const eff = new Map<string, PlanItem>()
  for (const it of plan.items) {
    if (chosen && !chosen.has(it.key)) continue
    if (it.action === 'refuse') skipped.push({ key: it.key, reason: it.reason ?? 'Refused by the plan.' })
    else if (it.action === 'conflict') {
      const r = sel.resolutions?.[it.conflict?.id ?? '']
      if (r === 'take-theirs') eff.set(it.key, it)
      else if (r === 'keep-ours') skipped.push({ key: it.key, reason: 'Kept the target branch version.' })
      else unresolved.push(it.conflict?.id ?? it.key)
    } else eff.set(it.key, it)
  }
  const ctx: Ctx = { ours: uo, theirs: ut, scenes: new Set(ours.arrangement.scenes.map((s) => s.id)), sources: opts.sourceIds }
  for (let changed = true, guard = eff.size + 2; changed && guard > 0; guard--) {
    changed = false
    for (const it of [...eff.values()]) {
      const why = missing(it, ctx, (k) => eff.has(k), (k) => byKey.get(k))
      if (why) {
        eff.delete(it.key)
        skipped.push({ key: it.key, reason: why })
        changed = true
      }
    }
  }
  return { eff, skipped, unresolved }
}

/** Applies the selection. `ours` and `theirs` are never mutated; the returned document is a new copy. */
export function applyMerge(ours: BranchDoc, theirs: BranchDoc, plan: MergePlan, sel: MergeSelection = {}, opts: PlanOptions = {}): MergeResult {
  const uo = unitsOf(ours)
  const ut = unitsOf(theirs)
  const { eff, skipped, unresolved } = effectiveItems(ours, plan, sel, opts, uo, ut)

  const doc = clone(ours)
  const a = doc.arrangement
  const scene = (id: string) => a.scenes.find((s) => s.id === id)
  const panelOf = (loc: string) => {
    const [s, p] = loc.split('/')
    return scene(s)?.panels.find((x) => x.id === p)
  }
  const list = [...eff.values()]
  const of = (...units: UnitKind[]) => list.filter((i) => units.includes(i.unit))
  // 1. tracks added or changed (clips of a changed track stay the target's own)
  for (const it of of('track').filter((i) => i.kind !== 'removed')) {
    const t = ut.get(it.key)!
    const { clips: _c, ...fields } = clone(t.value) as Record<string, unknown>
    void _c
    const sc = scene(t.loc!)!
    const at = sc.panels.findIndex((p) => p.id === it.id)
    if (at >= 0) sc.panels[at] = { ...fields, clips: sc.panels[at].clips } as unknown as (typeof sc.panels)[number]
    else {
      const idx = theirs.arrangement.scenes.find((s) => s.id === t.loc)?.panels.findIndex((p) => p.id === it.id) ?? sc.panels.length
      sc.panels.splice(Math.min(Math.max(idx, 0), sc.panels.length), 0, { ...fields, clips: [] } as unknown as (typeof sc.panels)[number])
    }
  }
  // 2. clips: lift every touched clip out, then place the incoming versions
  const slot = new Map<string, number>()
  for (const it of of('clip')) {
    const o = uo.get(it.key)
    if (!o) continue
    const panel = panelOf(o.loc!)
    const i = panel?.clips.findIndex((c) => c.id === it.id) ?? -1
    if (panel && i >= 0) {
      panel.clips.splice(i, 1)
      slot.set(it.key, i)
    }
  }
  const touched = new Set<ReturnType<typeof panelOf>>()
  for (const it of of('clip').filter((i) => i.kind !== 'removed')) {
    const t = ut.get(it.key)!
    const panel = panelOf(t.loc!)!
    const same = uo.get(it.key)?.loc === t.loc
    const i = same ? (slot.get(it.key) ?? panel.clips.length) : panel.clips.length
    panel.clips.splice(Math.min(i, panel.clips.length), 0, clone(t.value) as (typeof panel.clips)[number])
    touched.add(panel)
  }
  for (const p of touched) p!.clips = [...p!.clips].sort((x, y) => x.start - y.start)
  // 3. tracks removed (their clips are gone by now: the dependency check guarantees it)
  for (const it of of('track').filter((i) => i.kind === 'removed')) {
    const o = uo.get(it.key)
    const sc = o?.loc ? scene(o.loc) : undefined
    if (sc) sc.panels = sc.panels.filter((p) => p.id !== it.id)
  }
  // 4. texts and layers
  for (const field of ['texts', 'layers'] as const) {
    const unit = field === 'texts' ? 'text' : 'layer'
    for (const it of of(unit)) {
      const arr = (a[field] ?? []) as Array<{ id: string }>
      const t = ut.get(it.key)
      const at = arr.findIndex((x) => x.id === it.id)
      if (it.kind === 'removed') {
        if (at >= 0) arr.splice(at, 1)
      } else if (at >= 0) arr[at] = clone(t!.value) as { id: string }
      else {
        const idx = ((theirs.arrangement[field] ?? []) as Array<{ id: string }>).findIndex((x) => x.id === it.id)
        arr.splice(Math.min(Math.max(idx, 0), arr.length), 0, clone(t!.value) as { id: string })
      }
      if (arr.length) (a as unknown as Record<string, unknown>)[field] = arr
      else delete (a as unknown as Record<string, unknown>)[field]
    }
  }
  // 5. the audio mix
  for (const it of of('mix')) {
    if (it.kind === 'removed') delete doc.audioMix
    else doc.audioMix = clone(theirs.audioMix) as BranchDoc['audioMix']
  }
  // 6. variations follow the merged document: re-resolve, raising conflicts instead of overwriting overrides
  let variationConflicts = 0
  if (doc.variations && list.length) {
    doc.variations = { ...doc.variations, overlays: doc.variations.overlays.map((o) => propagate(o, a)) }
    variationConflicts = doc.variations.overlays.reduce((n, o) => n + o.conflicts.length, 0)
  }
  return { doc, applied: list.map((i) => i.key), skipped, unresolved, variationConflicts }
}

export { trackKey }
