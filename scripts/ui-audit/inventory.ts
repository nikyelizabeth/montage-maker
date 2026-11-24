/**
 * UI feature inventory generator (UX-audit-and-feature-inventory cp1). Reads the static command registry, the menu model,
 * the native menu and the shortcut table; writes planning/reports/UI-FEATURE-INVENTORY.md and
 * test/fixtures/ui-feature-inventory.json. Prints anything it could not place (missing = non-zero exit).
 * Run: npm run ui:inventory
 * Suite feature counts (AUDIT-feature-inventory): npm run ui:inventory -- --report
 *   → planning/designs/concept/FEATURE-INVENTORY.md only (no fixture rewrite).
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { COMMANDS } from '../../src/shared/commands'
import { MENU_MODEL, type MenuNode } from '../../src/shared/menuModel'
import { buildNativeMenu, nativeCommandIds } from '../../src/shared/nativeMenu'
import { shortcutTable } from '../../src/shared/shortcuts'
import { formatAccelerator, parseAccelerator } from '../../src/shared/accelerator'
import { commandState, type CommandContext } from '../../src/shared/commands'
import { commandOrganisation, organisationProblems, tierIn, ORG_CONTEXTS, type OrgContext, type Owner, type Tier } from '../../src/shared/commandOrganisation'
import { writeFeatureInventoryReport } from './featureReport'

if (process.argv.includes('--report')) {
  writeFeatureInventoryReport()
  process.exit(0)
}

const MD = 'planning/reports/UI-FEATURE-INVENTORY.md'
const JSON_OUT = 'test/fixtures/ui-feature-inventory.json'

/** command id -> menu paths ("File > New > New Music Project"). */
const menuPaths = new Map<string, string[]>()
const dynamics: string[] = []
const label = new Map(COMMANDS.map((c) => [c.id, c.label]))
function walk(nodes: MenuNode[], trail: string[]): void {
  for (const n of nodes) {
    if ('command' in n) {
      const list = menuPaths.get(n.command) ?? []
      list.push([...trail, label.get(n.command) ?? `?${n.command}`].join(' > '))
      menuPaths.set(n.command, list)
    } else if ('submenu' in n) walk(n.items, [...trail, n.submenu])
    else if ('dynamic' in n) dynamics.push(`${trail.join(' > ')} > <${n.dynamic}>`)
  }
}
for (const m of MENU_MODEL) walk(m.items, [m.label])

const native = new Set(nativeCommandIds(buildNativeMenu({ appName: 'Montage Mirage', locked: false })))
const registered = new Set(COMMANDS.map((c) => c.id))
const missing: string[] = []
for (const id of menuPaths.keys()) if (!registered.has(id)) missing.push(`menu item without command: ${id}`)
const table = shortcutTable()
const tableIds = new Set(table.map((e) => e.id))
for (const c of COMMANDS) {
  const keys = [c.shortcut, ...(c.also ?? [])].filter((k): k is string => !!k)
  for (const k of keys) if (!parseAccelerator(k)) missing.push(`unparseable shortcut ${c.id}: ${k}`)
  if (keys.length && !c.local && !tableIds.has(c.id) && c.id !== 'file.rename') missing.push(`shortcut not in dispatch table: ${c.id}`)
}

// key -> commands (conflict view, same scope only matters but list all)
const byKey = new Map<string, string[]>()
for (const c of COMMANDS) {
  for (const k of [c.shortcut, ...(c.also ?? [])]) {
    if (!k) continue
    const f = `${c.scope ?? 'global'}:${k}`
    byKey.set(f, [...(byKey.get(f) ?? []), c.id])
  }
}
const conflicts = [...byKey.entries()].filter(([, v]) => v.length > 1)

for (const p of organisationProblems()) missing.push(p)

