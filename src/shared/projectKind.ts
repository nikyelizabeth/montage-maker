/**
 * Project kind (SH-1): which kinds of work a project container holds. A capability of the shared
 * project file, not a second format. Absent means `['video']`, so every file written before this
 * existed loads, behaves and saves exactly as before; the field is written only when it is not the
 * default (a Music or Combined project, which need the DAW engine release).
 */
export type ProjectKind = 'video' | 'music'
export type ProjectKinds = readonly ProjectKind[]

export const DEFAULT_KINDS: ProjectKinds = ['video']
const KNOWN: readonly string[] = ['video', 'music']

/** The kinds a raw `kinds` value names: known ones only, in order `video`, `music`, no repeats; undefined when it says nothing usable or just the default. */
export function parseKinds(raw: unknown): ProjectKind[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const has = (k: string): boolean => raw.includes(k) && KNOWN.includes(k)
  const out: ProjectKind[] = []
  if (has('video')) out.push('video')
  if (has('music')) out.push('music')
  if (out.length === 0) return undefined
  return isDefaultKinds(out) ? undefined : out
}

export function isDefaultKinds(k: ProjectKinds | undefined): boolean {
  return !k || (k.length === 1 && k[0] === 'video')
}

/** The kinds of a project (absent: video). */
export function kindsOf(p: { kinds?: ProjectKinds }): ProjectKinds {
  return p.kinds && p.kinds.length ? p.kinds : DEFAULT_KINDS
}

export const isVideoProject = (p: { kinds?: ProjectKinds }): boolean => kindsOf(p).includes('video')
export const isMusicProject = (p: { kinds?: ProjectKinds }): boolean => kindsOf(p).includes('music')

/** The project with its kinds changed on purpose; the default is stored as "absent". */
export function withKinds<T extends { kinds?: ProjectKinds }>(p: T, kinds: ProjectKinds): T {
  const { kinds: _old, ...rest } = p
  const k = parseKinds(kinds)
  return (k ? { ...rest, kinds: k } : rest) as T
}
