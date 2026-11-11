/**
 * First-use tip cards (UQ-5): one dismissable tip per tool id, resettable from Preferences.
 * Pure: no Electron or React.
 */

export interface FirstUseTip {
  /** Stable id stored when dismissed (never rename lightly). */
  id: string
  /** Short title on the tip card. */
  title: string
  /** One or two sentences of guidance. */
  body: string
  /** Selector for the control the tip points at (first visible match). */
  target: string
  /** Workspace / studio where the tip may appear. */
  where: 'montage' | 'library' | 'convert' | 'split' | 'jobs' | 'browser' | 'music' | 'any'
}

export interface FirstUsePrefs {
  /** Tip ids the user has dismissed (or reset clears this). */
  dismissed: string[]
}

export const FIRST_USE_TIPS: readonly FirstUseTip[] = [
  {
    id: 'timeline-split',
    title: 'Split at the playhead',
    body: 'Select a clip and press S (or Split) to cut at the playhead. Nothing is deleted until you Remove.',
    target: '[data-testid="timeline-split"], [aria-label="Split"], button[title*="Split"]',
    where: 'montage'
  },
  {
    id: 'command-search',
    title: 'Search everything',
    body: 'Press Ctrl+K to find any command, setting or help article. Help results appear in a HELP group.',
    target: '[data-testid="topbar-search"]',
    where: 'montage'
  },
  {
    id: 'library-import',
    title: 'Import into the Library',
    body: 'Import files or a folder to keep media for every project. Protected folders stay encrypted.',
    target: '[data-testid="library-import"], button[title*="Import files"]',
    where: 'library'
  },
  {
    id: 'music-arm',
    title: 'Arm a track to record',
    body: 'Press R or the arm button on a track, then Space to start. Takes stack into lanes you can comp later.',
    target: '[data-testid="music-arm"], button[title*="Arm"], .track-arm',
    where: 'music'
  }
]

export const DEFAULT_FIRST_USE: FirstUsePrefs = { dismissed: [] }

/** Clean saved first-use prefs; unknown ids are kept so a later tip can still stay dismissed. */
export function cleanFirstUse(v: unknown): FirstUsePrefs | undefined {
  if (!v || typeof v !== 'object') return undefined
  const raw = (v as { dismissed?: unknown }).dismissed
  if (!Array.isArray(raw)) return undefined
  const dismissed = raw.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length < 80)
  return { dismissed: [...new Set(dismissed)].slice(0, 200) }
}

export function isTipDismissed(prefs: FirstUsePrefs | undefined, id: string): boolean {
  return !!prefs?.dismissed.includes(id)
}

export function dismissTip(prefs: FirstUsePrefs | undefined, id: string): FirstUsePrefs {
  const dismissed = [...(prefs?.dismissed ?? [])]
  if (!dismissed.includes(id)) dismissed.push(id)
  return { dismissed }
}

export function resetFirstUseTips(): FirstUsePrefs {
  return { dismissed: [] }
}

/** Next undismissed tip for this workspace whose target may exist (caller checks DOM). */
export function nextTipFor(
  where: FirstUseTip['where'],
  prefs: FirstUsePrefs | undefined
): FirstUseTip | null {
  for (const tip of FIRST_USE_TIPS) {
    if (tip.where !== 'any' && tip.where !== where) continue
    if (isTipDismissed(prefs, tip.id)) continue
    return tip
  }
  return null
}

export function tipById(id: string): FirstUseTip | undefined {
  return FIRST_USE_TIPS.find((t) => t.id === id)
}
