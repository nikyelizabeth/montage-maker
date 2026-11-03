/** Help Q&A: the best-matching Help topics for a question, handed to the model as data (AI plan L2). */

import { HELP_TOPICS, type HelpTopic } from '../helpTopics'
import { fence } from './digest'

const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'is', 'are', 'how', 'do', 'does', 'can', 'i', 'my', 'it', 'with', 'what', 'where', 'why', 'me', 'you', 'this', 'that', 'be', 'at', 'by', 'from', 'as', 'make', 'get'])

export const wordsOf = (q: string): string[] => [...new Set(q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)))]

const bodyOf = (t: HelpTopic): string =>
  t.sections.flatMap((s) => [s.heading ?? '', ...(s.text ?? []), ...(s.steps ?? []), ...(s.points ?? [])]).join('\n').toLowerCase()

const INDEX = HELP_TOPICS.map((t) => ({ t, title: t.title.toLowerCase(), keywords: t.keywords.map((k) => k.toLowerCase()), summary: t.summary.toLowerCase(), body: bodyOf(t) }))

/** Keyword-ranked topics: any question word counts (unlike the search box, which needs all); title > keyword > summary > text. Topics with no hit are omitted. */
export function rankHelp(question: string, n = 3): HelpTopic[] {
  const words = wordsOf(question)
  if (!words.length) return []
  const scored: { t: HelpTopic; score: number; order: number }[] = []
  INDEX.forEach((e, order) => {
    let score = 0
    for (const w of words) {
      if (e.title.includes(w)) score += 8
      if (e.keywords.some((k) => k === w || (w.length > 3 && k.startsWith(w)))) score += 5
      if (e.summary.includes(w)) score += 2
      if (e.body.includes(w)) score += 1
    }
    if (score > 0) scored.push({ t: e.t, score, order })
  })
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, n).map((s) => s.t)
}

export const MAX_HELP_CHARS = 5000

/** The topics as one fenced text block (title, summary, headings and steps), capped. Empty string when nothing matches. */
export function helpContext(question: string, n = 3): string {
  const parts = rankHelp(question, n).map((t) => {
    const lines = [`# ${t.title}`, t.summary]
    for (const s of t.sections) {
      if (s.heading) lines.push(`## ${s.heading}`)
      lines.push(...(s.text ?? []), ...(s.steps ?? []).map((x, i) => `${i + 1}. ${x}`), ...(s.points ?? []).map((x) => `- ${x}`))
    }
    return lines.join('\n')
  })
  if (!parts.length) return ''
  const joined = parts.join('\n\n')
  return fence(joined.length > MAX_HELP_CHARS ? `${joined.slice(0, MAX_HELP_CHARS)}\n(cut)` : joined)
}
