/**
 * Command Search (H9): pure fuzzy ranking over the static command table. Only `label`, `category` and `description` of
 * registry descriptors are indexed, so no project, scene, profile, preset, recent-file or window name can appear in results.
 * Help articles (UQ-5) come from the static HELP_TOPICS table and appear in a HELP group when the query matches.
 */
import { commandState, COMMANDS, type CommandContext, type CommandDef } from './commands'
import { formatAccelerator, parseAccelerator, type AccPlatform } from './accelerator'
import { HELP_TOPICS, searchHelp, type HelpTopicId } from './helpTopics'

export interface SearchResult {
  id: string
  label: string
  category: string
  enabled: boolean
  /** Generic reason (from `commandState`) shown dimmed for a disabled command. */
  why?: string
  /** Formatted accelerators for the platform. */
  keys: string[]
  /** Indices in `label` that matched, for highlighting. */
  marks: number[]
}

export type SearchGroup = 'PROJECT' | 'MEDIA' | 'TOOL' | 'SETTING' | 'COMMAND' | 'HELP'
export const SEARCH_GROUP_ORDER: readonly SearchGroup[] = ['PROJECT', 'MEDIA', 'TOOL', 'SETTING', 'COMMAND', 'HELP']

/** Prefix for synthetic help-article result ids (`help.topic.<HelpTopicId>`). */
export const HELP_TOPIC_CMD_PREFIX = 'help.topic.'

export function helpTopicIdFromResult(id: string): HelpTopicId | null {
  if (!id.startsWith(HELP_TOPIC_CMD_PREFIX)) return null
  const topic = id.slice(HELP_TOPIC_CMD_PREFIX.length)
  return HELP_TOPICS.some((t) => t.id === topic) ? (topic as HelpTopicId) : null
}

/** Group shown in the Ctrl K dropdown, derived only from the command's registry category (nothing user-specific is indexed). */
export function groupOfCategory(category: string): SearchGroup {
  switch (category) {
    case 'File':
      return 'PROJECT'
    case 'Media':
      return 'MEDIA'
    case 'Tools':
    case 'AI':
      return 'TOOL'
    case 'Security':
    case 'Window':
    case 'Help':
      return 'SETTING'
    case 'Help article':
      return 'HELP'
    default:
      return 'COMMAND'
  }
}

/**
 * Ranked help articles for Ctrl K (UQ-5). Empty query returns nothing (commands stay first); non-empty uses searchHelp.
 * Ids are static (`help.topic.<id>`); labels/summaries come only from HELP_TOPICS.
 */
export function searchHelpArticles(query: string, limit = 12): SearchResult[] {
  const q = query.trim()
  if (!q) return []
  const out: SearchResult[] = []
  for (const topic of searchHelp(q)) {
    if (out.length >= limit) break
    const label = topic.title
    const hit = fuzzy(q, `${topic.title} ${topic.summary} ${topic.keywords.join(' ')}`)
    out.push({
      id: `${HELP_TOPIC_CMD_PREFIX}${topic.id}`,
      label,
      category: 'Help article',
      enabled: true,
      keys: [],
      marks: hit?.marks.filter((i) => i < label.length) ?? []
    })
  }
  return out
}

/** Splits ranked results into non-empty groups (fixed group order, rank preserved inside each group). */
export function groupResults(results: readonly SearchResult[]): { group: SearchGroup; items: SearchResult[] }[] {
  const out: { group: SearchGroup; items: SearchResult[] }[] = []
  for (const group of SEARCH_GROUP_ORDER) {
    const items = results.filter((r) => groupOfCategory(r.category) === group)
    if (items.length) out.push({ group, items })
  }
  return out
}

/** Subsequence match: score (higher is better) and matched indices, or null. Prefers word starts and runs. */
export function fuzzy(query: string, text: string): { score: number; marks: number[] } | null {
  const q = query.toLowerCase()
  const t = text.toLowerCase()
  if (!q) return { score: 0, marks: [] }
  const exact = t.indexOf(q)
  if (exact >= 0) {
    const marks = Array.from({ length: q.length }, (_, i) => exact + i)
    const wordStart = exact === 0 || /[\s/.-]/.test(t[exact - 1])
    return { score: 100 + (exact === 0 ? 50 : wordStart ? 25 : 0) - exact - (t.length - q.length) / 10, marks }
  }
  const marks: number[] = []
  let score = 0
  let ti = 0
  let prev = -2
  for (const ch of q) {
    if (ch === ' ') continue
    const at = t.indexOf(ch, ti)
    if (at < 0) return null
    marks.push(at)
    score += 1 + (at === prev + 1 ? 3 : 0) + (at === 0 || /[\s/.-]/.test(t[at - 1]) ? 2 : 0)
    prev = at
    ti = at + 1
  }
  return { score: score - marks[marks.length - 1] / 100, marks }
}

/**
 * Ranked results for `query`. Commands that are not visible in `ctx` (hidden by lock, capability or workspace) are never
 * returned; disabled ones are returned with their generic `why`. Command Search itself is excluded from its own list.
 */
export function searchCommands(
  query: string,
  ctx: CommandContext,
  platform: AccPlatform,
  opts: { limit?: number; list?: readonly CommandDef[]; labelOf?: (id: string) => string | undefined } = {}
): SearchResult[] {
  if (ctx.locked) return []
  const limit = opts.limit ?? 40
  const q = query.trim()
  const out: { r: SearchResult; score: number; order: number }[] = []
  let order = 0
  for (const c of opts.list ?? COMMANDS) {
    if (c.id === 'search.open') continue
    const st = commandState(c, ctx)
    if (!st.visible) continue
    const label = opts.labelOf?.(c.id) ?? c.label
    let score = 0
    let marks: number[] = []
    if (q) {
      const l = fuzzy(q, label)
      const cat = fuzzy(q, `${c.category} ${label}`)
      const d = fuzzy(q, c.description)
      if (l) {
        score = 300 + l.score
        marks = l.marks
      } else if (cat) score = 200 + cat.score
      else if (d) score = 100 + d.score
      else continue
    }
    const keys: string[] = []
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      const acc = text === undefined ? null : parseAccelerator(text)
      if (acc) keys.push(formatAccelerator(acc, platform))
    }
    const r: SearchResult = { id: c.id, label, category: c.category, enabled: st.enabled, keys, marks }
    if (st.why) r.why = st.why
    out.push({ r, score: score - (st.enabled ? 0 : 50), order: order++ })
  }
  out.sort((a, b) => b.score - a.score || a.order - b.order)
  return out.slice(0, limit).map((x) => x.r)
}
