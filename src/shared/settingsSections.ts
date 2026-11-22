/**
 * Settings window sections, search and reachability catalog (pure, no UI).
 * Nav order matches designs/concept/SettingsV1.png (fixed left rail, not A→Z).
 * Every control in the window lives in exactly one section; search keeps sections
 * whose title, description, control labels or keywords match every typed word.
 */

export interface SettingsSection {
  id: string
  title: string
  /** One-line summary under the section title in the content pane. */
  summary: string
  /** Words a person might type to find a setting inside this section. */
  keywords: string
  /**
   * When true, the nav row is shown only if Lighting studio exists.
   * Until then the hardware wizard still mentions DMX as “later”.
   */
  requiresLighting?: boolean
}

/** One reachable setting/control for the inventory test and search. */
export interface SettingsControl {
  id: string
  label: string
  sectionId: string
  keywords: string
  /** Expected `data-setting` attribute in the Settings UI (or linked panel). */
  dataSetting: string
}

/** Board order (SettingsV1 left rail). */
export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    id: 'general',
    title: 'General',
    summary: 'Startup, Home, workspace, jobs and everyday app behaviour',
    keywords:
      'general startup launch home restore session workspace quick advanced fullscreen maximized windowed recent projects backups autosave tooltip tips hover preview browser bookmarks tray background jobs finish notify sleep quit'
  },
  {
    id: 'appearance',
    title: 'Appearance',
    summary: 'Theme, accent, DAW look, motion and UI scale',
    keywords: 'appearance theme colour color accent dark light mirage skin preview custom accessibility contrast motion reduced scale text size font zoom keyboard focus screen reader'
  },
  {
    id: 'audio-midi',
    title: 'Audio & MIDI',
    summary: 'Changes apply right away. Your interface and buffer are remembered per profile.',
    keywords: 'audio midi interface device sample rate buffer asio wasapi tone meter input output monitoring latency controller learn mapping'
  },
  {
    id: 'video-gpu',
    title: 'Video & GPU',
    summary: 'Encoders, preview quality and what this computer can run',
    keywords: 'video gpu graphics encoder hardware benchmark performance quality preview render nvidia amd intel vulkan'
  },
  {
    id: 'lighting-dmx',
    title: 'Lighting & DMX',
    summary: 'Shown once Lighting studio is installed',
    keywords: 'lighting dmx artnet sacn fixture interface',
    requiresLighting: true
  },
  {
    id: 'cameras',
    title: 'Cameras & capture',
    summary: 'Pick and preview webcams and capture cards available on this computer',
    keywords: 'camera webcam capture card preview mediaDevices videoinput'
  },
  {
    id: 'storage',
    title: 'Storage & cache',
    summary: 'What the app keeps on disk and how to clear it',
    keywords: 'storage cache disk clear backups library models temp work'
  },
  {
    id: 'maintenance',
    title: 'Maintenance',
    summary: 'Health summary and safe cleanup (confirm before any delete)',
    keywords: 'maintenance health repair clear cache temp prune prepared clips proxies thumbnails maint check diagnostics'
  },
  {
    id: 'shortcuts',
    title: 'Shortcuts',
    summary: 'Keyboard shortcuts, presets, import and export',
    keywords: 'shortcuts keyboard keymap hotkey accelerator binding preset conflict'
  },
  {
    id: 'privacy-security',
    title: 'Privacy & security',
    summary: 'App lock, protected projects and browser privacy',
    keywords: 'privacy security lock password protected padlock encryption decoy activity browser private'
  },
  {
    id: 'profiles',
    title: 'Profiles',
    summary: 'Accounts on this computer, hidden profiles and privacy days',
    keywords: 'profiles accounts username admin hide hidden privacy days rename remove'
  },
  {
    id: 'updates',
    title: 'Updates',
    summary: 'Checks, downloads, install on close and channel',
    keywords: 'update version check download install release development channel rollback previous build'
  },
  {
    id: 'advanced',
    title: 'Advanced',
    summary: 'Labs flags and optional online AI',
    keywords: 'advanced labs experimental flags unfinished private-dev development profile risk online assistant cloud ai optional captions speech whisper transcript'
  }
]

/**
 * Old Preferences category ids → SettingsV1 section (jump-to-setting compatibility).
 * Search and nav use the new ids only.
 */
export const LEGACY_SETTINGS_SECTION_ALIASES: Readonly<Record<string, string>> = {
  accessibility: 'appearance',
  startup: 'general',
  home: 'general',
  browser: 'general',
  workspace: 'general',
  help: 'general',
  projects: 'general',
  background: 'general',
  finish: 'general',
  security: 'privacy-security',
  labs: 'advanced',
  assistant: 'advanced'
}

/** Resolve a section id from a jump (new or legacy). */
export function resolveSettingsSectionId(id: string): string {
  if (SETTINGS_SECTIONS.some((s) => s.id === id)) return id
  return LEGACY_SETTINGS_SECTION_ALIASES[id] ?? id
}

/**
 * Inventory of every setting control that must stay reachable from Settings.
 * `dataSetting` is stamped on the control (or on the section opener that reveals it).
 */
