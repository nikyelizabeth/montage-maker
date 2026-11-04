/**
 * Guided creation (AI plan L5), pure and deterministic. `buildMontagePlan` turns a target length, a digest of the
 * available assets and a style into ops batches (scene.add, clip.add, scene.rename, text.addTitle) that the normal
 * dry run / approval path then checks like any other batch. The length comes from the scene lengths, so it hits the
 * target exactly (well inside +-5%) whatever the material. The model only chooses style (pace, panels, colour, titles,
 * order hints) through a constrained JSON reply (`parseStyleReply`); it never picks assets, ids or numbers of ops.
 * Iteration commands ("longer intro") map to ops by `iterationBatch`.
 */

import { OPS_VERSION, type Batch, type OpCall } from '../oplayer/types'
import { cleanUntrusted } from './digest'

export const MIN_TARGET_SECONDS = 10
export const MAX_TARGET_SECONDS = 7200
export const MAX_PLAN_CLIPS = 500
export const MAX_BODY_SCENES = 100
export const OPS_PER_BATCH = 40
const BYTES_PER_BATCH = 48 * 1024
const IMAGE_SECONDS = 4
const MIN_VIDEO_SECONDS = 0.3

export type Pace = 'calm' | 'medium' | 'fast'
export type AssetOrder = 'quality' | 'given'
export const PACES: readonly Pace[] = ['calm', 'medium', 'fast']
export const ORDERS: readonly AssetOrder[] = ['quality', 'given']
const SCENE_SECONDS: Record<Pace, number> = { calm: 20, medium: 12, fast: 6 }
/** Panel counts the planner uses and the grid for each. */
const GRIDS: readonly (readonly [number, number, number])[] = [
  [1, 1, 1],
  [2, 2, 1],
  [4, 2, 2],
  [6, 3, 2],
  [9, 3, 3]
]

export interface PlanAsset {
  assetId: string
  kind: 'video' | 'image'
  /** Natural length; null for pictures. */
  seconds: number | null
  /** 0..1 from the Library's analysis; unknown counts as 0.5. */
  quality?: number
  tags?: string[]
}

export interface MontageStyle {
  pace: Pace
  /** 1..9; null lets the planner size it to the material. */
  panels: number | null
  color: string
  intro: string
  outro: string
  titles: string[]
  preferTags: string[]
  order: AssetOrder
}

export const DEFAULT_STYLE: MontageStyle = { pace: 'medium', panels: null, color: '#000000', intro: '', outro: '', titles: [], preferTags: [], order: 'quality' }

export interface PlanInput {
  targetSeconds: number
  assets: readonly PlanAsset[]
  style: MontageStyle
  /** What the open project already has: new scenes go to its end and need free card ids and a start time. */
  existing?: {
    cardIds: readonly string[]
    duration: number
    /** New scenes go before scene number `index` (starting at `time` s) instead of at the end. */
    insertAt?: { index: number; time: number }
  }
}

export interface PlanStats {
  seconds: number
  scenes: number
  bodyScenes: number
  clips: number
  panels: number
  assetsUsed: number
  assetsAvailable: number
  reused: boolean
}

export type MontagePlan =
  | { ok: true; batches: Batch[]; stats: PlanStats; notes: string[] }
  | { ok: false; reason: 'bad-target' | 'no-material'; message: string }

const round1 = (n: number): number => Math.round(n * 10) / 10
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

// ---- picking and ordering ------------------------------------------------------------------------

function usable(a: PlanAsset): boolean {
  if (typeof a.assetId !== 'string' || !a.assetId || a.assetId.length > 120) return false
  if (a.kind === 'image') return true
  return a.kind === 'video' && typeof a.seconds === 'number' && Number.isFinite(a.seconds) && a.seconds >= MIN_VIDEO_SECONDS
}

const lenOf = (a: PlanAsset): number => (a.kind === 'image' ? IMAGE_SECONDS : Math.min(a.seconds as number, 86_400))

function score(a: PlanAsset, prefer: ReadonlySet<string>): number {
  const q = typeof a.quality === 'number' && Number.isFinite(a.quality) ? clamp(a.quality, 0, 1) : 0.5
  let s = q
  if ((a.tags ?? []).some((t) => prefer.has(t.toLowerCase()))) s += 0.3
  if (a.kind === 'video' && (a.seconds as number) < 1) s -= 0.3
  return s
}

