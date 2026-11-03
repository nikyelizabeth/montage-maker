// Model manifest (AI plan 2.3): every downloadable model/runtime file is listed here with size and SHA-256.
// The hash is the trust anchor; the host rules only narrow where a download may come from.

export type ModelRole = 'embed' | 'llm' | 'llm-runtime'

export interface ModelFile {
  /** File name inside the model's folder: no separators, no "..". */
  name: string
  /** https URL on huggingface.co (40-hex commit) or github.com (release tag). */
  url: string
  size: number
  /** 64 lower-case hex, or '' while unpinned (refused outside a MM_MODEL_PIN=1 developer run). */
  sha256: string
}

export interface ModelEntry {
  id: string
  role: ModelRole
  files: ModelFile[]
  licence: string
  licenceUrl: string
  revision: string
}

/** Entries are added by the tasks that first download the real files (E1, L1a/L1b); pins are copied in from planning/app/pins. */
export const MODELS: readonly ModelEntry[] = []

export const MAX_MODEL_FILE_BYTES = 8 * 1024 ** 3
export const MAX_REDIRECTS = 5

const START_HOSTS = new Set(['huggingface.co', 'github.com'])
const REDIRECT_HOSTS = new Set(['huggingface.co', 'github.com', 'objects.githubusercontent.com'])

/** Whether a URL may be fetched at hop 0 (the manifest URL) or after a redirect. https only; exact hosts; `*.hf.co` after a redirect. */
export function isAllowedModelUrl(url: URL, hop: number): boolean {
  if (url.protocol !== 'https:' || url.username || url.password) return false
  if (url.port && url.port !== '443') return false
  const host = url.hostname.toLowerCase()
  if (hop === 0) return START_HOSTS.has(host)
  return REDIRECT_HOSTS.has(host) || (host.endsWith('.hf.co') && host.length > '.hf.co'.length)
}

/** Only commit-pinned Hugging Face URLs and GitHub release-tag URLs can be pinned (plan 2.3 rule a). */
export function isPinnableUrl(raw: string): boolean {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return false
  }
  if (!isAllowedModelUrl(u, 0)) return false
  if (u.hostname === 'huggingface.co') return /^\/[^/]+\/[^/]+\/resolve\/[0-9a-f]{40}\/[^/].*$/.test(u.pathname)
  return /^\/[^/]+\/[^/]+\/releases\/download\/[^/]+\/[^/]+$/.test(u.pathname)
}

export const isSafeFileName = (n: unknown): n is string =>
  typeof n === 'string' && n.length > 0 && n.length <= 200 && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(n) && !n.includes('..') && !/\.part$/i.test(n)

const SHA = /^[0-9a-f]{64}$/
const ROLES = new Set<string>(['embed', 'llm', 'llm-runtime'])

/** Returns a list of problems (empty = valid). Unpinned (empty sha256) entries are valid here; see `unpinnedFiles`. */
export function validateManifest(entries: readonly ModelEntry[]): string[] {
  const errs: string[] = []
  const ids = new Set<string>()
  for (const e of entries) {
    const at = `model "${String(e?.id)}"`
    if (typeof e?.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(e.id)) errs.push(`${at}: bad id`)
    else if (ids.has(e.id)) errs.push(`${at}: duplicate id`)
    else ids.add(e.id)
    if (!ROLES.has(e?.role)) errs.push(`${at}: bad role`)
    if (typeof e?.licence !== 'string' || !e.licence) errs.push(`${at}: missing licence`)
    if (typeof e?.revision !== 'string' || !e.revision) errs.push(`${at}: missing revision`)
    try {
      if (new URL(e.licenceUrl).protocol !== 'https:') errs.push(`${at}: licenceUrl must be https`)
    } catch {
      errs.push(`${at}: bad licenceUrl`)
    }
    if (!Array.isArray(e?.files) || e.files.length === 0) {
      errs.push(`${at}: no files`)
      continue
    }
    const names = new Set<string>()
    for (const f of e.files) {
      const fa = `${at} file "${String(f?.name)}"`
      if (!isSafeFileName(f?.name)) errs.push(`${fa}: unsafe name`)
      else if (names.has(f.name.toLowerCase())) errs.push(`${fa}: duplicate name`)
      else names.add(f.name.toLowerCase())
      if (!Number.isInteger(f?.size) || f.size < 0 || f.size > MAX_MODEL_FILE_BYTES) errs.push(`${fa}: bad size`)
      if (typeof f?.sha256 !== 'string' || (f.sha256 !== '' && !SHA.test(f.sha256))) errs.push(`${fa}: bad sha256`)
      let ok = false
      try {
        ok = isAllowedModelUrl(new URL(f.url), 0)
      } catch {
        /* bad url */
      }
      if (!ok) errs.push(`${fa}: url not on an allowed host or not https`)
    }
  }
  return errs
}

/** Files with no pinned hash. Release prep asserts this is empty for the shipped MODELS. */
export const unpinnedFiles = (entries: readonly ModelEntry[]): string[] =>
  entries.flatMap((e) => e.files.filter((f) => !f.sha256 || !f.size).map((f) => `${e.id}/${f.name}`))
