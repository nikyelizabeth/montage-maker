# ADR-001: Studio framework contracts

Status: ACCEPTED (G1, manager 2026-11-09; minimal contract set D1(b)). Nothing in this ADR is built yet; B0–B2 are queued for 1.6.10.
Date: 2026-11-09. Author: claude-opus (task ARCH-AUDIT-studio-infrastructure, roadmap A4).
Evidence: `planning/reports/arch/AUDIT-STUDIOS-2026-11.md`. Decision file: `planning/MANAGER-DECISIONS/G1-studio-framework.md`.
Related: `planning/roadmap/ADDENDUM-PLATFORM-ARCHITECTURE-2026-11-08.md`, `docs/ARCHITECTURE-UI.md`, `docs/design-system/PATTERNS.md`.

## 1. Context
Video and Music Video share `AdvancedView`, the settings-backed `ModeLayout`, pop-outs and `InspectorShell`. Music has its own layout in `localStorage`, with no regions and no pop-outs. Music Video is built from flags inside the Video shell, plus an ad-hoc shared time axis (`store/combinedAxis.ts`).

Two registries are real: commands and inspector. A third, the panel registry, is not read by any runtime code. The studio bar is one `Header` component with per-studio branches.

The owner directive asks for:
- shared systems with typed contracts;
- studios that keep their own semantics;
- no universal components;
- adapters over rewrites;
- parity and performance gates.

## 2. Decision (proposed)
Introduce a **small** set of typed contracts in `src/shared/studioFramework/`. They are pure TypeScript, with no React and no Electron. React bindings go in the model layer (`R/store/`), and rendering goes in `ui/` or `components/`.

Studios compose these contracts. They never fork them with `if (studio === ...)`.

Existing registries (`commands.ts`, `inspector.ts`, `toolbarModel.ts`) are kept and wrapped, not replaced.

The contracts deliberately do **not** cover:
- a universal timeline;
- a plugin API;
- a new window or process type;
- a project-format change;
- a saved-layout format change (that needs G4).

## 3. Contracts (TypeScript signatures; final names may change at B1 review)

```ts
// ---- shared envelope for every registration ---------------------------------------------------------------
export type StudioId = 'video' | 'music' | 'combined' | (string & {})       // open for future studios
export type Need = import('../commands').NeedKey                              // reuse the command needs ('unlocked', 'music-studio', ...)

export interface Availability {
  studios: readonly StudioId[] | 'all'
  flags?: readonly ('musicStudio' | (string & {}))[]     // all must be on
  needs?: readonly Need[]                                 // evaluated like commands' needs
}
export interface Compatibility {
  minProjectVersion?: number                              // project file version (types.ts) the entry needs
  mediaKinds?: readonly MediaKind[]                       // e.g. a previewer for 'video'
}
export interface Lifecycle {
  /** Called when the entry becomes available (studio entered, profile unlocked). Returns a disposer. */
  activate?(ctx: RegistrationContext): void | (() => void)
}
export interface RegistrationContext { studio: StudioId; decoy: boolean; locked: boolean }
export type Permission = 'unlocked' | 'protected-media' | 'network' | 'audio-device' | 'filesystem-write'

export interface Registration {
  id: string                                              // stable, never renamed (persisted keys depend on it)
  version: 1
  availability: Availability
  permissions?: readonly Permission[]
  compatibility?: Compatibility
  lifecycle?: Lifecycle
}
export type ValidationError = { id: string; field: string; problem: string }
export interface Registry<T extends Registration> {
  register(entry: T): ValidationError[]                   // empty = registered; never throws in production
  get(id: string): T | undefined
  list(filter?: { studio?: StudioId; ctx?: RegistrationContext }): T[]   // availability + permissions applied
  validateAll(): ValidationError[]                        // run by a unit test over every built-in entry
}

// ---- studios ------------------------------------------------------------------------------------------------
export interface StudioDescriptor extends Registration {
  label: string                                           // MODE_LABEL today
  accent: { from: string; to: string }                    // design token names, not raw colours
  layoutTemplate: LayoutTemplateId
  bar: StudioBarSlots
  transport: 'preview' | 'audio' | 'linked'               // which clock drives the TransportSurface (transportAuthority.ts)
  accepts: readonly MediaKind[]                           // what can be imported/dropped in this studio
  emptyActions: readonly string[]                         // command ids (workspaceMode.ts ADD_ACTIONS today)
}

// ---- workspace regions, templates, docking, persistence -------------------------------------------------------
export type RegionId = 'left' | 'right' | 'bottom' | 'center' | 'lower' | (string & {})
export interface RegionSpec { id: RegionId; min: number; max: number; default: number; foldable: boolean }
export type LayoutTemplateId = string
export interface LayoutTemplate {
  id: LayoutTemplateId
  regions: readonly RegionSpec[]
  defaultPanels: Readonly<Record<RegionId, readonly string[]>>   // panel ids per region
}
export interface RegionState { size: number; hidden: boolean }
export interface WorkspaceLayout {                        // the in-memory shape; adapters map today's UiPrefs to it
  template: LayoutTemplateId
  regions: Readonly<Record<RegionId, RegionState>>
  sections: Readonly<Record<string, boolean>>
  detached: readonly WindowKey[]                          // WindowKey = 'panel[:section]', unchanged
}
export interface LayoutPersistence {
  load(studio: StudioId, mode: 'quick' | 'advanced'): WorkspaceLayout        // from settings (legacy shape via adapter)
  save(studio: StudioId, mode: 'quick' | 'advanced', l: WorkspaceLayout): void // no-op unless mayWrite(session)
}

// ---- panels (makes shared/panelRegistry.ts live) ---------------------------------------------------------------
export interface PanelRegistration extends Registration {
  title: string
  region: RegionId                                        // default region
  minSize: { width: number; height: number }
  sections: readonly string[]
  popOut: 'view-ready' | 'docked-only'                    // replaces the separate VIEW_READY list
}

// ---- studio bar ------------------------------------------------------------------------------------------------
export interface StudioBarSlots {
  identity: 'project-name' | 'none'
  centre: { kind: 'pages'; pages: readonly { id: string; label: string; command: string }[] } | { kind: 'transport' } | { kind: 'none' }
  status: readonly ('estimate' | 'jobs')[]
  actions: readonly string[]                              // command ids, primary first (e.g. 'export.open')
  hideOrder: readonly string[]                            // which items go to "More" first as width shrinks (headerLayout)
}
// The page pill (left) and the AI button are framework-owned and never declared by a studio (owner rules).

// ---- transport -------------------------------------------------------------------------------------------------
export interface TransportState { playing: boolean; recording?: boolean; position: number; unit: TimeUnit; loop?: { from: number; to: number } }
export interface TransportSurface {
  subscribe(cb: () => void): () => void
  get(): TransportState
  commands: { playPause: string; stop: string; back: string; forward: string; record?: string; loop?: string }  // command ids
}

// ---- timeline primitives (B4, G3; only TimeAxis is used by the slice) ------------------------------------------
export type TimeUnit = 'seconds' | 'samples' | 'ticks'
export interface TimeAxis {
  unit: TimeUnit
  pps: number                                             // pixels per unit-second equivalent, as today
  scrollX: number
  toPx(t: number): number
  fromPx(px: number): number
  zoomAround(anchorPx: number, factor: number): void
  fit(duration: number, widthPx: number): void
}
export interface AxisStore { get(): TimeAxis; subscribe(cb: () => void): () => void; patch(p: Partial<Pick<TimeAxis, 'pps' | 'scrollX'>>): void }
export function linkAxes(a: AxisStore, b: AxisStore, convert: { aToB(t: number): number; bToA(t: number): number }): () => void
export interface Tick { at: number; major: boolean; label?: string }
export type TickFormatter = (t: number, major: boolean) => string
export function rulerTicks(axis: TimeAxis, widthPx: number, format: TickFormatter): Tick[]
export interface SnapProvider { candidates(fromT: number, toT: number): readonly number[]; radiusPx: number }
export function snapTo(t: number, providers: readonly SnapProvider[], axis: TimeAxis, bypass: boolean): number

// ---- media, previews, importers, exporters ----------------------------------------------------------------------
export type MediaKind = 'image' | 'gif' | 'video' | 'audio' | 'midi' | 'sampler-patch' | (string & {})
export interface MediaTypeRegistration extends Registration { kind: MediaKind; extensions: readonly string[] }   // main keeps classification
export interface PreviewRegistration extends Registration {
  kind: MediaKind; surface: 'thumb' | 'hover' | 'audition' | 'monitor'
  protectedSafe: boolean                                  // false => never offered for protected items (no plaintext on disk / shared cache)
}
export interface ImporterRegistration extends Registration { kinds: readonly MediaKind[]; dialogFilters: readonly { name: string; extensions: readonly string[] }[]; channel: string } // channel = existing ipcGuard'ed IPC
export interface ExporterRegistration extends Registration { studio: StudioId; outputs: readonly string[]; estimate: 'project' | 'music' | 'split' | 'none'; command: string }
```

