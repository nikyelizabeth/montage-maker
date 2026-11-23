/**
 * Suite feature count report (`npm run ui:inventory -- --report`).
 * Reads registries only; writes planning/designs/concept/FEATURE-INVENTORY.md.
 * Does not rewrite UI-FEATURE-INVENTORY.md or the reachability fixture.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { COMMANDS, commandState, type CommandContext } from '../../src/shared/commands'
import { ownerOf, type Owner } from '../../src/shared/commandOrganisation'
import { SETTINGS_CONTROLS, SETTINGS_SECTIONS } from '../../src/shared/settingsSections'
import { allPanels, panelsForStudio } from '../../src/shared/panelRegistry'
import { offlineHelpPages } from '../../src/shared/offlineHelp'
import { INSERT_TYPES } from '../../src/shared/audioInserts'
import { INSTRUMENT_PRESETS } from '../../src/shared/music/instrumentPresets'
import { OPERATIONS } from '../../src/shared/vor/registry'
import { OVERLAY_PRESETS } from '../../src/shared/montage/overlayPresets'
import { QUICK_STEPS } from '../../src/shared/quickMode'
import type { GeneratorKind } from '../../src/shared/montage/generators'

const OUT = 'planning/designs/concept/FEATURE-INVENTORY.md'

/** Product areas the owner asked to count (DJ has no code surface yet). */
export type StudioBucket =
  | 'Home'
  | 'Video Quick'
  | 'Video Advanced'
  | 'Music'
  | 'Music Video'
  | 'Documents'
  | 'Library'
  | 'Browser'
  | 'Image'
  | 'Live'
  | 'DJ'
  | 'AI'
  | 'Jobs'
  | 'Export'
  | 'Settings'
  | 'Help'
  | 'Shared'

export interface StudioCounts {
  studio: StudioBucket
  commands: number
  settings: number
  panels: number
  tools: number
  help: number
  /** Commands + settings + distinct tools/effects (panels and help excluded). */
  features: number
  notes: string
}

/**
 * User-facing feature = one registered command, one Settings control, or one distinct
 * built-in tool/effect/instrument/generator/step. Panels and help pages are counted in
 * their own columns and are not added into Features.
 */
export const FEATURE_DEFINITION =
  'A user-facing feature is a registered command (Ctrl K / menus), a Settings control, or a distinct built-in tool/effect/instrument/generator/guided step. Dockable panels and help pages are inventoried separately and are not double-counted in the Features total.'

const GENERATOR_KINDS: readonly GeneratorKind[] = ['solid', 'bars', 'gradient', 'countdown', 'credits']

const baseCtx = (): CommandContext => ({
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: true,
  workspace: 'montage',
  musicStudio: true,
  liveStudio: true,
  imageStudio: true,
  capabilities: { assistant: true, aiModels: true }
})

function needsOf(c: (typeof COMMANDS)[number]): string[] {
  return c.needs ?? []
}

function hasNeed(c: (typeof COMMANDS)[number], prefix: string): boolean {
  return needsOf(c).some((n) => n === prefix || n.startsWith(`${prefix}:`) || n.startsWith(`${prefix}+`))
}

/**
 * Exclusive primary studio for a command (first match). Shared leftovers stay Shared so
 * suite totals never double-count the same command id.
 */
const HOME_STARTERS = new Set(['file.home', 'file.new', 'file.newMusic', 'file.open', 'file.newVideo', 'file.newProject'])

interface BucketRule {
  bucket: StudioBucket
  owner?: Owner
  need?: string
  ids?: readonly string[]
  prefixes?: readonly string[]
}

/** Ordered, first match wins. Video Quick and Advanced share one registry; Advanced is the primary bucket. */
const BUCKET_RULES: readonly BucketRule[] = [
  { bucket: 'DJ', prefixes: ['dj.'] },
  { bucket: 'AI', prefixes: ['ai.'] },
  { bucket: 'Help', prefixes: ['help.'] },
  { bucket: 'Image', prefixes: ['image.'], need: 'image-studio', ids: ['workspace.image'] },
  { bucket: 'Live', prefixes: ['live.'], need: 'live-studio', ids: ['workspace.live'] },
  { bucket: 'Documents', prefixes: ['documents.', 'doc.'], ids: ['workspace.documents'] },
  { bucket: 'Jobs', prefixes: ['jobs.'], ids: ['workspace.jobs'] },
  { bucket: 'Export', prefixes: ['file.export', 'export.'], ids: ['workspace.convert', 'render.export'] },
  { bucket: 'Settings', owner: 'settings', prefixes: ['prefs.', 'security.', 'profile.', 'account.'] },
  { bucket: 'Home', owner: 'home', ids: [...HOME_STARTERS] },
  { bucket: 'Library', owner: 'library', prefixes: ['library.'], ids: ['workspace.library'] },
  { bucket: 'Browser', owner: 'browser', prefixes: ['browser.'], ids: ['workspace.browser'] },
  { bucket: 'Music', owner: 'music', prefixes: ['music.', 'piano.'] },
  { bucket: 'Music Video', prefixes: ['combined.'], need: 'studio:combined' },
  {
    bucket: 'Video Advanced',
    owner: 'video',
    ids: ['workspace.montage'],
    prefixes: ['timeline.', 'clip.', 'media.', 'preview.', 'playback.', 'view.', 'text.', 'section.', 'variation.', 'render.']
  }
]