// UX organisation columns (UX-AUDIT-organisation-map-and-usability): owner, tier, availability, primary location, secondary access.
const CTX: Record<OrgContext, CommandContext> = (() => {
  const base: CommandContext = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: true, workspace: 'montage', musicStudio: true, capabilities: { assistant: true, aiModels: true } }
  return {
    video: { ...base, studio: 'video' },
    music: { ...base, studio: 'music' },
    combined: { ...base, studio: 'combined' },
    home: { ...base, workspace: 'home' },
    library: { ...base, workspace: 'library' },
    browser: { ...base, workspace: 'browser' },
    player: { ...base, workspace: 'player' }
  }
})()
const OWNER_CTX: Record<Owner, readonly OrgContext[]> = {
  video: ['video', 'combined'],
  music: ['music', 'combined'],
  home: ['home'],
  library: ['library'],
  browser: ['browser'],
  player: ['player'],
  shared: ORG_CONTEXTS,
  settings: ORG_CONTEXTS,
  tools: ORG_CONTEXTS
}
// Some commands only show in one project state; availability is the union over these.
const STATES: Partial<CommandContext>[] = [{}, { projectProtected: true, projectEncrypted: true }, { projectLocked: true }]
const LOCAL_WHERE: Record<string, string> = {
  TimelineView: 'Timeline (keyboard)',
  PreviewPlayer: 'Preview (keyboard)',
  Arrangement: 'Arrangement (keyboard)',
  PianoRoll: 'Piano roll (keyboard)',
  MediaPlayer: 'Player controls / keyboard'
}
function organisation(c: (typeof COMMANDS)[number], menus: string[]) {
  const org = commandOrganisation(c.id)
  const offered = ORG_CONTEXTS.filter((k) => STATES.some((s) => commandState(c, { ...CTX[k], ...s }).visible))
  // A component-local key only works where its component is mounted: the owner's contexts.
  const availableIn = c.local ? offered.filter((k) => OWNER_CTX[org.owner].includes(k)) : offered
  const tiers = Object.fromEntries(availableIn.map((k) => [k, tierIn(org, k)])) as Partial<Record<OrgContext, Tier>>
  const comp = c.handler.split('.')[0]
  const primaryLocation = org.surfaces[0]?.where ?? (c.local ? (LOCAL_WHERE[comp] ?? `${comp} (keyboard)`) : menus[0] ? `Menu: ${menus[0]}` : 'Ctrl K only')
  const keys = [c.shortcut, ...(c.also ?? [])].filter((k): k is string => !!k)
  const secondaryAccess = [
    ...(menus.length && org.surfaces.length ? ['menu'] : []),
    ...(org.surfaces.length > 1 ? [...new Set(org.surfaces.slice(1).map((s) => s.kind))] : []),
    ...(keys.length ? ['shortcut'] : []),
    ...(c.id === 'search.open' ? [] : ['Ctrl K'])
  ]
  return {
    owner: org.owner,
    tiers,
    availableIn,
    offeredOutsideOwner: availableIn.filter((k) => !OWNER_CTX[org.owner].includes(k)),
    primaryLocation,
    secondaryAccess,
    screenLabels: [...new Set(org.surfaces.map((s) => s.label))],
    surfaces: org.surfaces,
    permission: c.permission ?? null
  }
}

const rows = COMMANDS.map((c) => ({
  id: c.id,
  label: c.label,
  shortLabel: c.shortLabel ?? null,
  category: c.category,
  menus: menuPaths.get(c.id) ?? [],
  shortcut: c.shortcut ?? null,
  also: c.also ?? [],
  scope: c.scope ?? 'global',
  local: !!c.local,
  needs: c.needs ?? [],
  commandSearch: true,
  nativeMenu: native.has(c.id),
  handler: c.handler,
  ...organisation(c, menuPaths.get(c.id) ?? [])
}))
const menuless = rows.filter((r) => r.menus.length === 0)
const keyless = rows.filter((r) => !r.shortcut && r.also.length === 0)

const json = {
  generatedFrom: 'src/shared/commands.ts, menuModel.ts, nativeMenu.ts, shortcuts.ts',
  counts: {
    commands: rows.length,
    menuEntries: [...menuPaths.values()].reduce((a, v) => a + v.length, 0),
    withShortcut: rows.length - keyless.length,
    localShortcuts: rows.filter((r) => r.local).length,
    commandSearchOnly: menuless.length,
    dynamicMenus: dynamics.length,
    keyConflictsSameScope: conflicts.length
  },
  dynamicMenus: dynamics,
  commands: rows
}
mkdirSync(dirname(JSON_OUT), { recursive: true })
writeFileSync(JSON_OUT, JSON.stringify(json, null, 2) + '\n')