## 4. Rules
1. **Where registries live.** They live in `src/shared` and are pure. Main-process handlers stay behind `ipcGuard`. A registry entry describes a handler and never grants one. The renderer cannot widen what main accepts: media classification stays in main.
2. **Engines are independent.** Engines (`preview/`, the audio service and its model wrappers) never import `components/` or registry UI bindings. Headless use runs the pure registries without React.
3. **Persistence.** New persisted state goes through `LayoutPersistence`, which checks `mayWrite` (decoy/locked) and is profile-scoped. No new `localStorage` keys for layout.
4. **Stable ids.** Ids and `WindowKey`s are never renamed. Removing an entry leaves the stored keys readable, and they are ignored.
5. **Speculation.** No speculative plugin API. `permissions` and `lifecycle` are reserved for a later plugin host, which needs its own gate and licensing review.
6. **Format changes.** Any change to a saved format (settings layout, presets, `windows.json`, shortcuts, project) goes through G4: versioned migration, automatic backup and old-file tests.

## 5. Consequences
- **Positive:**
  - New studios declare a descriptor, a template, panels and bar slots instead of adding branches to `Header`/`AdvancedView`.
  - Music gets docking, pop-outs and presets by joining regions.
  - Timelines share axis, ruler and snap infrastructure while keeping their editors.
- **Negative:**
  - It adds a contract layer to learn.
  - The adapters cost some code until B3 finishes.
  - It slightly increases render indirection, so a perf gate is needed (audit §6).
- **Rejected alternatives:**
  - (a) A universal timeline or layout component with studio conditionals: forbidden by the directive.
  - (b) Leave as is, with per-studio code: duplicates keep growing (audit §2), and Music stays without docking and pop-outs.
  - (c) A full rewrite of the shell: violates "adapters over rewrites" and puts parity at risk.

## 6. Validation plan
This ADR is validated by the B2 vertical slice (audit §6):
- qa:ui pr shows 0 new diffs;
- interaction checks pass;
- old settings fixtures load unchanged;
- shortcut snapshot unchanged;
- the perf check `planning/app/checks/arch-audit-perf-baseline.mjs` stays within the budgets in the audit.

If the slice fails these, the contracts are revised before G2.
