// Per-profile AI settings (AI plan 2.4) and the shapes the `models:*` channels exchange. Pure: no Electron imports.
import { validateRouteTable, type RouteTable } from './assistant/routing'

/** Media analysis level: off, Tier 1 only (shots, brightness, loudness), or Tier 1 plus model-based search (Tier 2). */
export type IndexLevel = 'off' | 'basic' | 'smart'
export type AssistantMode = 'ask' | 'suggest' | 'edit'

export interface AiSettings {
  assistant?: boolean
  /** Protected content visible to the assistant (off by default, plan 2.5). */
  allowProtected?: boolean
  cloud?: { enabled: boolean }
  /** Older versions had Ask / Suggest / Edit; read but no longer used (there is one assistant). */
  mode?: AssistantMode
  /** "Apply small, safe changes automatically" (off by default). Destructive changes always wait for a click. */
  autoApply?: boolean
  /** Per-task AI route table (AI-routing-ui). Additive and optional: absent = every task local. Ids only, never keys. */
  routing?: RouteTable
}

/**
 * `indexing` used to be a boolean (unset = on). Booleans and the union both load: true -> 'basic', false -> 'off',
 * unset or unknown -> undefined (means 'basic', as before).
 */
export function normalizeIndexing(v: unknown): IndexLevel | undefined {
  if (v === true) return 'basic'
  if (v === false) return 'off'
  return v === 'off' || v === 'basic' || v === 'smart' ? v : undefined
}

/**
 * What goes to settings.json. Older versions only read a boolean, so 'off' and 'basic' stay booleans (an older app
 * still sees "off" as off); only 'smart' is the string, which an older app reads as "unset" = on.
 */
export function indexingForDisk(v: IndexLevel | undefined): boolean | 'smart' | undefined {
  if (v === undefined) return undefined
  return v === 'off' ? false : v === 'basic' ? true : 'smart'
}

/** Whether the background analysis runs at all (Tier 1). Unset means on. */
export const indexingEnabled = (v: IndexLevel | undefined): boolean => v !== 'off'

export function normalizeAi(v: unknown): AiSettings | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const o = v as Record<string, unknown>
  const out: AiSettings = {}
  if (typeof o['assistant'] === 'boolean') out.assistant = o['assistant']
  if (typeof o['allowProtected'] === 'boolean') out.allowProtected = o['allowProtected']
  const cloud = o['cloud']
  if (cloud && typeof cloud === 'object' && typeof (cloud as Record<string, unknown>)['enabled'] === 'boolean') out.cloud = { enabled: (cloud as { enabled: boolean }).enabled }
  if (o['mode'] === 'ask' || o['mode'] === 'suggest' || o['mode'] === 'edit') out.mode = o['mode']
  // The old Edit mode is NOT carried over: automatic applying is a new, explicit choice (off by default).
  if (o['autoApply'] === true) out.autoApply = true
  // A corrupt or partly invalid table keeps only its valid entries; an empty result is not stored (= all local).
  if (o['routing'] !== undefined) {
    const { table } = validateRouteTable(o['routing'])
    if (table.routes.length || table.reviewed.length) out.routing = table
  }
  return Object.keys(out).length ? out : undefined
}

// ---- models:* channel shapes ----

export type ModelState = 'missing' | 'installed' | 'downloading' | 'unpinned'

export interface ModelInfo {
  id: string
  role:
    | 'embed'
    | 'embed-runtime'
    | 'llm'
    | 'llm-runtime'
    | 'stt'
    | 'stt-runtime'
    | 'upscale'
    | 'interpolate'
    | 'live-track'
  state: ModelState
  /** Total bytes of all files. */
  size: number
  licence: string
  licenceUrl: string
  /**
   * LA-2: where this catalogue entry lives. Downloadable model-manager entries are always `local`.
   * Cloud provider models are listed by Online AI, not here.
   */
  identity?: 'local' | 'cloud'
}

export interface ModelsStatus {
  /** False in a decoy session or when the feature is unavailable: the dialog shows nothing. */
  available: boolean
  /** The signed-in profile may download or remove models. */
  canManage: boolean
  models: ModelInfo[]
  /** Free bytes on the volume that holds the models folder; null when unknown. */
  freeBytes: number | null
}

export interface ModelsProgress {
  id: string
  done: number
  total: number
  /** Short status such as "Download damaged in transit, retrying (2 of 3)". Cleared by the next progress event. */
  note?: string
}

export type ModelsResult = { ok: true } | { ok: false; error: string; cancelled?: boolean }

// ---- assistant:* channel shapes (L3) ----

/** What the assistant panel can offer now. `unavailable` is also what a decoy session sees: no reason is given. */
export type AssistantAvailability = 'ready' | 'not-installed' | 'unavailable'

export interface AssistantStatus {
  state: AssistantAvailability
  /** The profile's `ai.allowProtected` took effect (never in a decoy or while locked): the panel shows the banner. */
  allowProtected: boolean
  /** The signed-in profile may open the model download dialog. */
  canManage: boolean
}

export const NEUTRAL_ASSISTANT_STATUS: AssistantStatus = { state: 'unavailable', allowProtected: false, canManage: false }
export type AssistantAskResult = { ok: true; answer: string } | { ok: false; code: string; message: string }
export const NEUTRAL_ASSISTANT_ASK: AssistantAskResult = { ok: false, code: 'unavailable', message: 'The assistant is not available.' }

/** Suggest/Edit reply (L4a): the answer and an optional batch (`shared/oplayer` Batch) for the editor to dry-run. */
export type AssistantSuggestResult = { ok: true; answer: string; batch: unknown | null; repairs: number } | { ok: false; code: string; message: string; repairable?: boolean }

/** The model's style choices for guided creation (already clamped and cleaned in main); `style` is a `MontageStyle`. */
export type AssistantGuidedResult = { ok: true; style: import('./assistant/montagePlan').MontageStyle; targetSeconds: number | null; onlyTags: string[] } | { ok: false; code: string; message: string }

export const NEUTRAL_MODELS_STATUS: ModelsStatus = { available: false, canManage: false, models: [], freeBytes: null }
export const NEUTRAL_MODELS_RESULT: ModelsResult = { ok: false, error: 'Models are not available.' }