function ruleMatches(r: BucketRule, c: (typeof COMMANDS)[number], owner: Owner): boolean {
  const id = c.id
  return (
    (r.owner !== undefined && r.owner === owner) ||
    (r.ids?.includes(id) ?? false) ||
    (r.prefixes?.some((p) => id.startsWith(p)) ?? false) ||
    (r.need !== undefined && hasNeed(c, r.need))
  )
}

export function commandBucket(c: (typeof COMMANDS)[number]): StudioBucket {
  if (c.id.includes('.dj')) return 'DJ'
  const owner: Owner = ownerOf(c.id)
  return BUCKET_RULES.find((r) => ruleMatches(r, c, owner))?.bucket ?? 'Shared'
}

function helpFolder(path: string): string {
  const norm = path.replace(/\\/g, '/')
  const slash = norm.indexOf('/')
  return slash === -1 ? 'root' : norm.slice(0, slash)
}

/** Map docs/help first folder → studio bucket. */
function helpBucket(folder: string): StudioBucket | 'other' {
  switch (folder) {
    case 'video':
      return 'Video Advanced'
    case 'music':
      return 'Music'
    case 'music-video':
      return 'Music Video'
    case 'documents':
      return 'Documents'
    case 'library':
      return 'Library'
    case 'browser':
      return 'Browser'
    case 'image':
      return 'Image'
    case 'live':
      return 'Live'
    case 'settings':
      return 'Settings'
    case 'capture':
      return 'Shared'
    case 'tutorials':
      return 'Help'
    case 'root':
      return 'Help'
    default:
      return 'other'
  }
}

const STUDIO_ORDER: StudioBucket[] = [
  'Home',
  'Video Quick',
  'Video Advanced',
  'Music',
  'Music Video',
  'Documents',
  'Library',
  'Browser',
  'Image',
  'Live',
  'DJ',
  'AI',
  'Jobs',
  'Export',
  'Settings',
  'Help',
  'Shared'
]

