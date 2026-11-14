import { useEffect, useRef } from 'react'
import {
  canMarkAllRead,
  dndActive,
  filterNotifications,
  NOTIFICATION_FILTERS,
  notificationPanelTop,
  relativeAge,
  unreadCount,
  type AppNotification,
  type NotificationAction,
  type NotificationActionId,
  type NotificationFilter
} from '../../../shared/notifications'
import { runCommand } from '../store/commands'
import { useAppOverlay } from '../store/appOverlay'
import { Button, IconButton } from '../ui/Button'
import {
  clearDoNotDisturb,
  enableDoNotDisturb,
  markNotificationRead,
  markNotificationsRead,
  setNotificationFilter,
  useNotificationState
} from '../store/notifications'

export interface NotificationHandlers {
  onAction: (n: AppNotification, action: NotificationActionId) => void
  onClose: () => void
}

/**
 * UQ-8 notification centre (NotifyHelpV1): side panel over any studio.
 * Taskbar-safe: fixed inside the window; Esc closes. Filters All / Exports / Agents / Updates.
 */
export function NotificationCentre({ onAction, onClose }: NotificationHandlers): React.JSX.Element {
  const { items, filter, dndUntil } = useNotificationState()
  const panel = useRef<HTMLElement>(null)
  const now = Date.now()
  const shown = filterNotifications(items, filter)
  const unread = unreadCount(items)
  const dndOn = dndActive(now, dndUntil)
  useAppOverlay()

  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
  }, [])

  // The Home bar and studio bars differ in height, so the panel (and Help beside it) start just
  // under the measured bar: the bell, its badge and Help stay visible and clickable.
  useEffect(() => {
    const root = document.documentElement
    const bar = document.querySelector<HTMLElement>('.header')
    const place = (): void => {
      const top = notificationPanelTop(bar?.getBoundingClientRect().bottom ?? null)
      root.style.setProperty('--notification-top', `${top}px`)
    }
    place()
    const ro = typeof ResizeObserver !== 'undefined' && bar ? new ResizeObserver(place) : null
    if (ro && bar) ro.observe(bar)
    window.addEventListener('resize', place)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', place)
      root.style.removeProperty('--notification-top')
    }
  }, [])

  return (
    <aside
      ref={panel}
      className="notification-centre"
      role="complementary"
      aria-label="Notifications"
      data-testid="notification-centre"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
      }}
    >
      <header className="notification-centre-head">
        <h2>Notifications</h2>
        {unread > 0 ? (
          <span className="notification-centre-unread" data-testid="notification-unread-label">
            {unread} unread
          </span>
        ) : null}
        <span className="spacer" />
        <IconButton label="Close Notifications" title="Close Notifications (Esc)" onClick={onClose}>
          ✕
        </IconButton>
      </header>
      <div className="notification-filters" role="tablist" aria-label="Notification filters">
        {NOTIFICATION_FILTERS.map((f) => (
          <Button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            className={filter === f.id ? 'active' : undefined}
            data-testid={`notification-filter-${f.id}`}
            onClick={() => setNotificationFilter(f.id)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      <div className="notification-list" data-testid="notification-list">
        {shown.length === 0 ? (
          <p className="muted notification-empty" data-testid="notification-empty">
            {emptyCopy(filter)}
          </p>
        ) : (
          shown.map((n) => (
            <NotificationCard
              key={n.id}
              n={n}
              now={now}
              onAction={(a) => {
                markNotificationRead(n.id)
                onAction(n, a.id)
              }}
            />
          ))
        )}
      </div>
      <footer className="notification-centre-foot">
        <Button data-testid="notification-mark-all" onClick={() => markNotificationsRead()} disabled={!canMarkAllRead(items)}>
          Mark all read
        </Button>
        <Button
          data-testid="notification-dnd"
          selected={dndOn}
          title={dndOn ? 'Turn off Do not disturb' : 'Hide toasts for 1 hour (items still land here)'}
          onClick={() => (dndOn ? clearDoNotDisturb() : enableDoNotDisturb())}
        >
          {dndOn ? 'Do not disturb · on' : 'Do not disturb · 1 h'}
        </Button>
      </footer>
    </aside>
  )
}

function emptyCopy(filter: NotificationFilter): string {
  if (filter === 'exports') return 'No export notifications yet.'
  if (filter === 'agents') return 'No agent notifications yet.'
  if (filter === 'updates') return 'No update notifications yet.'
  return 'Nothing here yet. Finished exports, updates and warnings appear here.'
}

function NotificationCard({
  n,
  now,
  onAction
}: {
  n: AppNotification
  now: number
  onAction: (a: NotificationAction) => void
}): React.JSX.Element {
  return (
    <article
      className={`notification-card tone-${n.tone}${n.read ? ' read' : ''}`}
      data-testid="notification-card"
      data-kind={n.kind}
      data-tone={n.tone}
      data-read={n.read ? '1' : '0'}
    >
      <span className="notification-dot" aria-hidden />
      <div className="notification-card-body">
        <div className="notification-card-top">
          <strong>{n.title}</strong>
          <span className="notification-age muted">{relativeAge(n.createdAt, now)}</span>
        </div>
        <p className="notification-card-text muted">{n.body}</p>
        {n.actions.length > 0 ? (
          <div className="notification-card-actions">
            {n.actions.map((a) => (
              <Button
                key={a.id}
                kind={a.primary ? 'primary' : 'secondary'}
                className={a.primary ? 'primary' : undefined}
                data-testid={`notification-action-${a.id}`}
                onClick={() => onAction(a)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  )
}

/** Bell control for the top bar: badge = unread count; opens via command registry. */
export function NotificationBellButton(): React.JSX.Element {
  const { items, open } = useNotificationState()
  const unread = unreadCount(items)
  return (
    <Button
      className="notification-bell-btn"
      data-testid="topbar-notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      aria-pressed={open}
      title="Notifications"
      selected={open}
      onClick={() => void runCommand('notifications.open')}
    >
      <span className="notification-bell-icon" aria-hidden>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6.5a4 4 0 0 1 8 0c0 3.5 1.5 4.5 1.5 4.5H2.5S4 10 4 6.5z" />
          <path d="M6.5 13a1.5 1.5 0 0 0 3 0" />
        </svg>
      </span>
      {unread > 0 ? (
        <span className="notification-bell-badge" data-testid="notification-badge">
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </Button>
  )
}
