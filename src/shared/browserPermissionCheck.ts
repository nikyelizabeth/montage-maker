import { PROMPTABLE_PERMISSIONS, originOfUrl, rememberedDecision, type SitePermissionMap } from './browserPermissions'

/**
 * Synchronous permission check (Electron's `setPermissionCheckHandler`): only ever answers true for a remembered
 * 'allow'. Deny when the Browser is locked, the session is Private Browsing, the permission is not one we prompt for,
 * or the origin cannot be parsed.
 */
export function checkSitePermission(args: {
  locked: boolean
  priv: boolean
  permission: string
  requestingOrigin: string
  map: SitePermissionMap | undefined
}): boolean {
  if (args.locked || args.priv) return false
  if (!PROMPTABLE_PERMISSIONS.has(args.permission)) return false
  const origin = originOfUrl(args.requestingOrigin)
  if (!origin) return false
  return rememberedDecision(args.map ?? {}, origin, args.permission) === 'allow'
}
