/**
 * Content description of a project (SH-1, reworked by SH-1b). There are no project types: one
 * project holds OPTIONAL video data (the montage fields) and OPTIONAL music data (`Project.music`,
 * an opaque section owned by the DAW releases). `kinds` is only a DERIVED description of what the
 * project actually contains. It is recomputed from content on every load and save, is never read
 * to allow or block a workflow, and an absent field means "video" (every file written before this
 * existed). Files written by SH-1 with a hand-set `kinds` are re-derived, so a stale value cannot stick.
 */
import { musicHasContent } from './music/model'

export type ProjectKind = 'video' | 'music'
export type ProjectKinds = readonly ProjectKind[]

export const DEFAULT_KINDS: ProjectKinds = ['video']

/** The part of a project the description looks at. */
export interface KindSource {
  media?: readonly unknown[]
  audio?: readonly unknown[]
  layerMedia?: readonly unknown[]
  arrangement?: { scenes?: readonly unknown[] }
  music?: unknown
}

/** The opaque music section, if it is a plain object (the only shape stored). */
export function musicSection(raw: unknown): Record<string, unknown> | undefined {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined
}

/**
 * True when the project holds music data: opaque, newer or unreadable data (kept and shown), or a typed section
 * (`shared/music/model.ts`) with a track or marker. An empty default section is not content.
 */
export function hasMusicData(p: Pick<KindSource, 'music'>): boolean {
  return musicHasContent(musicSection(p.music))
}

/** True when the project holds video data: media, soundtrack, layer media or arranged scenes. */
export function hasVideoData(p: KindSource): boolean {
  if (p.media?.length || p.audio?.length || p.layerMedia?.length) return true
  // An empty project still has a blank arrangement; only scenes with a title card or a clip count.
  return !!p.arrangement?.scenes?.some((s) => {
    const sc = s as { card?: unknown; panels?: { clips?: unknown[] }[] }
    return !!sc.card || !!sc.panels?.some((pn) => pn.clips?.length)
  })
}

/**
 * The content description: `['music']` only for music data with no video data, `['video','music']`
 * for both, and undefined (the default, stored as absent) otherwise, including an empty project.
 */
export function deriveKinds(p: KindSource): ProjectKind[] | undefined {
  if (!hasMusicData(p)) return undefined
  return hasVideoData(p) ? ['video', 'music'] : ['music']
}

/** A project with `kinds` recomputed from its content (the default is stored as absent). Pure; other fields are untouched. */
export function withDerivedKinds<T extends KindSource & { kinds?: ProjectKinds }>(p: T): T {
  const { kinds: _old, ...rest } = p
  const k = deriveKinds(p)
  return (k ? { ...rest, kinds: k } : rest) as T
}

/** The description of a project (absent: video). */
export function kindsOf(p: { kinds?: ProjectKinds }): ProjectKinds {
  return p.kinds && p.kinds.length ? p.kinds : DEFAULT_KINDS
}
