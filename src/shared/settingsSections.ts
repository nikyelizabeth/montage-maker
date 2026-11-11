/**
 * Preferences window sections and search (pure, no UI).
 * Every control in the window lives in exactly one section; typing in the search box keeps the
 * sections whose title, description or keywords match every typed word. Display order is always
 * A→Z by localised title (localeCompare, case-insensitive); settings inside a section keep their
 * own logical order in the dialog.
 */
export interface SettingsSection {
  id: string
  title: string
  /** Words a person might type to find a setting inside this section. */
  keywords: string
}

/** Categories in canonical id registry order (not display order). */
export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: 'appearance', title: 'Appearance', keywords: 'theme colour color accent dark light mirage skin preview custom' },
  { id: 'accessibility', title: 'Accessibility', keywords: 'contrast motion reduced scale text size font zoom keyboard focus screen reader' },
  { id: 'startup', title: 'Startup', keywords: 'launch open start home restore last session workspace preferred mode quick advanced fullscreen maximized windowed' },
  { id: 'home', title: 'Home', keywords: 'home project cards hover play preview music video music video' },
  { id: 'browser', title: 'Browser', keywords: 'browser bookmarks preview favicon lock locked private browsing' },
  { id: 'workspace', title: 'Workspace and windows', keywords: 'layout restore default detached windows place automatically toolbar tools reset panels monitor' },
  { id: 'help', title: 'Help and previews', keywords: 'tooltips tips hover preview play delay explanations info' },
  { id: 'projects', title: 'Projects and backups', keywords: 'recent projects clear list automatic backups keep restore' },
  { id: 'security', title: 'Security', keywords: 'lock open projects when the app locks password protected project padlock' },
  { id: 'updates', title: 'Updates', keywords: 'update version check download install release development channel rollback previous build' },
  { id: 'labs', title: 'Labs', keywords: 'labs experimental flags unfinished private-dev development profile risk' },
  { id: 'background', title: 'Background work', keywords: 'close window tray hide hidden jobs exports conversions downloads keep awake sleep locked queue' },
  { id: 'finish', title: 'When a job finishes', keywords: 'notify notification sound open folder library quit sleep countdown then finish done' },
  { id: 'assistant', title: 'Online AI (optional)', keywords: 'online assistant cloud ai optional privacy' }
]

/** Display label for a Preferences category (localised title today). */
export function settingsSectionLabel(section: SettingsSection): string {
  return section.title
}

/** Compare two category labels A→Z, case-insensitive, using the active locale. */
export function compareSettingsSectionLabels(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' })
}

/** All sections sorted A→Z by displayed title. */
export function orderedSettingsSections(): SettingsSection[] {
  return [...SETTINGS_SECTIONS].sort((a, b) => compareSettingsSectionLabels(settingsSectionLabel(a), settingsSectionLabel(b)))
}

/** Ids of the sections that match `query`, in A→Z display order; every word must appear in title or keywords. */
export function matchSettingsSections(query: string): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const matched = !words.length
    ? [...SETTINGS_SECTIONS]
    : SETTINGS_SECTIONS.filter((s) => {
        const hay = `${s.title} ${s.keywords}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
  return matched
    .sort((a, b) => compareSettingsSectionLabels(settingsSectionLabel(a), settingsSectionLabel(b)))
    .map((s) => s.id)
}