/** Quality first, but never two of the same primary tag in a row while other tags remain (round-robin over tag groups). */
export function orderAssets(assets: readonly PlanAsset[], style: Pick<MontageStyle, 'order' | 'preferTags'>): PlanAsset[] {
  const seen = new Set<string>()
  const list = assets.filter((a) => usable(a) && !seen.has(a.assetId) && !!seen.add(a.assetId))
  if (style.order === 'given') return list
  const prefer = new Set(style.preferTags.map((t) => t.toLowerCase()))
  const scored = list.map((a, i) => ({ a, i, s: score(a, prefer) })).sort((x, y) => y.s - x.s || x.i - y.i)
  const groups = new Map<string, PlanAsset[]>()
  for (const { a } of scored) {
    const g = (a.tags?.[0] ?? '~').toLowerCase()
    const l = groups.get(g)
    if (l) l.push(a)
    else groups.set(g, [a])
  }
  const lists = [...groups.values()]
  const out: PlanAsset[] = []
  for (let round = 0; out.length < scored.length; round++) for (const l of lists) if (round < l.length) out.push(l[round])
  return out
}

function gridFor(panels: number | null, materialSeconds: number, body: number): readonly [number, number, number] {
  const want = panels ?? clamp(Math.round(materialSeconds / Math.max(1, body)), 1, 9)
  let g = GRIDS[0]
  for (const x of GRIDS) if (x[0] <= want) g = x
  return g
}

// ---- the planner ---------------------------------------------------------------------------------

export function buildMontagePlan(input: PlanInput): MontagePlan {
  const { targetSeconds: target, style } = input
  if (!Number.isFinite(target) || target < MIN_TARGET_SECONDS || target > MAX_TARGET_SECONDS) {
    return { ok: false, reason: 'bad-target', message: `The length must be between ${MIN_TARGET_SECONDS} seconds and ${MAX_TARGET_SECONDS / 60} minutes.` }
  }
  const ordered = orderAssets(input.assets, style)
  if (!ordered.length) return { ok: false, reason: 'no-material', message: 'There is no video or picture to build a montage from.' }
  const notes: string[] = []

  // Intro / outro cards (only when a title was asked for), never more than a quarter of the whole.
  const introLen = style.intro ? round1(clamp(target * 0.04, 2, 6)) : 0
  const outroLen = style.outro ? round1(clamp(target * 0.05, 2, 8)) : 0
  const body = round1(target - introLen - outroLen)
  const bodyScenes = clamp(Math.round(body / SCENE_SECONDS[style.pace]), 1, MAX_BODY_SCENES)
  const sceneLen = round1(body / bodyScenes)
  const lastLen = round1(body - sceneLen * (bodyScenes - 1))

  const materialSeconds = ordered.reduce((n, a) => n + lenOf(a), 0)
  const [panelCount, cols, rows] = gridFor(style.panels, materialSeconds, body)
  const laneSeconds = body * panelCount
  const reused = materialSeconds < laneSeconds
  if (reused) notes.push(`The material is ${Math.round(materialSeconds)} s for about ${Math.round(laneSeconds)} s of picture, so clips are used more than once.`)

  const ops: OpCall[] = []
  const add = (op: string, args: Record<string, unknown>): void => {
    ops.push({ id: `o${ops.length + 1}`, op, args: args as never })
  }
  const taken = new Set(input.existing?.cardIds ?? [])
  const nextCard = (): string => {
    let n = 1
    while (taken.has(`card${n}`)) n++
    taken.add(`card${n}`)
    return `card${n}`
  }
  const startT = input.existing?.insertAt?.time ?? input.existing?.duration ?? 0
  let t = startT
  let sceneNo = 0
  const addScene = (args: Record<string, unknown>): void => {
    const at = input.existing?.insertAt
    add('scene.add', at ? { ...args, before: at.index + sceneNo } : args)
    sceneNo++
  }
  const titles = style.titles.slice(0, bodyScenes)
  const titleAt = new Map<number, string>(titles.map((x, j) => [Math.floor((j * bodyScenes) / titles.length), x]))

  const card = (name: string, text: string, seconds: number): void => {
    const id = nextCard()
    addScene({ duration: seconds, color: style.color })
    add('scene.rename', { id, name })
    add('text.addTitle', { text, start: round1(t), seconds: round1(Math.max(0.1, seconds - 0.5)) })
    t += seconds
  }

  if (introLen) card('Intro', style.intro, introLen)

  let ptr = 0
  let clips = 0
  const used = new Set<string>()
  let capped = false
  for (let s = 0; s < bodyScenes; s++) {
    const dur = s === bodyScenes - 1 ? lastLen : sceneLen
    const id = nextCard()
    addScene({ duration: dur, color: style.color, cols, rows })
    const title = titleAt.get(s)
    if (title) add('text.addTitle', { text: title, start: round1(t + 0.3), seconds: round1(clamp(dur - 0.6, 0.1, 4)) })
    for (let p = 0; p < panelCount; p++) {
      let left = dur
      while (left >= 0.5) {
        if (clips >= MAX_PLAN_CLIPS) {
          capped = true
          break
        }
        const a = ordered[ptr++ % ordered.length]
        const seconds = round1(Math.min(lenOf(a), left))
        if (seconds < 0.1) break
        add('clip.add', { scene: id, panel: `p${p + 1}`, asset: a.assetId, seconds })
        used.add(a.assetId)
        clips++
        left = round1(left - seconds)
      }
    }
    t += dur
  }
  if (capped) notes.push(`Stopped adding clips at ${MAX_PLAN_CLIPS}; the later scenes have fewer.`)
  if (outroLen) card('Outro', style.outro, outroLen)
  if (ptr > ordered.length) notes.push('Every clip was used at least once.')

  const batches = chunk(ops, `Create montage (${Math.round(target)} s)`)
  return {
    ok: true,
    batches,
    stats: { seconds: round1(t - startT), scenes: bodyScenes + (introLen ? 1 : 0) + (outroLen ? 1 : 0), bodyScenes, clips, panels: panelCount, assetsUsed: used.size, assetsAvailable: ordered.length, reused },
    notes
  }
}

