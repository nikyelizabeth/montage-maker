/**
 * Maintenance centre contracts (pure). Product UI for deps health + safe repair;
 * developer CLI remains scripts/maintenance/. Every repair needs confirm — no silent loss.
 */

import type { StorageKind } from '../types'

/** Preferences section id once PreferencesDialog / settingsSections wire it. */
export const MAINT_SETTINGS_SECTION_ID = 'maintenance' as const

/**
 * Until prefs + IPC are wired outside Owns, the panel exists but is not mounted.
 * Follow-up tasks set this true after PreferencesDialog mounts MaintenancePanel.
 */
export const MAINTENANCE_CENTRE_MOUNTED = false

/** Temp folder prefixes our tools create; nothing else is pruneable from this centre. */
export const MAINT_OWN_TEMP_PREFIXES = [
  'mm-h1',
  'mm-qa-',
  'mm-coldstart-',
  'mm-eb-',
  'mm-ci-smoke-',
  'mm-drill-',
  'mm-health-'
] as const

/** Stale after 48 h with no live owner (matches scripts/maintenance/lib.mjs). */
export const MAINT_TEMP_PRUNE_MAX_AGE_MS = 48 * 3600 * 1000

export type MaintRepairId =
  | 'clear-render-cache'
  | 'clear-proxies'
  | 'clear-thumbnails'
  | 'prune-own-temp'

export interface MaintRepairAction {
  id: MaintRepairId
  label: string
  summary: string
  /** Always true: UI and main must both require an explicit confirm step. */
  requiresConfirm: true
  /** When set, repair clears that StorageKind via the existing storage clear path. */
  storageKind?: StorageKind
}

export const MAINT_REPAIR_ACTIONS: readonly MaintRepairAction[] = [
  {
    id: 'clear-render-cache',
    label: 'Clear prepared clips',
    summary: 'Deletes export-prepared clips only. Projects and originals stay. Next export prepares again.',
    requiresConfirm: true,
    storageKind: 'renderCache'
  },
  {
    id: 'clear-proxies',
    label: 'Clear preview copies',
    summary: 'Deletes preview proxies only. Media files stay. Proxies rebuild when preview needs them.',
    requiresConfirm: true,
    storageKind: 'proxies'
  },
  {
    id: 'clear-thumbnails',
    label: 'Clear thumbnails',
    summary: 'Deletes Library thumbnails only. Media stays. Thumbnails rebuild when needed.',
    requiresConfirm: true,
    storageKind: 'thumbnails'
  },
  {
    id: 'prune-own-temp',
    label: 'Remove stale test temp folders',
    summary:
      'Deletes only known Montage Mirage harness/temp folders under the system temp directory that are older than 48 hours and have no live owner. Never touches profiles, keys, projects or other apps’ files.',
    requiresConfirm: true
  }
]

export function maintRepairById(id: string): MaintRepairAction | undefined {
  return MAINT_REPAIR_ACTIONS.find((a) => a.id === id)
}

/**
 * Gate for every repair. Unknown ids and missing confirm are refused.
 * Main must call this before any disk change; the panel must not call repair APIs until the user confirms.
 */
export function authorizeRepair(
  id: string,
  confirmed: boolean
): { ok: true; action: MaintRepairAction } | { ok: false; error: string } {
  const action = maintRepairById(id)
  if (!action) return { ok: false, error: 'Unknown repair action.' }
  if (action.requiresConfirm && !confirmed) {
    return { ok: false, error: 'Confirm required before this repair can run.' }
  }
  return { ok: true, action }
}

export interface MaintReportSummary {
  /** Date from the report title when present. */
  date: string | null
  path: string | null
  securityRows: number
  patchRows: number
  minorRows: number
  majorRows: number
  metricWarnings: number
  /** Short human excerpt (section headers + first lines). */
  excerpt: string
  /** True when markdown looked like a MAINT report. */
  recognized: boolean
}

function isMarkdownSeparatorRow(line: string): boolean {
  // Only pipes, dashes, colons and spaces (GFM table separator).
  return line.startsWith('|') && /^[\s|:\-]+$/.test(line) && line.includes('-')
}

