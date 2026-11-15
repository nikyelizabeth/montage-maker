/**
 * HD-3 offline Markdown help catalog (REACH-11).
 * Pages are generated from docs/help into offlineHelpPages.generated.ts and ship in the app
 * bundle — no network, no disk reads at runtime, safe for protected profiles.
 */

import { OFFLINE_HELP_PAGES } from './offlineHelpPages.generated'

export interface OfflineHelpPage {
  /** Stable id derived from the docs/help relative path. */
  id: string
  /** Path under docs/help/ using forward slashes (e.g. music/piano-roll.md). */
  path: string
  title: string
  /** One-line summary for lists and Ctrl K. */
  summary: string
  keywords: readonly string[]
  /** Full Markdown body (trusted product docs). */
  body: string
}

export function offlineHelpPages(): readonly OfflineHelpPage[] {
  return OFFLINE_HELP_PAGES
}

export function offlineHelpPage(id: string): OfflineHelpPage | null {
  return OFFLINE_HELP_PAGES.find((p) => p.id === id) ?? null
}

export function offlineHelpPageByPath(path: string): OfflineHelpPage | null {
  const norm = path.replace(/\\/g, '/').replace(/^\.\//, '')
  return OFFLINE_HELP_PAGES.find((p) => p.path === norm || p.path === `${norm}.md`) ?? null
}

/** Ranked offline pages for Help search / Ctrl K. Empty query → all pages (title order). */
export function searchOfflineHelp(query: string): OfflineHelpPage[] {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  const all = [...OFFLINE_HELP_PAGES]
  if (!words.length) {
    return all.sort((a, b) => a.title.localeCompare(b.title))
  }
  const scored: { page: OfflineHelpPage; score: number }[] = []
  for (const page of all) {
    const title = page.title.toLowerCase()
    const summary = page.summary.toLowerCase()
    const keys = page.keywords.join(' ').toLowerCase()
    const path = page.path.toLowerCase()
    const body = page.body.toLowerCase()
    let score = 0
    let ok = true
    for (const w of words) {
      if (title.includes(w)) score += 40
      else if (keys.includes(w)) score += 25
      else if (summary.includes(w)) score += 15
      else if (path.includes(w)) score += 10
      else if (body.includes(w)) score += 2
      else {
        ok = false
        break
      }
    }
    if (ok) scored.push({ page, score })
  }
  scored.sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title))
  return scored.map((s) => s.page)
}
