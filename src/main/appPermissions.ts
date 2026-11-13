import { isAppUrl } from './windows'

/**
 * Permissions the app's own pages may use (default session only; the Browser has its own per-site partitions).
 * Everything else is denied: no notifications, geolocation, MIDI sysex, USB/HID/serial, clipboard read, etc.
 * `media` = camera/microphone preview in Settings; `fullscreen` = player; `clipboard-sanitized-write` = "Copy" buttons.
 */
export const APP_PERMISSIONS: readonly string[] = ['media', 'fullscreen', 'clipboard-sanitized-write']

/** Pure decision: only our own pages (file:// bundle or the dev server) and only the allow-listed names. */
export function appPermissionAllowed(permission: string, requestingUrl: string, devUrl?: string): boolean {
  return APP_PERMISSIONS.includes(permission) && isAppUrl(requestingUrl, devUrl)
}