/** Count GFM body rows under a ## heading (header + separator skipped). */
export function countTableRowsAfterHeading(md: string, heading: RegExp): number {
  const m = md.match(heading)
  if (!m || m.index === undefined) return 0
  const rest = md.slice(m.index + m[0].length)
  const next = rest.search(/\n##\s/)
  const block = next >= 0 ? rest.slice(0, next) : rest
  if (/_none_/i.test(block) && !block.includes('|')) return 0
  const rows = block
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((line) => line.startsWith('|'))
  const data = rows.filter((line) => !isMarkdownSeparatorRow(line))
  // First remaining row is the column header.
  return Math.max(0, data.length - 1)
}

/** Parse a MAINT-*.md body into a read-only summary for the health panel. */
export function parseMaintReportMarkdown(md: string, path: string | null = null): MaintReportSummary {
  const title = md.match(/^#\s*MAINT report\s+(\S+)/m)
  const date = title?.[1] ?? null
  const recognized = Boolean(title) || /##\s*(Security|Patch updates|Major updates)/i.test(md)
  const securityRows = countTableRowsAfterHeading(md, /##\s*Security\b/i)
  const patchRows = countTableRowsAfterHeading(md, /##\s*Patch updates\b/i)
  const minorRows = countTableRowsAfterHeading(md, /##\s*Minor updates\b/i)
  const majorRows = countTableRowsAfterHeading(md, /##\s*Major updates\b/i)
  const metricWarnings = (md.match(/WARN/g) ?? []).length
  const headers = [...md.matchAll(/^##\s+.+$/gm)].map((x) => x[0]).slice(0, 8)
  const excerpt = [title?.[0] ?? '# MAINT report', ...headers].join('\n').slice(0, 800)
  return {
    date,
    path,
    securityRows,
    patchRows,
    minorRows,
    majorRows,
    metricWarnings,
    excerpt,
    recognized
  }
}

export interface MaintTempEntry {
  name: string
  isDir: boolean
  newestMs: number
}

/**
 * True when `name` is one of our temp folders (same rules as scripts/maintenance).
 * mm-h1 root is never deleted; only mm-h1/<run> children.
 */
export function isOwnTempName(
  name: string,
  prefixes: readonly string[] = MAINT_OWN_TEMP_PREFIXES
): boolean {
  return prefixes.some((p) =>
    p === 'mm-h1'
      ? name.startsWith('mm-h1/') && name.length > 6 && !name.slice(6).includes('/')
      : name.startsWith(p) && name.length > p.length && !name.includes('/')
  )
}

export function planTempPrune(
  entries: readonly MaintTempEntry[],
  opts: {
    now?: number
    maxAgeMs?: number
    isLive?: (name: string) => boolean
    prefixes?: readonly string[]
  } = {}
): { prune: string[]; kept: { name: string; reason: string }[] } {
  const now = opts.now ?? Date.now()
  const maxAgeMs = opts.maxAgeMs ?? MAINT_TEMP_PRUNE_MAX_AGE_MS
  const isLive = opts.isLive ?? ((): boolean => false)
  const prefixes = opts.prefixes ?? MAINT_OWN_TEMP_PREFIXES
  const prune: string[] = []
  const kept: { name: string; reason: string }[] = []
  for (const e of entries) {
    if (!e.isDir || !isOwnTempName(e.name, prefixes)) continue
    if (now - e.newestMs < maxAgeMs) kept.push({ name: e.name, reason: 'recent' })
    else if (isLive(e.name)) kept.push({ name: e.name, reason: 'live owner' })
    else prune.push(e.name)
  }
  return { prune, kept }
}

export interface MaintHealthSnapshot {
  report: MaintReportSummary | null
  /** Relative or absolute path hint for developers (maint:check output). */
  reportsHint: string
  previousRunUnclean: boolean
  previousRunStartedAt: string | null
  storage: {
    renderCache: { bytes: number; files: number }
    proxies: { bytes: number; files: number }
    thumbnails: { bytes: number; files: number }
    backups: { bytes: number; files: number }
    work: { bytes: number; files: number }
  } | null
  tempPrunePlan: { prune: string[]; kept: { name: string; reason: string }[] } | null
}

/** Build a read-only health snapshot from already-fetched pieces (renderer or tests). */
export function buildMaintHealthSnapshot(parts: {
  report?: MaintReportSummary | null
  reportsHint?: string
  previousRun?: { endedUncleanly: true; startedAt: string } | null
  storage?: MaintHealthSnapshot['storage']
  tempPrunePlan?: MaintHealthSnapshot['tempPrunePlan']
}): MaintHealthSnapshot {
  return {
    report: parts.report ?? null,
    reportsHint: parts.reportsHint ?? 'planning/reports/MAINT-<date>.md (from npm run maint:check)',
    previousRunUnclean: Boolean(parts.previousRun?.endedUncleanly),
    previousRunStartedAt: parts.previousRun?.startedAt ?? null,
    storage: parts.storage ?? null,
    tempPrunePlan: parts.tempPrunePlan ?? null
  }
}
