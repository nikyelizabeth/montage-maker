# UI architecture: layers and ownership

Status: adopted 2026-11-09 (task ARCH-ui-layering-and-ownership, roadmap step A3). Documents the renderer as it is today and the direction new code must follow. No code was moved for this document. Enforcement: `npm run lint:boundaries` (ratchet, see "Enforcement"). Folder-to-role map: `planning/OWNERSHIP.md`. Design language and shared patterns: `docs/design-system/PATTERNS.md`.

This sits inside the process-level areas in `docs/MAP.md` / `scripts/module-areas.mjs` (core `src/shared`, services `src/main`, bridge `src/preload`, ui `src/renderer`, audio `native/audio-service`). Those area rules still apply; this file splits the `ui` area into layers.

## The layers (top imports down; never up)

| Layer | Where it lives today (`src/renderer/src/...`) | What it is | May import | Must not |
|---|---|---|---|---|
| **shell** | `App.tsx`, `MonitorApp.tsx`, `PlayerApp.tsx`, `ViewApp.tsx`, `main.tsx`, `env.d.ts` | Composition roots for each window: wire stores, views and engines together | everything in the renderer, `src/shared` | be imported by any other layer |
| **view** (features/&lt;area&gt;/view) | `components/**` (`components/music/**` = Music Studio views), `help/**` | Screens, panels, dialogs: props in, events out | ui, model, engine, `src/shared` | call IPC (`window.api`) directly; hold persistent app state that another screen needs |
| **model** (features/&lt;area&gt;/model) | `store/**`, `navigation/**`, `selection.ts`, `inspectorBus.ts`, `scrollMemory.ts`, `useShortcuts.ts`, `appearance.ts`, `util.ts` | State, reducers, view-models, hooks, command wiring. The renderer side of services: this is where `window.api` calls belong | ui logic modules (`.ts` only), engine, `src/shared` | contain JSX; import view or shell; import `.tsx` modules |
| **engine** | `preview/**`, `text/**`, `hover/**`, `thumbQueue.ts` | Renderer-side media engines (preview compositor, text layout worker, hover preview, thumbnail queue) | model, ui logic, `src/shared` | import view or shell; import `.tsx` modules |
| **ui** (design system) | `ui/**` (tokens, primitives, components) | The shared component library (`import { Button } from '../ui'`) | `ui` only, plus `src/shared` pure helpers | import store/view/engine/shell; call IPC; hold app state |
| **services** | `src/preload` (typed bridge `window.api`) → `src/main` (IPC handlers, `ipcGuard.ts`) → `native/` | Typed IPC contracts and their implementations | (area rules in `docs/MAP.md`) | import renderer code |

`src/shared` (area **core**) is below all of these: pure types, contracts, registries (`commands.ts`, `designTokens.ts`, `workspacePreset.ts`, ...). Every layer may import it; it imports nothing from the renderer.

Mapping to the target names in the task brief: the codebase does not have `features/<area>/` folders yet. Today `components/` is the view layer for all areas and `store/` is the model layer for all areas. **Proposed — needs G1:** split both by area (`features/video`, `features/music`, `features/musicvideo`, `features/library`, `features/browser`, ...) once the framework contracts are approved. Until then, new code goes into the existing folders following the rules below.

**Proposed — needs G1:** a renderer `services/` folder of typed IPC clients (one module per bridge namespace) so that model code stops calling `window.api` ad hoc. Today `window.api` is typed by `env.d.ts` from the preload contract and called from model (allowed) and from many views (ratcheted violation).

## Where new code goes

| You are adding | Put it in | Notes |
|---|---|---|
| A new control (button variant, field, slider, menu type) | `ui/` + export from `ui/index.ts` + test in `test/uiLibrary.test.ts` + gallery entry | Design system rules: `docs/design-system/README.md`. No IPC, no store imports |
| A token (colour, space, radius, motion) | `src/shared/designTokens.ts`, then `npm run ui:tokens` | Never raw colours/px in `ui.css` |
| A screen, panel, dialog or inspector section | `components/` (Music Studio: `components/music/`) | Takes data and callbacks as props or reads a model hook; registers commands/menus/panels through the registries below |
| State shared by more than one view, persistence, undo, view-models | `store/` (navigation: `navigation/`) | No JSX. Unit-test the pure part (`test/<name>.test.ts`) |
| A call into the main process | the model module that owns that state (`store/<x>.ts`) | Views call the model function, not `window.api` |
| A new IPC channel | `src/shared` contract → `src/preload` → `src/main` handler behind `ipcGuard` | Security review rules in `docs/SECURITY.md` |
| A command, menu entry, toolbar item, shortcut | `src/shared/commands.ts` (+ `store/commands.ts` `runCommand`, `store/menuItems.ts`) | One command = one registry implementation |
| Media/preview/render logic in the renderer | `preview/` | Preview/export parity tests apply |
| A new window | a shell entry (`*App.tsx`) | New window/process = senior-engineer review |

