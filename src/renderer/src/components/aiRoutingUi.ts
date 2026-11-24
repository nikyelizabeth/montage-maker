import {
  ROUTE_TASKS,
  acceptReview,
  emptyRouteTable,
  isLocalOnlyTask,
  setRoute,
  type RoutePrefer,
  type RouteTable,
  type RouteTaskId
} from '../../../shared/assistant/routing'

/** Plain-language names for the routable AI tasks (Preferences > Advanced > AI task routing). */
export const ROUTE_TASK_LABELS: Record<RouteTaskId, string> = {
  'assistant-chat': 'Assistant chat',
  songwriting: 'Songwriting',
  practice: 'Practice',
  continuity: 'Continuity checks',
  'morph-cut': 'Morph cut'
}

export interface RouteRowModel {
  taskId: RouteTaskId
  label: string
  /** Local-only tasks show a "Local only" badge and no controls. */
  localOnly: boolean
  prefer: 'local' | 'cloud'
  providerId: string
  modelId: string
  /** Cost and privacy notice already accepted for this task. */
  reviewed: boolean
}

export function routeRows(table: RouteTable | undefined): RouteRowModel[] {
  const t = table ?? emptyRouteTable()
  return ROUTE_TASKS.map((taskId) => {
    const r = t.routes.find((x) => x.taskId === taskId)
    const localOnly = isLocalOnlyTask(taskId)
    return {
      taskId,
      label: ROUTE_TASK_LABELS[taskId],
      localOnly,
      // 'auto' without a provider resolves local; the UI only offers local and cloud.
      prefer: !localOnly && r?.prefer === 'cloud' ? 'cloud' : 'local',
      providerId: r?.providerId ?? '',
      modelId: r?.modelId ?? '',
      reviewed: t.reviewed.includes(taskId)
    }
  })
}

/**
 * Apply one edit. Changing provider or model resets the cost/privacy review for that task; going back to local
 * keeps provider/model but drops the review too, so the notice is shown again before the next cloud send.
 * Returns the unchanged table plus an error for a local-only task asking for cloud.
 */
export function editRoute(
  table: RouteTable | undefined,
  taskId: RouteTaskId,
  patch: { prefer?: RoutePrefer; providerId?: string; modelId?: string }
): { table: RouteTable; error?: string } {
  const base = table ?? emptyRouteTable()
  const cur = base.routes.find((r) => r.taskId === taskId)
  const next = {
    taskId,
    prefer: patch.prefer ?? cur?.prefer ?? 'local',
    providerId: patch.providerId ?? cur?.providerId,
    modelId: patch.modelId ?? cur?.modelId
  }
  if (!next.providerId) delete next.providerId
  if (!next.modelId) delete next.modelId
  const res = setRoute({ ...base, reviewed: base.reviewed.filter((t) => t !== taskId) }, next)
  return res.error ? { table: base, error: res.error } : res
}

/** Record the person's acceptance of the cost/privacy notice (never for local-only tasks). */
export function markReviewed(table: RouteTable | undefined, taskId: RouteTaskId): RouteTable {
  return acceptReview(table ?? emptyRouteTable(), taskId)
}
