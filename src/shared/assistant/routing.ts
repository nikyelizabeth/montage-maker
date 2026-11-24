/**
 * AI-routing: pure per-task route policy (task type -> local / cloud / provider / model).
 * Extends the AI-P capability matrix (`CloudProviderRegistry.requireCapability`); never a second
 * registry or cloud client. No network, no keys, no prompt material here: the route table stores
 * provider id + model id only. The only network path stays `CloudClient.ask` / `run`, whose
 * per-send consent is NOT replaced by `needsFirstUseReview` (that review is additive).
 */
import type { ProviderBooleanCapability } from '../models'

/**
 * Structural subset of `CloudProviderRegistry` (providers.ts). Declared here, not imported, so
 * ai.ts -> routing.ts does not close a dependency cycle through providers.ts -> cloud.ts -> ai.ts.
 */
export interface RoutingRegistry {
  get(id: string): unknown
  requireCapability(id: string, kind: ProviderBooleanCapability): { ok: true } | { ok: false; message: string }
}

/** Task types that may be routed. Local-only ones can never be offered to a cloud provider. */
export const ROUTE_TASKS = ['assistant-chat', 'songwriting', 'practice', 'continuity', 'morph-cut'] as const
export type RouteTaskId = (typeof ROUTE_TASKS)[number]

export type RoutePrefer = 'local' | 'cloud' | 'auto'

/** Binding (senior-engineer amend): these tasks are never sent to cloud. */
export const LOCAL_ONLY_TASKS: readonly RouteTaskId[] = Object.freeze(['songwriting', 'practice', 'continuity', 'morph-cut'])

/** Capabilities a task needs from a provider. L7 providers are text-only, so tasks needing more refuse. */
const CAPS_REQUIRED: Record<RouteTaskId, readonly ProviderBooleanCapability[]> = {
  'assistant-chat': [],
  songwriting: [],
  practice: [],
  continuity: [],
  'morph-cut': []
}

/** One persisted entry: ids only. */
export interface TaskRoute {
  taskId: RouteTaskId
  prefer: RoutePrefer
  providerId?: string
  modelId?: string
}

/** Persisted shape: additive, unknown fields on the stored object are the caller's to preserve. */
export interface RouteTable {
  routes: TaskRoute[]
  /** Task ids whose cloud cost/privacy review the user already accepted. */
  reviewed: RouteTaskId[]
}

export type RouteRefuseCode =
  | 'unknown-task'
  | 'local-only-task'
  | 'cloud-not-allowed'
  | 'no-provider'
  | 'unknown-provider'
  | 'unsupported-capability'
  | 'protected-content'

export type RouteDecision =
  | { ok: true; target: 'local' }
  | { ok: true; target: 'cloud'; providerId: string; modelId?: string; needsReview: boolean }
  | { ok: false; code: RouteRefuseCode; message: string }

const MODEL_OR_PROVIDER_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/

export function isRouteTaskId(v: unknown): v is RouteTaskId {
  return typeof v === 'string' && (ROUTE_TASKS as readonly string[]).includes(v)
}

export function isLocalOnlyTask(task: RouteTaskId): boolean {
  return LOCAL_ONLY_TASKS.includes(task)
}

export function emptyRouteTable(): RouteTable {
  return { routes: [], reviewed: [] }
}

/**
 * Validate an untrusted stored table. Returns the cleaned table plus errors; invalid entries are
 * dropped (never silently rewritten into a different route). A local-only task asking for cloud is an error.
 */
