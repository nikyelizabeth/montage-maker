/**
 * Media path / URL helpers for interchange. No network: only file: URLs and plain local paths.
 * Optional mediaRoot: refuse paths that escape it (relink report instead).
 */

const WIN_DRIVE = /^[A-Za-z]:/
const UNC = /^\\\\[^\\/]+[\\/]/

/** Decode a percent-encoded path; leave invalid escapes alone. */
function decodePath(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * Turn a file URL or local path into a normalised absolute path, or null when refused
 * (http(s), data:, mmlib:, empty, relative without a root).
 */
export function mediaPathFromRef(raw: string | null | undefined): string | null {
  if (raw == null) return null
  const s = String(raw).trim()
  if (!s || s.length > 4096) return null
  const lower = s.toLowerCase()
  if (lower.startsWith('http:') || lower.startsWith('https:') || lower.startsWith('data:') || lower.startsWith('mmlib:')) {
    return null
  }
  if (lower.startsWith('file:')) {
    // file:///C:/x  |  file://localhost/C:/x  |  file:///home/x
    let rest = s.replace(/^file:\/\//i, '')
    if (/^localhost\//i.test(rest)) rest = rest.slice(rest.indexOf('/') + 1)
    rest = decodePath(rest)
    // Leading slash before a Windows drive: /C:/… or /C|/…
    const drive = /^\/?([A-Za-z]):[\\/]?(.*)$/.exec(rest)
    if (drive) return `${drive[1]!.toUpperCase()}:\\${drive[2]!.replace(/\//g, '\\')}`
    if (rest.startsWith('/')) return rest
    return null
  }
  if (WIN_DRIVE.test(s)) return `${s[0]!.toUpperCase()}:${s.slice(2).replace(/\//g, '\\')}`
  if (UNC.test(s) || s.startsWith('/')) return s
  return null
}

export const NETWORK_NOTE = ' (network path — relink manually)'

/**
 * UNC / network references: \\server\share, //server/share, \\?\UNC\..., file://server/share, file:////server/share.
 * Accessing these from an untrusted file can leak NTLM credentials, so they are never stat'ed or probed.
 */
export function isNetworkPath(ref: string): boolean {
  const s = ref.trim().replace(/\\/g, '/')
  if (s.startsWith('//')) return true
  if (/^file:\/\//i.test(s)) {
    const rest = s.slice(7)
    // file:///C:/x and file:///home/x are local; file://host/x and file:////host/x are network.
    if (rest.startsWith('//')) return true
    if (rest.startsWith('/')) return false
    return !/^localhost\//i.test(rest)
  }
  return false
}

/** True when `path` is under `root` (both absolute). Case-insensitive. */
export function pathUnderRoot(path: string, root: string): boolean {
  const norm = (p: string): string => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
  const r = norm(root)
  const p = norm(path)
  return p === r || p.startsWith(`${r}/`)
}

/**
 * Resolve a media reference for import. Returns the path, or pushes to `missing` and returns null.
 * `exists` when provided marks missing files; `mediaRoot` rejects escapes.
 */
export function resolveMediaRef(
  raw: string | null | undefined,
  missing: string[],
  opts?: { exists?: (p: string) => boolean; mediaRoot?: string }
): string | null {
  const p = mediaPathFromRef(raw)
  if (!p) {
    if (raw && String(raw).trim()) {
      const t = String(raw).trim().slice(0, 500)
      missing.push(isNetworkPath(t) ? `${t}${NETWORK_NOTE}` : t)
    }
    return null
  }
  // Never touch network paths (stat/probe would make Windows authenticate over SMB).
  if (isNetworkPath(p)) {
    missing.push(`${p.slice(0, 500)}${NETWORK_NOTE}`)
    return null
  }
  if (opts?.mediaRoot && !pathUnderRoot(p, opts.mediaRoot)) {
    missing.push(p)
    return null
  }
  if (opts?.exists && !opts.exists(p)) {
    missing.push(p)
    return null
  }
  return p
}

export const fileNameOf = (p: string): string => p.split(/[\\/]/).pop() || p