## How a mockup board maps to components

1. Read the board (`planning/designs/concept/<Board>.png`) and split it into regions: menu row, studio bar, docks/panels, central editor, inspector, status strip, transport.
2. For each region, find the existing shared pattern in `docs/design-system/PATTERNS.md` (menu row = `MenuBar`; studio bar = `Header` + `ui/Toolbar`; inspector = `InspectorShell` + `InspectorGroup`; status = `StatusStrip`; dialogs = `ui/Dialog`; ...). Reuse it; specialise only through its props.
3. For each control inside a region, use the `ui/` component listed in `docs/design-system/README.md` ("Components and when to use which"). A control that is missing goes into `ui/` first.
4. Data the region shows comes from a model module (`store/`) through props or a hook; actions go to commands (`src/shared/commands.ts`) or model functions. The view stays presentational.
5. Board SPEC / DESIGN NOTES panels are guidance, never built into the app (CURRENT-RULES "Help text stays out of the way").
6. A region that needs a new shared pattern (not a variation of an existing one) = "New shared pattern?: yes" in the task's Platform fit = manager approval before building.

## Enforcement

`npm run lint:boundaries` (`scripts/check-boundaries.mjs`) classifies every renderer file into a layer and checks:

| Rule (as printed) | Checks |
|---|---|
| `ui (design system) must import only ui` | relative imports from `ui/` into any other renderer layer |
| `ui (design system) must not call IPC (window.api)` | `window.api` member access in `ui/` |
| `view calls IPC (window.api) directly; move it into model/services` | `window.api` in `components/`, `help/` (counted per occurrence) |
| `model must not contain JSX` | any JSX in a model file |
| `model must not import view` | model → `components/`/`help/` |
| `engine must not import view` | engine → `components/`/`help/` |
| `model/engine must not import JSX (.tsx) modules` | model/engine → any `.tsx` |
| `only entry points may import the app shell` | any layer → shell files |
| `renderer file is outside a known layer folder` | a renderer source file the classifier does not know (add it to a layer folder, or to the classifier in the same commit with a reason) |

**Ratchet.** Today's violations are recorded in `scripts/ui-layers-allowlist.json` as `{ file, rule, count }`. The check fails (exit 1) when:
- a file/rule pair appears that is not in the allowlist (new violation), or
- a count grows above its allowlisted value, or
- a count shrinks below it (the allowlist is stale: run `npm run lint:boundaries -- --update-ui-allowlist`, which only lowers counts and drops fixed entries; it never adds or raises one).

The allowlist may only shrink. Never hand-edit it upwards; fix the code instead. Baseline on 2026-11-09: **423 hits in 88 file/rule entries** (416 view→IPC in 82 view files; 3 model→view: `navigation/navState.ts` and `store/menuItems.ts` type imports, `store/playerActions.ts` imports `refreshThumb` from `components/Thumb`; 4 ui→outside: `ui/Controls.tsx` → `store/commands` and `components/usePopoverPlace`, `ui/Popup.tsx` → `components/usePopoverPlace`, `ui/Gallery.tsx` → `appearance`). `--verbose` lists every entry; `--json` adds a `layers` block to the JSON that `scripts/health/metrics.mjs` already reads.

The process-area rules (core/services/bridge/ui) stay WARN-only as before.

## Related
- `docs/MAP.md`, `docs/architecture/modules.md`: process areas and module contracts.
- `src/renderer/README.md`, `src/renderer/src/navigation/README.md`: renderer contracts.
- `docs/design-system/README.md`, `docs/design-system/PATTERNS.md`: design language and shared patterns.
- `planning/roadmap/ADDENDUM-PLATFORM-ARCHITECTURE-2026-11-08.md`: gates G1–G4.
