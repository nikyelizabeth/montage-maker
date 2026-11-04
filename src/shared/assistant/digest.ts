/**
 * What the assistant may know about a project (AI plan 2.5): counts, scenes with lengths, panel and clip ids,
 * titles and durations. Never a path. Everything the user typed or a file was named (titles, names) is untrusted
 * text: it is cleaned (control characters, the fence delimiter), capped, and appears only inside the fenced data
 * block. Items of protected areas are left out unless the caller says the profile allows them this session.
 */

import type { Project } from '../types'
import { displayTitle } from '../titles'

export const FENCE_OPEN = '<<<DATA'
export const FENCE_CLOSE = 'DATA>>>'

export const MAX_TITLE = 80
export const MAX_SCENES = 40
export const MAX_PANELS = 12
export const MAX_CLIPS = 24
export const MAX_MEDIA = 60
export const MAX_DIGEST_CHARS = 12_000

export interface DigestOptions {
  /**
   * What the Library view says about an asset id: `null` when the snapshot is unavailable or the id is unknown (for example
   * in a locked area). Fails closed: without this callback, or when it returns `null`, the item is left out.
   */
  libraryItem?: (assetId: string) => { protected: boolean } | null
  /** `ai.allowProtected` of the profile and the area unlocked: protected items are then included. */
  allowProtected?: boolean
}

/** Control characters and the fence words removed, whitespace collapsed, length capped. */
export function cleanUntrusted(text: unknown, max = MAX_TITLE): string {
  if (typeof text !== 'string') return ''
  // Control (Cc), format (Cf: zero-width, bidi, BOM) and line/paragraph separators (Zl, Zp).
  let t = text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
  t = t.replace(/<<<|>>>/g, ' ').replace(/DATA/g, 'data')
  t = t.replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}

/** Puts text inside the data block; the content can never contain the delimiter. */
export const fence = (body: string): string => `${FENCE_OPEN}\n${body.split(FENCE_CLOSE).join(' ')}\n${FENCE_CLOSE}`

const sec = (n: number): number => Math.round((Number.isFinite(n) ? n : 0) * 10) / 10

export function buildProjectDigest(project: Project, opts: DigestOptions = {}): string {
  const protectedHidden = (assetId: string | undefined): boolean => {
    if (!assetId) return false
    const f = opts.libraryItem?.(assetId) ?? null
    if (!f) return true // unknown or no snapshot: treat as protected
    return f.protected && !opts.allowProtected
  }
  const byId = new Map(project.media.map((m) => [m.id, m]))
  const lines: string[] = []
  const arr = project.arrangement
  lines.push(`project: ${project.media.length} media, ${project.audio.length} music tracks, ${project.panels.length} panels, ${arr.scenes.length} scenes, ${sec(arr.duration)} s total`)

  const media = project.media.filter((m) => !protectedHidden(m.assetId))
  lines.push(`media (${Math.min(media.length, MAX_MEDIA)} of ${media.length} shown):`)
  for (const m of media.slice(0, MAX_MEDIA)) {
    lines.push(`- id=${cleanUntrusted(m.id, 60)} kind=${m.kind} length=${m.naturalDuration == null ? 'n/a' : `${sec(m.naturalDuration)} s`} title="${cleanUntrusted(displayTitle(m))}"`)
  }

  lines.push('scenes:')
  arr.scenes.slice(0, MAX_SCENES).forEach((s, i) => {
    const label = s.name ? ` name="${cleanUntrusted(s.name)}"` : ''
    lines.push(`- scene ${i + 1} id=${cleanUntrusted(s.id, 60)} length=${sec(s.duration)} s panels=${s.panels.length}${s.card ? ` inserted=${cleanUntrusted(String(s.card.template ?? 'card'), 40)}` : ''}${label}`)
    for (const p of s.panels.slice(0, MAX_PANELS)) {
      lines.push(`  - panel id=${cleanUntrusted(p.id, 60)} length=${sec(p.length)} s clips=${p.clips.length}${p.mirrorOf != null ? ' mirror' : ''}`)
      let shown = 0
      for (const c of p.clips) {
        if (shown >= MAX_CLIPS) break
        const item = c.sourceId ? byId.get(c.sourceId) : undefined
        if (protectedHidden(item?.assetId)) continue
        shown++
        lines.push(`    - clip id=${cleanUntrusted(c.id, 60)} source=${item ? cleanUntrusted(item.id, 60) : 'none'} length=${sec(c.duration)} s title="${cleanUntrusted(displayTitle(item, c))}"`)
      }
    }
  })
  if (arr.scenes.length > MAX_SCENES) lines.push(`(${arr.scenes.length - MAX_SCENES} more scenes not shown)`)

  let body = lines.join('\n')
  if (body.length > MAX_DIGEST_CHARS) body = `${body.slice(0, MAX_DIGEST_CHARS)}\n(digest cut)`
  return fence(body)
}