export function buildStudioCounts(): { rows: StudioCounts[]; generatedAt: string; sources: string[] } {
  const cmdBy: Record<StudioBucket, number> = Object.fromEntries(STUDIO_ORDER.map((s) => [s, 0])) as Record<StudioBucket, number>
  for (const c of COMMANDS) {
    // Only count commands that are visible in at least one unlocked context (skip permanently hidden).
    const visible =
      commandState(c, { ...baseCtx(), studio: 'video', workspace: 'montage' }).visible ||
      commandState(c, { ...baseCtx(), studio: 'music', workspace: 'montage' }).visible ||
      commandState(c, { ...baseCtx(), studio: 'combined', workspace: 'montage' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'home' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'library' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'browser' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'jobs' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'documents' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'image' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'live' }).visible ||
      commandState(c, { ...baseCtx(), workspace: 'player' }).visible
    if (!visible) continue
    cmdBy[commandBucket(c)]++
  }

  const helpBy: Record<StudioBucket, number> = Object.fromEntries(STUDIO_ORDER.map((s) => [s, 0])) as Record<StudioBucket, number>
  let helpOther = 0
  for (const p of offlineHelpPages()) {
    const b = helpBucket(helpFolder(p.path))
    if (b === 'other') helpOther++
    else helpBy[b]++
  }
  if (helpOther) helpBy.Shared += helpOther

  // Tools / effects (distinct product capabilities, not factory preset variants).
  const videoOps = OPERATIONS.length
  const overlays = Object.keys(OVERLAY_PRESETS).length
  const generators = GENERATOR_KINDS.length
  const quickSteps = QUICK_STEPS.length
  const audioFx = INSERT_TYPES.length
  const instruments = INSTRUMENT_PRESETS.length

  const videoPanels = panelsForStudio('video').length
  const musicPanels = panelsForStudio('music').length
  const combinedPanels = panelsForStudio('combined').length

  const settingsCount = SETTINGS_CONTROLS.length

  const tools: Record<StudioBucket, number> = Object.fromEntries(STUDIO_ORDER.map((s) => [s, 0])) as Record<StudioBucket, number>
  tools['Video Quick'] = quickSteps
  tools['Video Advanced'] = videoOps + overlays + generators
  tools.Music = audioFx + instruments
  // Music Video reuses video ops + music inserts; count the cross-studio extras only once as MV-specific = 0 tools unique.
  tools['Music Video'] = 0
  tools.Settings = 0
  tools.Shared = 0

  const panels: Record<StudioBucket, number> = Object.fromEntries(STUDIO_ORDER.map((s) => [s, 0])) as Record<StudioBucket, number>
  panels['Video Advanced'] = videoPanels
  panels['Video Quick'] = 0 // Quick uses guided steps, not the Advanced dock set
  panels.Music = musicPanels
  panels['Music Video'] = combinedPanels
  panels.Settings = 1 // Settings window
  panels.Export = 1 // Export / Render dialog
  panels.Help = 1 // in-app Help panel
  panels.Jobs = 0
  panels.Shared = 0

  const settings: Record<StudioBucket, number> = Object.fromEntries(STUDIO_ORDER.map((s) => [s, 0])) as Record<StudioBucket, number>
  settings.Settings = settingsCount

  const notes: Partial<Record<StudioBucket, string>> = {
    Home: 'Home starters (new/open/home) + home-owned commands.',
    'Video Quick': `Commands live under Video Advanced (shared registry); tools = ${quickSteps} guided Quick steps.`,
    'Video Advanced': `Tools = ${videoOps} VOR ops + ${overlays} overlay presets + ${generators} generators. Panels = video dock set (${videoPanels}).`,
    Music: `Tools = ${audioFx} built-in audio inserts + ${instruments} instrument presets. Panels = music dock set (${musicPanels}).`,
    'Music Video': `Combined-only / combined-need commands; panels = combined dock set (${combinedPanels}). Video+Music tools not re-counted.`,
    Documents: 'Documents page commands.',
    Library: 'Library-owned commands (many Library actions are panel buttons outside the registry).',
    Browser: 'Browser-owned commands.',
    Image: 'Behind imageStudio flag.',
    Live: 'Behind liveStudio flag.',
    DJ: 'No DJ studio, page, or command prefix in src/ yet.',
    AI: 'ai.* commands (assistant capability).',
    Jobs: 'Jobs page / workspace.jobs.',
    Export: 'Export/convert commands + Export dialog (panel column).',
    Settings: `${settingsCount} Settings controls across ${SETTINGS_SECTIONS.length} sections (${SETTINGS_SECTIONS.filter((s) => s.requiresLighting).length} lighting-gated).`,
    Help: 'help.* commands + Help panel; tutorial/root help pages.',
    Shared: 'Cross-studio commands (file/edit/window/tools/player) not owned by one studio above.'
  }

  const rows: StudioCounts[] = STUDIO_ORDER.map((studio) => {
    const commands = cmdBy[studio]
    const set = settings[studio]
    const pan = panels[studio]
    const tool = tools[studio]
    const help = helpBy[studio]
    return {
      studio,
      commands,
      settings: set,
      panels: pan,
      tools: tool,
      help,
      features: commands + set + tool,
      notes: notes[studio] ?? ''
    }
  })

  return {
    rows,
    generatedAt: new Date().toISOString(),
    sources: [
      'src/shared/commands.ts',
      'src/shared/commandOrganisation.ts',
      'src/shared/settingsSections.ts',
      'src/shared/panelRegistry.ts',
      'src/shared/offlineHelpPages.generated.ts',
      'src/shared/vor/registry.ts',
      'src/shared/montage/overlayPresets.ts',
      'src/shared/montage/generators.ts',
      'src/shared/audioInserts.ts',
      'src/shared/music/instrumentPresets.ts',
      'src/shared/quickMode.ts'
    ]
  }
}

