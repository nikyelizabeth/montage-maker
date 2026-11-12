/**
 * Project names and renaming a saved project file (same folder). Plain string work, so the window
 * and the main process share it; the main process does the file checks and the rename itself.
 *
 * Display and rename fields show the base name only. Known project extensions stay on the file;
 * typing one at the end of a rename is stripped so it is never doubled.
 */

/** File-name suffixes used for Montage project files (longest first for matching). */
export const PROJECT_EXTENSIONS = ['.montage.json', '.json'] as const

/**
 * Suffixes a user may type that mean “the project extension” and must not become part of the base
 * name. Includes bare `.montage` so “Holiday.montage” does not become Holiday.montage.montage.json.
 */
export const TYPED_PROJECT_EXTENSIONS = ['.montage.json', '.montage', '.json'] as const

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const EXT_RE = new RegExp(`(?:${PROJECT_EXTENSIONS.map((e) => escapeRe(e)).join('|')})$`, 'i')
const TYPED_EXT_RE = new RegExp(`(?:${TYPED_PROJECT_EXTENSIONS.map((e) => escapeRe(e)).join('|')})$`, 'i')
const MAX_NAME = 150

/** The base name for display / rename fields: file name without any project extension. */
export const projectNameOf = (file: string): string => (file.split(/[\\/]/).pop() ?? file).replace(EXT_RE, '')

export const isProjectFileName = (file: string): boolean => EXT_RE.test(file)

/** Extension on `file` (one of PROJECT_EXTENSIONS), or `.montage.json` when unknown. */
export function projectExtensionOf(file: string): string {
  const m = (file.split(/[\\/]/).pop() ?? file).match(EXT_RE)
  return m?.[0] || '.montage.json'
}

/**
 * Base name from what the user typed or from a display string: trims and strips a trailing
 * project extension so rename never doubles it.
 */
export function projectBaseName(raw: string): string {
  return raw.trim().replace(TYPED_EXT_RE, '')
}

/** Why a name can't be used for a project file, or null when it can. Extension suffixes are ignored. */
export function projectNameProblem(raw: string): string | null {
  const name = projectBaseName(raw)
  if (!name) return 'Type a name.'
  const bad = name.match(/[<>:"/\\|?*\u0000-\u001f]/)
  if (bad) return `A name can't contain ${/[\u0000-\u001f]/.test(bad[0]) ? 'control characters' : bad[0]} (not allowed: < > : " / \\ | ? *).`
  if (name.endsWith('.')) return "A name can't end with a dot."
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(name)) return `“${name}” is reserved by Windows. Choose another name.`
  if (name.length > MAX_NAME) return `A name can be at most ${MAX_NAME} characters.`
  return null
}

/** The file a saved project gets under a new name: same folder, same kind of extension. */
export function projectFileFor(file: string, name: string): string {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'))
  const dir = cut >= 0 ? file.slice(0, cut + 1) : ''
  return `${dir}${projectBaseName(name)}${projectExtensionOf(file)}`
}

/** Windows paths are compared without regard to case or slash direction. */
export const samePath = (a: string, b: string): boolean => a.replace(/\//g, '\\').toLowerCase() === b.replace(/\//g, '\\').toLowerCase()

/** "Name (2)", "Name (3)"… the first one not taken. */
export function freeProjectName(name: string, taken: (candidate: string) => boolean): string {
  const base = projectBaseName(name).replace(/ \(\d+\)$/, '')
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base} (${n})`
    if (!taken(candidate)) return candidate
  }
  return `${base} (${Date.now()})`
}

export type RenamePlan = { kind: 'same' } | { kind: 'case'; to: string } | { kind: 'move'; to: string } | { kind: 'refused'; error: string; suggestion?: string }

/**
 * What renaming `file` to `name` does. `exists` tells whether a file is already there (the main
 * process asks the disk). A change of letter case only is a rename of the same file.
 */
export function planRename(file: string, name: string, exists: (file: string) => boolean): RenamePlan {
  const problem = projectNameProblem(name)
  if (problem) return { kind: 'refused', error: problem }
  const base = projectBaseName(name)
  const to = projectFileFor(file, base)
  if (to === file) return { kind: 'same' }
  if (samePath(to, file)) return { kind: 'case', to }
  if (!exists(to)) return { kind: 'move', to }
  const suggestion = freeProjectName(base, (n) => exists(projectFileFor(file, n)))
  return { kind: 'refused', error: `A project called “${base}” is already in that folder.`, suggestion }
}

/** The recent list after a rename: the old entry becomes the new one, in the same place. */
export function renamedRecent(recent: string[], from: string, to: string): string[] {
  const out: string[] = []
  for (const f of recent) {
    const next = samePath(f, from) ? to : f
    if (!out.some((x) => samePath(x, next))) out.push(next)
  }
  return out
}
