/**
 * In-renderer notification centre state (UQ-8). Pure upsert/filter live in shared/notifications.ts.
 */
import { useSyncExternalStore } from 'react'
import {
  demoNotifications,
  dndUntilFromNow,
  markAllRead,
  markRead,
  notificationFromJob,
  notificationFromToast,
  notificationFromUpdate,
  type AppNotification,
  type JobNotifyInput,
  type NotificationFilter,
  type UpdateNotifyInput,
  upsertNotifications
} from '../../../shared/notifications'

interface State {
  items: AppNotification[]
  filter: NotificationFilter
  dndUntil: number | null
  open: boolean
}

let state: State = { items: [], filter: 'all', dndUntil: null, open: false }
const listeners = new Set<() => void>()

const emit = (): void => {
  for (const l of listeners) l()
}

const set = (patch: Partial<State>): void => {
  state = { ...state, ...patch }
  emit()
}

export function getNotifications(): State {
  return state
}

export function subscribeNotifications(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useNotificationState(): State {
  return useSyncExternalStore(subscribeNotifications, getNotifications, getNotifications)
}

export function setNotificationsOpen(open: boolean): void {
  set({ open })
}

export function toggleNotificationsOpen(): void {
  set({ open: !state.open })
}

export function setNotificationFilter(filter: NotificationFilter): void {
  set({ filter })
}

export function pushNotification(n: AppNotification): void {
  set({ items: upsertNotifications(state.items, [n]) })
}

export function pushToastNotification(text: string, now = Date.now()): AppNotification {
  const n = notificationFromToast(text, now)
  pushNotification(n)
  return n
}

export function syncJobNotifications(jobs: readonly JobNotifyInput[], now = Date.now()): void {
  const incoming = jobs
    .map((j) => notificationFromJob(j, now))
    .filter((n): n is AppNotification => n !== null)
  if (!incoming.length) return
  set({ items: upsertNotifications(state.items, incoming) })
}

export function syncUpdateNotification(u: UpdateNotifyInput | null, now = Date.now()): void {
  if (!u) return
  const n = notificationFromUpdate(u, now)
  if (!n) return
  set({ items: upsertNotifications(state.items, [n]) })
}

export function markNotificationsRead(): void {
  set({ items: markAllRead(state.items) })
}

export function markNotificationRead(id: string): void {
  set({ items: markRead(state.items, id) })
}

export function enableDoNotDisturb(now = Date.now()): void {
  set({ dndUntil: dndUntilFromNow(now) })
}

export function clearDoNotDisturb(): void {
  set({ dndUntil: null })
}

/** Harness / fidelity: fill the centre with NotifyHelpV1 sample cards when empty. */
export function seedDemoNotifications(now = Date.now()): void {
  if (state.items.length) return
  set({ items: demoNotifications(now) })
}

/** Test helper: replace the whole list. */
export function replaceNotifications(items: AppNotification[]): void {
  set({ items: [...items] })
}