/** Splits the flat op list, in order, into batches within the op and byte caps (every dependency points backwards). */
export function chunk(ops: OpCall[], label: string): Batch[] {
  const groups: OpCall[][] = []
  let cur: OpCall[] = []
  let bytes = 0
  for (const o of ops) {
    const b = JSON.stringify(o).length
    if (cur.length >= OPS_PER_BATCH || bytes + b > BYTES_PER_BATCH) {
      groups.push(cur)
      cur = []
      bytes = 0
    }
    cur.push(o)
    bytes += b
  }
  if (cur.length) groups.push(cur)
  return groups.map((g, i) => ({
    v: OPS_VERSION,
    label: groups.length > 1 ? `${label}, part ${i + 1} of ${groups.length}` : label,
    // Ids are only unique inside a batch.
    ops: g.map((o, k) => ({ ...o, id: `o${k + 1}` }))
  }))
}

// ---- the model's part: style only ----------------------------------------------------------------

export type IterationAction = 'longer' | 'shorter' | 'set'
export type IterationTarget = 'intro' | 'outro' | 'scene'
export interface Iteration {
  action: IterationAction
  target: IterationTarget
  /** 1-based, when target is `scene`. */
  scene: number | null
  /** The new length for `set`; the change for `longer` / `shorter` (default 2 s). */
  seconds: number | null
}

export const GUIDED_STYLE_SCHEMA = {
  type: 'object',
  properties: {
    pace: { type: 'string', enum: [...PACES] },
    panels: { type: 'integer', minimum: 1, maximum: 9 },
    color: { type: 'string', maxLength: 7 },
    intro: { type: 'string', maxLength: 60 },
    outro: { type: 'string', maxLength: 60 },
    titles: { type: 'array', maxItems: 12, items: { type: 'string', maxLength: 60 } },
    preferTags: { type: 'array', maxItems: 8, items: { type: 'string', maxLength: 30 } },
    order: { type: 'string', enum: [...ORDERS] },
    targetSeconds: { type: 'number', minimum: MIN_TARGET_SECONDS, maximum: MAX_TARGET_SECONDS },
    onlyTags: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 30 } },
    iteration: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['longer', 'shorter', 'set'] },
        target: { type: 'string', enum: ['intro', 'outro', 'scene'] },
        scene: { type: 'integer', minimum: 1, maximum: 200 },
        seconds: { type: 'number', minimum: 0.5, maximum: 600 }
      },
      required: ['action', 'target'],
      additionalProperties: false
    }
  },
  additionalProperties: false
} as const

/** `targetSeconds` is what the model heard as the length (null if none); `onlyTags` limits the source material by words. */
export type StyleParse = { ok: true; style: MontageStyle; iteration: Iteration | null; targetSeconds: number | null; onlyTags: string[] } | { ok: false }