export const SETTINGS_CONTROLS: readonly SettingsControl[] = [
  // General — startup / window
  { id: 'launch-mode', label: 'When the app opens', sectionId: 'general', keywords: 'launch restore home workspace', dataSetting: 'launch-mode' },
  { id: 'launch-workspace', label: 'Preferred workspace', sectionId: 'general', keywords: 'preferred workspace music library', dataSetting: 'launch-workspace' },
  { id: 'start-mode', label: 'Open Video Studio in', sectionId: 'general', keywords: 'quick advanced video studio mode', dataSetting: 'start-mode' },
  { id: 'startup-pref', label: 'When Montage Mirage starts', sectionId: 'general', keywords: 'fullscreen maximized windowed', dataSetting: 'startup-pref' },
  { id: 'restore-fullscreen', label: 'Restore fullscreen on start', sectionId: 'general', keywords: 'restore fullscreen', dataSetting: 'restore-fullscreen-pref' },
  // General — home / help / browser
  { id: 'home-hover-preview', label: 'Hover play on project cards', sectionId: 'general', keywords: 'home hover play preview', dataSetting: 'home-hover-preview' },
  { id: 'tooltips', label: 'Tooltips', sectionId: 'general', keywords: 'tooltips tips delay', dataSetting: 'tooltips' },
  { id: 'reset-first-use-tips', label: 'Reset first-use tips', sectionId: 'general', keywords: 'first-use tips reset', dataSetting: 'reset-first-use-tips' },
  { id: 'hover-preview', label: 'Hover previews', sectionId: 'general', keywords: 'hover preview card gif video', dataSetting: 'hover-preview' },
  { id: 'browser-previews-locked', label: 'Show previews while the browser is locked', sectionId: 'general', keywords: 'browser locked previews favicon', dataSetting: 'browser-previews-while-locked-pref' },
  // General — projects
  { id: 'clear-recent', label: 'Clear recent projects', sectionId: 'general', keywords: 'recent projects clear', dataSetting: 'clear-recent' },
  { id: 'backup-keep', label: 'Automatic backups to keep', sectionId: 'general', keywords: 'backups keep', dataSetting: 'backup-keep' },
  { id: 'autosave-seconds', label: 'Autosave every (seconds)', sectionId: 'general', keywords: 'autosave seconds', dataSetting: 'autosave-seconds' },
  // General — workspace
  { id: 'restore-layout', label: 'Restore default layout', sectionId: 'general', keywords: 'workspace layout restore', dataSetting: 'restore-layout' },
  { id: 'autoplace', label: 'Place detached windows automatically', sectionId: 'general', keywords: 'autoplace detached windows', dataSetting: 'autoplace-pref' },
  { id: 'toolbar-prefs', label: 'Montage toolbar tools', sectionId: 'general', keywords: 'toolbar tools montage', dataSetting: 'toolbar-prefs' },
  // General — background / finish
  { id: 'close-behavior', label: 'Closing the window while jobs run', sectionId: 'general', keywords: 'close tray background quit', dataSetting: 'close-behavior' },
  { id: 'hidden-job-types', label: 'May keep running while the app is hidden', sectionId: 'general', keywords: 'hidden jobs types', dataSetting: 'hidden-job-types' },
  { id: 'restore-when-done', label: 'Show the app again when the work ends', sectionId: 'general', keywords: 'restore when done', dataSetting: 'restore-when-done' },
  { id: 'keep-awake', label: 'Keep the computer awake while jobs run', sectionId: 'general', keywords: 'keep awake sleep', dataSetting: 'keep-awake' },
  { id: 'queue-while-locked', label: 'Queue while the app is locked', sectionId: 'general', keywords: 'queue locked', dataSetting: 'queue-while-locked' },
  { id: 'finish-actions', label: 'When a job finishes', sectionId: 'general', keywords: 'notify sound open folder library quit sleep', dataSetting: 'finish-actions' },
  { id: 'countdown', label: 'Countdown before quit or sleep', sectionId: 'general', keywords: 'countdown quit sleep', dataSetting: 'finish-countdown' },
  // Appearance
  { id: 'appearance-panel', label: 'Theme and accent', sectionId: 'appearance', keywords: 'theme accent mirage', dataSetting: 'appearance-panel' },
  { id: 'accessibility-panel', label: 'Accessibility', sectionId: 'appearance', keywords: 'accessibility scale contrast motion', dataSetting: 'accessibility-panel' },
  // Audio & MIDI
  { id: 'audio-device-setup', label: 'Audio device setup', sectionId: 'audio-midi', keywords: 'audio device sample rate buffer tone', dataSetting: 'audio-device-setup' },
  { id: 'processing-threads', label: 'Processing threads', sectionId: 'audio-midi', keywords: 'multicore cpu cores threads performance workers', dataSetting: 'processing-threads' },
  { id: 'sampler-memory', label: 'Sampler memory', sectionId: 'audio-midi', keywords: 'sampler memory ram disk streaming long samples budget', dataSetting: 'sampler-memory' },
  { id: 'midi-setup', label: 'MIDI controllers', sectionId: 'audio-midi', keywords: 'midi controllers learn', dataSetting: 'midi-setup' },
  { id: 'timecode-sync', label: 'Timecode sync', sectionId: 'audio-midi', keywords: 'timecode sync ltc mtc smpte chase follow leader machine link offset', dataSetting: 'timecode-sync' },
  // Video & GPU
  { id: 'video-gpu-open', label: 'Open Video & GPU details', sectionId: 'video-gpu', keywords: 'performance hardware benchmark', dataSetting: 'video-gpu-open' },
  // Cameras
  { id: 'camera-list', label: 'Camera list', sectionId: 'cameras', keywords: 'camera list preview', dataSetting: 'camera-list' },
  // Storage
  { id: 'storage-panel', label: 'Storage and cache', sectionId: 'storage', keywords: 'storage cache clear', dataSetting: 'storage-panel' },
  // Maintenance
  {
    id: 'maintenance-panel',
    label: 'Maintenance centre',
    sectionId: 'maintenance',
    keywords: 'maintenance health repair cache temp',
    dataSetting: 'maintenance-panel'
  },
  // Shortcuts
  { id: 'shortcuts-open', label: 'Keyboard shortcuts editor', sectionId: 'shortcuts', keywords: 'shortcuts keymap', dataSetting: 'shortcuts-open' },
  // Privacy & security
  { id: 'lock-open-projects', label: 'Lock open projects when the app locks', sectionId: 'privacy-security', keywords: 'lock open projects', dataSetting: 'lock-open-projects-when-app-locks-pref' },
  { id: 'security-open', label: 'Security settings', sectionId: 'privacy-security', keywords: 'security dialog encryption', dataSetting: 'security-open' },
  // Profiles
  { id: 'profiles-open', label: 'Profile manager', sectionId: 'profiles', keywords: 'profiles manage', dataSetting: 'profiles-open' },
  // Updates / Advanced
  { id: 'updates-panel', label: 'Update settings', sectionId: 'updates', keywords: 'updates channel', dataSetting: 'updates-panel' },
  { id: 'labs-panel', label: 'Labs', sectionId: 'advanced', keywords: 'labs flags', dataSetting: 'labs-panel' },
  { id: 'assistant-panel', label: 'Online AI', sectionId: 'advanced', keywords: 'online assistant cloud', dataSetting: 'assistant-panel' },
  { id: 'captions-panel', label: 'Captions', sectionId: 'advanced', keywords: 'captions speech whisper transcript auto', dataSetting: 'captions-panel' },
  // Wizard
  { id: 'run-setup-wizard', label: 'Run setup wizard', sectionId: 'audio-midi', keywords: 'hardware setup wizard', dataSetting: 'run-setup-wizard' }
]

