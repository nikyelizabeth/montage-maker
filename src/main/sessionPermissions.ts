import { session } from 'electron'
import { appPermissionAllowed } from './appPermissions'

/** Deny-by-default permission request/check handlers on the app's session. Call once after `app.whenReady`. */
export function installAppPermissionPolicy(devUrl?: string): void {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(appPermissionAllowed(permission, wc.getURL(), devUrl)))
  ses.setPermissionCheckHandler((wc, permission, origin) => appPermissionAllowed(permission, wc?.getURL() || origin, devUrl))
  ses.setDevicePermissionHandler(() => false)
}