const list = (v: unknown, n: number, max: number): string[] =>
  Array.isArray(v) ? v.slice(0, n).map((x) => cleanUntrusted(x, max)).filter(Boolean) : []

/** The model's JSON as a style: unknown keys refuse the reply; every value is clamped or falls back to the default. */
export function parseStyleReply(content: unknown): StyleParse {
  if (typeof content !== 'string') return { ok: false }
  let v: unknown
  try {
    v = JSON.parse(content)
  } catch {
    return { ok: false }
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false }
  const r = v as Record<string, unknown>
  const known = ['pace', 'panels', 'color', 'intro', 'outro', 'titles', 'preferTags', 'order', 'targetSeconds', 'onlyTags', 'iteration']
  if (Object.keys(r).some((k) => !known.includes(k))) return { ok: false }
  const style: MontageStyle = {
    pace: PACES.includes(r.pace as Pace) ? (r.pace as Pace) : DEFAULT_STYLE.pace,
    panels: typeof r.panels === 'number' && Number.isFinite(r.panels) ? clamp(Math.round(r.panels), 1, 9) : null,
    color: typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : DEFAULT_STYLE.color,
    intro: cleanUntrusted(r.intro, 60),
    outro: cleanUntrusted(r.outro, 60),
    titles: list(r.titles, 12, 60),
    preferTags: list(r.preferTags, 8, 30),
    order: ORDERS.includes(r.order as AssetOrder) ? (r.order as AssetOrder) : DEFAULT_STYLE.order
  }
  let iteration: Iteration | null = null
  const it = r.iteration
  if (it && typeof it === 'object' && !Array.isArray(it)) {
    const i = it as Record<string, unknown>
    if (['longer', 'shorter', 'set'].includes(i.action as string) && ['intro', 'outro', 'scene'].includes(i.target as string)) {
      iteration = {
        action: i.action as IterationAction,
        target: i.target as IterationTarget,
        scene: typeof i.scene === 'number' && Number.isInteger(i.scene) && i.scene >= 1 && i.scene <= 200 ? i.scene : null,
        seconds: typeof i.seconds === 'number' && Number.isFinite(i.seconds) ? clamp(i.seconds, 0.5, 600) : null
      }
    }
  }
  const targetSeconds = typeof r.targetSeconds === 'number' && Number.isFinite(r.targetSeconds) ? clamp(r.targetSeconds, MIN_TARGET_SECONDS, MAX_TARGET_SECONDS) : null
  return { ok: true, style, iteration, targetSeconds, onlyTags: list(r.onlyTags, 6, 30) }
}

// ---- iteration: "longer intro" -> scene.setLength ------------------------------------------------

export interface SceneInfo {
  id: string
  name?: string
  /** An inserted scene (the only kind with a settable length). */
  card: boolean
  duration: number
}

export type IterationResult = { ok: true; batch: Batch } | { ok: false; message: string }

const STEP = 2
const MIN_SCENE = 0.5

/** Maps an iteration to one scene.setLength. The intro and outro are the scenes named so (or the first / last inserted scene). */
export function iterationBatch(it: Iteration, scenes: readonly SceneInfo[]): IterationResult {
  let scene: SceneInfo | undefined
  if (it.target === 'scene') scene = it.scene === null ? undefined : scenes[it.scene - 1]
  else {
    const name = it.target === 'intro' ? 'intro' : 'outro'
    scene = scenes.find((s) => s.card && s.name?.trim().toLowerCase() === name)
    if (!scene) {
      const first = scenes[0]
      const last = scenes[scenes.length - 1]
      const c = it.target === 'intro' ? first : last
      scene = c?.card ? c : undefined
    }
  }
  if (!scene) return { ok: false, message: `There is no ${it.target === 'scene' ? 'such scene' : it.target} to change.` }
  if (!scene.card) return { ok: false, message: 'Only inserted scenes (title cards and the ones made here) have a length you can set.' }
  const step = it.seconds ?? STEP
  const next = it.action === 'set' ? (it.seconds ?? scene.duration) : it.action === 'longer' ? scene.duration + step : scene.duration - step
  const seconds = round1(clamp(next, MIN_SCENE, 3600))
  if (seconds === round1(scene.duration)) return { ok: false, message: 'That scene already has this length.' }
  return { ok: true, batch: { v: OPS_VERSION, label: `Set a scene to ${seconds} s`, ops: [{ id: 'o1', op: 'scene.setLength', args: { id: scene.id, seconds } }] } }
}