/** Display label for a Settings category. */
export function settingsSectionLabel(section: SettingsSection): string {
  return section.title
}

/** Compare two category labels A→Z, case-insensitive (kept for callers that sort labels). */
export function compareSettingsSectionLabels(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' })
}

/** All sections in board (nav) order. */
export function orderedSettingsSections(): SettingsSection[] {
  return [...SETTINGS_SECTIONS]
}

/** Sections visible in the nav (`requiresLighting` filtered by caller when Lighting is absent). */
export function visibleSettingsSections(opts: { lightingAvailable: boolean }): SettingsSection[] {
  return SETTINGS_SECTIONS.filter((s) => !s.requiresLighting || opts.lightingAvailable)
}

function sectionHaystack(s: SettingsSection): string {
  const controls = SETTINGS_CONTROLS.filter((c) => c.sectionId === s.id)
    .map((c) => `${c.label} ${c.keywords}`)
    .join(' ')
  return `${s.title} ${s.summary} ${s.keywords} ${controls}`.toLowerCase()
}

/** Ids of sections that match `query`, in board order; every word must appear in the haystack. */
export function matchSettingsSections(query: string, opts: { lightingAvailable?: boolean } = {}): string[] {
  const lightingAvailable = opts.lightingAvailable ?? false
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const pool = visibleSettingsSections({ lightingAvailable })
  const matched = !words.length
    ? pool
    : pool.filter((s) => {
        const hay = sectionHaystack(s)
        return words.every((w) => hay.includes(w))
      })
  return matched.map((s) => s.id)
}

/** Controls whose label/keywords match every word of `query` (empty query → all). */
export function matchSettingsControls(query: string): SettingsControl[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...SETTINGS_CONTROLS]
  return SETTINGS_CONTROLS.filter((c) => {
    const hay = `${c.label} ${c.keywords} ${c.id}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

/** Enumeration status is independent of opening a device: populated lists are never still searching. */
export function audioEnumerationStatus(loading: boolean, counts: { inputs: number; outputs: number } | null, deviceStatus: string): string {
  if (loading) return 'Looking for audio devices\u2026'
  if (counts && counts.inputs === 0 && counts.outputs === 0) return 'No devices found'
  return deviceStatus
}