const esc = (s: string): string => s.replace(/\|/g, '\\|')
const TIER_SHORT: Record<Tier, string> = { primary: 'P', secondary: 'S', advanced: 'A', rare: 'R' }
/** "P" when the tier is the same everywhere it is available, else "video P, home S". */
function tierText(t: Partial<Record<OrgContext, Tier>>): string {
  const v = Object.entries(t) as [OrgContext, Tier][]
  if (!v.length) return '-'
  return new Set(v.map(([, x]) => x)).size === 1 ? TIER_SHORT[v[0][1]] : v.map(([k, x]) => `${k} ${TIER_SHORT[x]}`).join(', ')
}
const fmt = (s: string | null): string => (s ? '`' + formatAccelerator(parseAccelerator(s) ?? ({} as never), 'win32') + '`' : '')
const lines: string[] = []
lines.push('# UI feature inventory', '')
lines.push('Generated by `npm run ui:inventory` from the command registry (`src/shared/commands.ts`), the menu model, the native menu and the shortcut table. Do not edit by hand; machine-readable twin: `test/fixtures/ui-feature-inventory.json`.', '')
lines.push('New features must be added to the registry (so they appear here, in menus and in Ctrl K) before a UI task is done.', '')
lines.push('## Counts', '')
for (const [k, v] of Object.entries(json.counts)) lines.push(`- ${k}: ${v}`)
lines.push('', '## Dynamic menu sections (resolved in the renderer)', '', ...dynamics.map((d) => `- ${d}`), '')
lines.push('## Commands by category', '')
const cats = [...new Set(COMMANDS.map((c) => c.category))]
for (const cat of cats) {
  lines.push(`### ${cat}`, '', '| Command | Id | Menu path(s) | Shortcut | Scope | Needs | Owner | Tier | Primary location |', '|---|---|---|---|---|---|---|---|---|')
  for (const r of rows.filter((x) => x.category === cat)) {
    const keys = [r.shortcut, ...r.also].filter((k): k is string => !!k).map(fmt).join(' ')
    lines.push(`| ${esc(r.label)} | ${r.id} | ${esc(r.menus.join('; ') || 'Ctrl K only')} | ${keys}${r.local ? ' (local)' : ''} | ${r.scope} | ${r.needs.join(', ')} | ${r.owner} | ${tierText(r.tiers)} | ${esc(r.primaryLocation)} |`)
  }
  lines.push('')
}
lines.push('## Reach summary', '')
lines.push(`- Every command is reachable by Ctrl K (Command Search). ${menuless.length} of ${rows.length} have no menu entry:`)
for (const r of menuless) lines.push(`  - ${r.id} (${r.label})`)
lines.push('', '## Same-scope key conflicts', '', conflicts.length ? conflicts.map(([k, v]) => `- ${k}: ${v.join(', ')}`).join('\n') : '- none', '')
lines.push('## Checks', '', missing.length ? missing.map((m) => `- MISSING: ${m}`).join('\n') : '- every menu item resolves to a command and every registered shortcut parses and is in the dispatch table', '')
lines.push(
  '## Surfaces outside the registry (hand-maintained)',
  '',
  'Views (`Header.tsx` `View`): home, montage, library, convert, split, jobs, browser. Studios (`workspaceMode.ts`): video, music, combined. Other surfaces: Login/Lock screen, Setup wizard, Live/Capture/Image/Documents/Player (PlayerDock, MediaPlayer), detached pop-outs (PopOut, DetachedRail), dialogs (Preferences, Security, Storage, Performance, Export/RenderDialog (export window: Normal | Advanced views of the same settings; Normal = goal cards, Where/Size/Quality, summary + Why this?, Custom settings + Reset, Same as last time, My presets; Advanced = sectioned controls + technical summary; footer estimate + Estimate details (incl. "How it’s made" per output: Reused picture / Joined from rendered scenes / Rendered, reason behind its i); Music "Mix as audio file" uses the same window with Audio only/Stems/Mix goals), Audio device setup (Settings > Audio & MIDI and music.deviceSetup: driver, devices, sample rate, buffer size, Preview conversion quality, Processing threads (Auto / 1 (single) / 2..cores-1, applies at the next device open; Ctrl K finds it), recording buffer, test tone, round trip, MIDI ports), Plugins (music.pluginBrowser: Scan/Stop, search, All/Instruments/Effects/Quarantined, row actions Try again and Scan as Trusted… (sandbox-refused/timeout rows only, shared confirm dialog naming file, SHA-256 prefix, claimed vendor; "Trusted scan" note on Found rows), Add folder…/Remove), Plugins on <track> (DAW-E3a2, mixer strip insert chips or music.insertPlugin: Insert plugin... picker of scanned effects, per slot bypass, Dry/wet, latency, Remove, "Bypassed after a crash" + Re-enable), Music Studio lower-panel Session tab (clip launcher; no command id yet; ClipLauncherPanel: scenes × tracks, Launch timing, follow, scene rename; live launch deferred; help docs/help/music/clip-launcher.md), Music inspector Expression map section (articulations, keyswitch/CC, layered output notes; help docs/help/music/expression-maps.md), Profile manager, Restore backup, Updates, Shortcuts, Assistant). Per-surface controls (buttons inside panels, inspector fields, context menus) are not in the registry: see UI-AUDIT.md "Hidden/non-registry controls".',
  ''
)
mkdirSync(dirname(MD), { recursive: true })
writeFileSync(MD, lines.join('\n'))

