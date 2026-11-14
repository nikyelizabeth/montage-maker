/**
 * Per-site Browser permission memory (SEC item 9): deny by default, remembered allow/deny, revocable.
 * Pure shared contract — main enforces; renderer shows the list in Browser settings / Security › Browser.
 */

export const BROWSER_PERMISSIONS = ['media', 'geolocation', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'midi', 'midiSysex'] as const

export type BrowserPermission = (typeof BROWSER_PERMISSIONS)[number]

/** Permissions the in-app Browser may ever grant (maps Electron permission strings). */
export const PROMPTABLE_PERMISSIONS = new Set<string>([
  'media', // camera + microphone
  'mediaKeySystem',
  'geolocation',
  'notifications',
  'clipboard-read',
  'clipboard-sanitized-write',
  'midi',
  'midiSysex',
  'pointerLock',
  'fullscreen'
])

export type PermissionDecision = 'allow' | 'deny'

/** origin (https://host:port) → permission → decision */
export type SitePermissionMap = Record<string, Partial<Record<string, PermissionDecision>>>

export const SAFE_BROWSING_NOTICE =
  'The in-app Browser has no Safe Browsing phishing or malware protection. Treat unfamiliar sites carefully; downloads of programs and scripts are warned about separately.'

/** Extensions / MIME hints that get an executable/script download warning. */
export const DANGEROUS_DOWNLOAD_EXT = new Set([
  'exe',
  'msi',
  'msp',
  'bat',
  'cmd',
  'com',
  'scr',
  'ps1',
  'psm1',
  'vbs',
  'vbe',
  'js',
  'jse',
  'wsf',
  'wsh',
  'msc',
  'jar',
  'reg',
  'dll',
  'cpl',
  'inf',
  'lnk',
  'hta',
  'msh',
  'msh1',
  'msh2'
])

export function originOfUrl(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    return u.origin.toLowerCase()
  } catch {
    return null
  }
}

export function normalizeSitePermissions(raw: unknown): SitePermissionMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: SitePermissionMap = {}
  for (const [origin, perms] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof origin !== 'string' || origin.length > 200) continue
    const o = originOfUrl(origin.includes('://') ? origin : `https://${origin}`) ?? origin.toLowerCase()
    if (!perms || typeof perms !== 'object' || Array.isArray(perms)) continue
    const row: Partial<Record<string, PermissionDecision>> = {}
    for (const [k, v] of Object.entries(perms as Record<string, unknown>)) {
      if (typeof k !== 'string' || k.length > 40) continue
      if (v === 'allow' || v === 'deny') row[k] = v
    }
    if (Object.keys(row).length) out[o] = row
  }
  return out
}

export function rememberedDecision(map: SitePermissionMap, origin: string, permission: string): PermissionDecision | null {
  const row = map[origin.toLowerCase()]
  if (!row) return null
  const d = row[permission]
  return d === 'allow' || d === 'deny' ? d : null
}

export function setSitePermission(map: SitePermissionMap, origin: string, permission: string, decision: PermissionDecision): SitePermissionMap {
  const o = origin.toLowerCase()
  const prev = map[o] ?? {}
  return { ...map, [o]: { ...prev, [permission]: decision } }
}

export function clearSitePermission(map: SitePermissionMap, origin: string, permission?: string): SitePermissionMap {
  const o = origin.toLowerCase()
  if (!map[o]) return map
  if (!permission) {
    const next = { ...map }
    delete next[o]
    return next
  }
  const row = { ...map[o] }
  delete row[permission]
  if (!Object.keys(row).length) {
    const next = { ...map }
    delete next[o]
    return next
  }
  return { ...map, [o]: row }
}

export function dangerousDownloadName(fileName: string): boolean {
  const base = fileName.split(/[/\\]/).pop() ?? fileName
  const m = /\.([a-z0-9]{1,8})$/i.exec(base)
  if (!m) return false
  return DANGEROUS_DOWNLOAD_EXT.has(m[1]!.toLowerCase())
}