export function validateRouteTable(raw: unknown): { table: RouteTable; errors: string[] } {
  const errors: string[] = []
  const table = emptyRouteTable()
  const src = (raw && typeof raw === 'object' ? raw : {}) as { routes?: unknown; reviewed?: unknown }
  const seen = new Set<string>()
  for (const r of Array.isArray(src.routes) ? src.routes : []) {
    const e = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
    if (!isRouteTaskId(e.taskId)) {
      errors.push(`route: unknown task '${String(e.taskId)}'`)
      continue
    }
    if (seen.has(e.taskId)) {
      errors.push(`route: duplicate task '${e.taskId}'`)
      continue
    }
    if (e.prefer !== 'local' && e.prefer !== 'cloud' && e.prefer !== 'auto') {
      errors.push(`route ${e.taskId}: prefer must be local|cloud|auto`)
      continue
    }
    if (isLocalOnlyTask(e.taskId) && e.prefer !== 'local') {
      errors.push(`route ${e.taskId}: local-only task cannot prefer ${e.prefer}`)
      continue
    }
    const entry: TaskRoute = { taskId: e.taskId, prefer: e.prefer }
    let bad = false
    for (const k of ['providerId', 'modelId'] as const) {
      if (e[k] === undefined) continue
      if (typeof e[k] !== 'string' || !MODEL_OR_PROVIDER_ID.test(e[k] as string)) {
        errors.push(`route ${e.taskId}: ${k} invalid`)
        bad = true
      } else entry[k] = e[k] as string
    }
    if (bad) continue
    seen.add(e.taskId)
    table.routes.push(entry)
  }
  for (const t of Array.isArray(src.reviewed) ? src.reviewed : []) {
    if (isRouteTaskId(t) && !isLocalOnlyTask(t) && !table.reviewed.includes(t)) table.reviewed.push(t)
  }
  return { table, errors }
}

export interface ResolveInput {
  taskId: string
  table: RouteTable
  registry: RoutingRegistry
  /** True when the assistant may see protected content: cloud is refused (fail closed). */
  allowsProtected?: boolean
}

/**
 * Resolve where a task runs. Never fails over silently: a missing provider or unsupported
 * capability refuses with a reason. Default (no entry) is local.
 */
export function resolveRoute(input: ResolveInput): RouteDecision {
  const { taskId, table, registry } = input
  if (!isRouteTaskId(taskId)) return { ok: false, code: 'unknown-task', message: `Unknown AI task '${taskId}'.` }
  const route = table.routes.find((r) => r.taskId === taskId)
  const prefer: RoutePrefer = route?.prefer ?? 'local'
  if (prefer === 'local') return { ok: true, target: 'local' }
  if (isLocalOnlyTask(taskId)) {
    return { ok: false, code: 'local-only-task', message: `'${taskId}' runs locally only.` }
  }
  if (input.allowsProtected) {
    return {
      ok: false,
      code: 'protected-content',
      message: 'Cloud is unavailable while the assistant may see protected content.'
    }
  }
  const providerId = route?.providerId
  if (!providerId) {
    // 'auto' with nothing chosen stays local rather than guessing a provider.
    if (prefer === 'auto') return { ok: true, target: 'local' }
    return { ok: false, code: 'no-provider', message: `Choose a provider for '${taskId}' first.` }
  }
  if (!registry.get(providerId)) {
    return { ok: false, code: 'unknown-provider', message: `Unknown provider '${providerId}'.` }
  }
  for (const cap of CAPS_REQUIRED[taskId]) {
    const r = registry.requireCapability(providerId, cap)
    if (!r.ok) return { ok: false, code: 'unsupported-capability', message: r.message }
  }
  return {
    ok: true,
    target: 'cloud',
    providerId,
    modelId: route?.modelId,
    needsReview: !table.reviewed.includes(taskId)
  }
}

/** Return a new table with `taskId` set; refuses a cloud preference for local-only tasks. */
export function setRoute(table: RouteTable, route: TaskRoute): { table: RouteTable; error?: string } {
  const { table: next, errors } = validateRouteTable({ routes: [...table.routes.filter((r) => r.taskId !== route.taskId), route], reviewed: table.reviewed })
  if (errors.length) return { table, error: errors[0] }
  return { table: next }
}

/** Record that the user accepted the cost/privacy review for a task. Local-only tasks never qualify. */
export function acceptReview(table: RouteTable, taskId: RouteTaskId): RouteTable {
  if (isLocalOnlyTask(taskId) || table.reviewed.includes(taskId)) return table
  return { ...table, reviewed: [...table.reviewed, taskId] }
}