export function formatFeatureInventoryMarkdown(data: ReturnType<typeof buildStudioCounts>): string {
  const { rows, generatedAt, sources } = data
  const suiteCommands = rows.reduce((a, r) => a + r.commands, 0)
  const suiteSettings = rows.reduce((a, r) => a + r.settings, 0)
  // Panels overlap across video/music/combined; suite unique = registry + Settings/Export/Help surfaces.
  const suitePanels = allPanels().length + 3
  const suiteTools = rows.reduce((a, r) => a + r.tools, 0)
  const suiteHelp = rows.reduce((a, r) => a + r.help, 0)
  const suiteFeatures = rows.reduce((a, r) => a + r.features, 0)

  const lines: string[] = []
  lines.push('# Montage Mirage — feature inventory', '')
  lines.push(`Generated ${generatedAt} by \`npm run ui:inventory -- --report\`. Do not hand-edit counts; re-run the command.`, '')
  lines.push('## Owner summary', '')
  lines.push(
    `The suite currently exposes about **${suiteFeatures}** user-facing features in code (registered commands + Settings controls + distinct built-in tools/effects), across **${suiteCommands}** commands, **${suiteSettings}** settings, and **${suiteTools}** built-in tools/effects, plus **${suitePanels}** unique panels/dialogs and **${suiteHelp}** offline help pages.`,
    `Video Quick and Video Advanced share one command registry; Quick adds ${QUICK_STEPS.length} guided steps, while Advanced carries the visual ops and docked panels. DJ is not started (0). Image and Live are present behind lab flags.`,
    ''
  )
  lines.push('## Definition', '', FEATURE_DEFINITION, '')
  lines.push('## Per-studio counts', '')
  lines.push('| Studio | Commands | Settings | Panels / dialogs | Tools / FX | Help pages | Features | Notes |')
  lines.push('|---|---:|---:|---:|---:|---:|---:|---|')
  for (const r of rows) {
    if (r.studio === 'Shared' && r.commands === 0 && r.tools === 0 && r.help === 0) continue
    lines.push(
      `| ${r.studio} | ${r.commands} | ${r.settings} | ${r.panels} | ${r.tools} | ${r.help} | **${r.features}** | ${r.notes.replace(/\|/g, '\\|')} |`
    )
  }
  lines.push(
    `| **Suite totals (unique)** | **${suiteCommands}** | **${suiteSettings}** | **${suitePanels}** | **${suiteTools}** | **${suiteHelp}** | **${suiteFeatures}** | Commands exclusive by bucket; panels = \`allPanels()\` + Settings/Export/Help; tools not re-counted under Music Video. |`,
    ''
  )
  lines.push('## Method', '')
  lines.push(
    '1. **Commands** — every visible entry in `COMMANDS`, assigned to exactly one studio bucket by id prefix / `ownerOf` / needs (see `commandBucket` in `scripts/ui-audit/featureReport.ts`).',
    '2. **Settings** — `SETTINGS_CONTROLS` (all attributed to Settings).',
    '3. **Panels / dialogs** — `panelsForStudio` for video/music/combined; plus Settings window, Export dialog, Help panel. There is no central dialog registry; other dialogs are reached by commands already counted.',
    '4. **Tools / FX** — Video Advanced: `OPERATIONS` + overlay presets + generator kinds. Video Quick: `QUICK_STEPS`. Music: `INSERT_TYPES` + `INSTRUMENT_PRESETS`. Music Video does not re-add video/music tools.',
    '5. **Help** — `OFFLINE_HELP_PAGES` grouped by first path segment under `docs/help/`.',
    '6. **Features** — commands + settings + tools only.',
    ''
  )
  lines.push('## Re-run', '', '```', 'npm run ui:inventory -- --report', '```', '')
  lines.push('Writes this file only (does not refresh `test/fixtures/ui-feature-inventory.json`).', '')
  lines.push('## Sources', '', ...sources.map((s) => `- \`${s}\``), '')
  return lines.join('\n')
}

export function writeFeatureInventoryReport(): { out: string; suiteFeatures: number; rows: StudioCounts[] } {
  const data = buildStudioCounts()
  const md = formatFeatureInventoryMarkdown(data)
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, md)
  const suiteFeatures = data.rows.reduce((a, r) => a + r.features, 0)
  console.log(
    JSON.stringify({
      out: OUT,
      suiteFeatures,
      commands: data.rows.reduce((a, r) => a + r.commands, 0),
      settings: data.rows.reduce((a, r) => a + r.settings, 0),
      tools: data.rows.reduce((a, r) => a + r.tools, 0),
      panelsUnique: allPanels().length + 3,
      help: data.rows.reduce((a, r) => a + r.help, 0)
    })
  )
  return { out: OUT, suiteFeatures, rows: data.rows }
}