// ---- UX organisation map (planning/design/UX-ORGANISATION-MAP.md) ----
const MAP = 'planning/design/UX-ORGANISATION-MAP.md'
const TIER_ORDER: Tier[] = ['primary', 'secondary', 'advanced', 'rare']
const keysOf = (r: (typeof rows)[number]): string => [r.shortcut, ...r.also].filter((k): k is string => !!k).map(fmt).join(' ')
const SECTIONS: { title: string; ctx: OrgContext; owners: readonly Owner[]; note: string }[] = [
  { title: 'Video Studio', ctx: 'video', owners: ['video'], note: 'Editor: preview, timeline, properties. Page `montage`, studio `video`.' },
  { title: 'Music Studio', ctx: 'music', owners: ['music'], note: 'DAW: transport, arrangement, mixer, piano roll. Behind the `musicStudio` flag.' },
  { title: 'Music Video Studio', ctx: 'combined', owners: ['video', 'music'], note: 'Internal id `combined`: the Video editor with the music lanes under one shared time axis.' },
  { title: 'Home', ctx: 'home', owners: ['home'], note: 'Start page: new and recent projects, the other pages as tiles and tabs.' },
  { title: 'Library', ctx: 'library', owners: ['library'], note: 'Media kept for reuse. Most Library actions are panel buttons and context-menu items outside the registry (see the audit report).' },
  { title: 'Browser', ctx: 'browser', owners: ['browser'], note: 'Isolated web browser with Private Browsing.' },
  { title: 'Player', ctx: 'player', owners: ['player'], note: 'Media player page (and its detached window).' }
]
const m: string[] = []
m.push('# UX organisation map', '')
m.push(
  'Generated by `npm run ui:inventory` from the command registry (`src/shared/commands.ts`) and its organisation table (`src/shared/commandOrganisation.ts`: owner, recommended tier, on-screen controls). Do not edit by hand: change the table, then regenerate. Owner philosophy: planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md. Findings and proposals: planning/reports/ux/UX-AUDIT-2026-11.md.',
  ''
)
m.push(
  '**Tier** is where a control SHOULD live (P Primary always visible, S Secondary inspector/panel/contextual toolbar, A Advanced menus/expandable/dedicated panel, R Rare settings/dialogs/Ctrl K). **Primary location** is where it is TODAY: the first on-screen control if there is one, else the keyboard (component-local keys), else the menu path, else Ctrl K only. **Needs** is the required selection/state from the registry. A ⚠ marks a Primary-tier command with no on-screen control today.',
  ''
)
const onScreen = (r: (typeof rows)[number]): boolean => r.surfaces.length > 0
const tableFor = (list: (typeof rows)[number][], ctx: OrgContext): void => {
  m.push('| Feature (user-facing name) | Tier | Primary location | Secondary access | Shortcut | Needs / permission | On-screen labels | Id |', '|---|---|---|---|---|---|---|---|')
  const sorted = [...list].sort((a, b) => TIER_ORDER.indexOf(a.tiers[ctx] ?? 'rare') - TIER_ORDER.indexOf(b.tiers[ctx] ?? 'rare') || a.category.localeCompare(b.category) || a.label.localeCompare(b.label))
  for (const r of sorted) {
    const t = r.tiers[ctx] ?? 'rare'
    const warn = t === 'primary' && !onScreen(r) ? ' ⚠' : ''
    const needs = [...r.needs.filter((n) => n !== 'unlocked'), ...(r.permission ? [`permission:${r.permission}`] : [])].join(', ')
    const shown = r.screenLabels.filter((l) => l !== r.label)
    m.push(`| ${esc(r.label)} | ${TIER_SHORT[t]}${warn} | ${esc(r.primaryLocation)} | ${r.secondaryAccess.join(', ')} | ${keysOf(r)}${r.local ? ' (local)' : ''} | ${needs} | ${esc(shown.join('; '))} | ${r.id} |`)
  }
  m.push('')
}
for (const s of SECTIONS) {
  const own = rows.filter((r) => s.owners.includes(r.owner) && r.availableIn.includes(s.ctx))
  const shared = rows.filter((r) => !s.owners.includes(r.owner) && ['shared', 'tools'].includes(r.owner) && r.availableIn.includes(s.ctx) && ['primary', 'secondary'].includes(r.tiers[s.ctx] ?? ''))
  // Pages (Home, Library, Browser, Player) are reachable from anywhere by design; a studio's own commands are not.
  const foreign = rows.filter((r) => r.offeredOutsideOwner.includes(s.ctx) && ['video', 'music'].includes(r.owner))
  m.push(`## ${s.title}`, '', s.note, '')
  m.push(`### Owned by ${s.title} (${own.length})`, '')
  if (own.length) tableFor(own, s.ctx)
  else m.push('- none in the registry', '')
  m.push(`### Shared Primary/Secondary commands shown here (${shared.length})`, '')
  tableFor(shared, s.ctx)
  if (foreign.length) {
    m.push(`### Offered here (menus / Ctrl K) but owned by another studio (${foreign.length})`, '')
    m.push(foreign.map((r) => `- ${r.label} (${r.id}, owner ${r.owner})`).join('\n'), '')
  }
}
const settingsRows = rows.filter((r) => r.owner === 'settings')
m.push('## Settings / Security', '', 'Profile, app lock, project password and maintenance dialogs. Available from every studio and page.', '')
tableFor(settingsRows, 'video')
const sharedAdv = rows.filter((r) => ['shared', 'tools'].includes(r.owner) && !['primary', 'secondary'].includes(r.tiers.video ?? r.tiers.home ?? 'rare'))
m.push('## Shared systems: Advanced and Rare (every studio)', '', 'Window management, help and other app-wide commands that belong in menus, dialogs and Ctrl K.', '')
tableFor(sharedAdv, 'video')
// Cross-checks the audit report ranks.
const directs = rows.flatMap((r) => r.surfaces.filter((s) => s.via === 'direct').map((s) => `- ${r.id}: ${s.where} "${s.label}"`))
// Intended short labels (CommandDef.shortLabel) are not "differ" mismatches (UX audit F14).
const renamed = rows.flatMap((r) =>
  r.surfaces
    .filter((s) => !s.label.startsWith('<') && s.label !== r.label && s.label !== (r.shortLabel ?? ''))
    .map((s) => `- ${r.id}: registry "${r.label}" vs ${s.where} "${s.label}"`)
)
const handKeys = rows.flatMap((r) => r.surfaces.filter((s) => s.shortcutText).map((s) => `- ${r.id}: ${s.where} shows "${s.shortcutText}"; registry ${keysOf(r) || 'none'}`))
const hiddenPrimary = rows.flatMap((r) => (Object.entries(r.tiers) as [OrgContext, Tier][]).filter(([, t]) => t === 'primary').length && !onScreen(r) ? [`- ${r.id} (${r.label}): today ${r.primaryLocation}`] : [])
m.push('## Cross-checks (generated)', '')
m.push(`### Primary-tier commands with no on-screen control (${hiddenPrimary.length})`, '', ...hiddenPrimary, '')
m.push(`### On-screen controls that run their own handler instead of the registry command (${directs.length})`, '', ...directs, '')
m.push(`### On-screen labels that differ from the registry name (${renamed.length})`, '', ...renamed, '')
m.push(`### Shortcut text written by hand into a control (${handKeys.length})`, '', ...handKeys, '')
mkdirSync(dirname(MAP), { recursive: true })
writeFileSync(MAP, m.join('\n'))

console.log(JSON.stringify(json.counts))
if (missing.length) {
  console.log('MISSING:\n' + missing.join('\n'))
  process.exit(1)
}
console.log('inventory complete: no missing menu items or shortcuts')
