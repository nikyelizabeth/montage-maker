/**
 * Desktop notification quiet-mode policy for Live / program record (LV-7).
 * Pure contract + null-device adapter for CI. Platform adapters live in main
 * (`liveNotifications.ts`) and must warn honestly when the OS API is unavailable.
 * Never names a third-party product brand in user-facing strings.
 */

export type NotificationSuppressPlatform = 'windows' | 'macos' | 'linux' | 'null'

export interface NotificationSuppressResult {
  ok: boolean
  /** Shown when quiet mode could not be applied (or restored). */
  warning?: string
  /** True when a prior OS quiet-mode setting was put back. */
  restoredPrior?: boolean
  platform: NotificationSuppressPlatform
  /** True when this call changed (or would change) OS state. */
  applied?: boolean
}

export interface NotificationSuppressAdapter {
  readonly platform: NotificationSuppressPlatform
  suppress(): Promise<NotificationSuppressResult>
  restore(): Promise<NotificationSuppressResult>
}

export const NOTIFICATION_SUPPRESS_UNAVAILABLE =
  'Desktop notification quiet mode is not available on this system. Live and recording still work; turn off system notifications yourself if you need silence.'

/** CI / dry-run: never claims OS quiet mode; always warns on suppress. */
export function createNullNotificationSuppressAdapter(): NotificationSuppressAdapter {
  let suppressed = false
  return {
    platform: 'null',
    async suppress(): Promise<NotificationSuppressResult> {
      suppressed = true
      return {
        ok: false,
        warning: NOTIFICATION_SUPPRESS_UNAVAILABLE,
        platform: 'null',
        applied: false
      }
    },
    async restore(): Promise<NotificationSuppressResult> {
      const was = suppressed
      suppressed = false
      return {
        ok: true,
        restoredPrior: was,
        platform: 'null',
        applied: false
      }
    }
  }
}

/**
 * In-memory fake for unit tests: suppress succeeds and restore returns the prior flag.
 * Not used in product builds.
 */
export function createMemoryNotificationSuppressAdapter(): NotificationSuppressAdapter {
  let prior = false
  let active = false
  return {
    platform: 'null',
    async suppress(): Promise<NotificationSuppressResult> {
      if (!active) {
        prior = false
        active = true
      }
      return { ok: true, platform: 'null', applied: true }
    },
    async restore(): Promise<NotificationSuppressResult> {
      if (!active) return { ok: true, restoredPrior: false, platform: 'null', applied: false }
      active = false
      return { ok: true, restoredPrior: prior === false, platform: 'null', applied: true }
    }
  }
}
