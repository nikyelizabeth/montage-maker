# UI (`src/renderer`)

## Where to start

1. Module contract: [`src/renderer/README.md`](../../src/renderer/README.md)
2. **Layering (authoritative detail):** [`docs/ARCHITECTURE-UI.md`](../ARCHITECTURE-UI.md) — this page summarises; prefer that file for import tables and enforcement.
3. Design system: [`docs/design-system/README.md`](../design-system/README.md), [`docs/design-system/PATTERNS.md`](../design-system/PATTERNS.md)
4. UX guidelines: [`docs/spec/ux-guidelines.md`](../spec/ux-guidelines.md)
5. Folder ownership: [`planning/OWNERSHIP.md`](../../planning/OWNERSHIP.md)

## Layout and shells

Composition roots (shell layer — nothing may import these except the entry):

| File | Window |
|---|---|
| `src/renderer/src/App.tsx` | Editor / studios |
| `src/renderer/src/MonitorApp.tsx` | Monitor |
| `src/renderer/src/PlayerApp.tsx` | Player |
| `src/renderer/src/ViewApp.tsx` | View / workspace replica |
| `src/renderer/src/main.tsx` | Bootstrap |

Studios share one project model with specialised tools. User-facing “Music Video” studio keeps internal id `combined`. Menu row on every app screen: File Edit View Media AI Tools Window Help (no top-level Player/Browser/Security menus — items live under Media / Tools / Preferences).

## Layers (do not import upward)

| Layer | Today’s folders | May import | Must not |
|---|---|---|---|
| shell | `*App.tsx`, `main.tsx` | everything in renderer + shared | be imported by others |
| view | `components/**`, `help/**` | ui, model, engine, shared | call `window.api` directly; hold cross-screen persistent state |
| model | `store/**`, `navigation/**`, hooks | ui logic (.ts), engine, shared | JSX; import view/shell |
| engine | `preview/**`, `text/**`, … | model, ui logic, shared | import view/shell / `.tsx` |
| ui | `ui/**` | ui + shared helpers only | IPC, store, app state |

Full rules and ratchet: [ARCHITECTURE-UI.md](../ARCHITECTURE-UI.md). Enforcement: `npm run lint:boundaries`.

## Stores and navigation

- Project / history: `store/project.ts` (+ ops)
- Commands runner: `store/commands.ts`, menu wiring `store/menuItems.ts`
- Page/studio changes: **only** `navigation/` (see its README)
- Appearance, selection, inspector bus: sibling modules under `store/` / root renderer src

IPC belongs in **model**, not view. Views take props / hooks and fire commands.

## Shared components / design system

- Import controls from `src/renderer/src/ui` (export barrel `ui/index.ts`).
- Tokens live in `src/shared/designTokens.ts` — run `npm run ui:tokens`; no raw colours/px in one-offs.
- Missing control → add to the library + `test/uiLibrary.test.ts` + gallery first.
- Brand: A1 Sharp Peaks + MONTAGE MIRAGE wordmark; A4 tile for icons (see CURRENT-RULES brand section).

## Commands (Ctrl K)

- Registry: [`src/shared/commands.ts`](../../src/shared/commands.ts)
- Ctrl K opens Command Search on every screen; Ctrl+Shift+P remains a second search key.
- Register toolbar/menu/context/panel entries through shared registries so they appear in search and customization.
- One command = one implementation; multiple access points are fine, duplicate on-screen controls are not.

## Help pages

- In-app: `src/renderer/src/help/**` + topic ids in `src/shared/help.ts` / `helpTopics.ts`
- Offline Markdown (HD-3): `src/shared/offlineHelp.ts` + generated `offlineHelpPages.generated.ts` (`npm run help:offline:gen`); opened from Guides and Ctrl K
- Static docs: `docs/help/`
- User-visible features need a current help page (+ harness screenshots where relevant). Long explanations stay behind “?” / help — not permanent on-canvas essays.

## Accessibility

- Prefer real controls with visible focus; aria patterns live with `ui/*`.
- Keyboard coverage: `test/a11yKeyboard.test.tsx` (and follow-on Narrator/NVDA work tracked separately).
- All themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast, System) must keep readable contrast and visible selection/meters/focus.
- Taskbar-safe: menus/popovers stay in the display work area.

## How to change X safely

| Change | Put it in |
|---|---|
| New control / token | `ui/` + tokens pipeline |
| New screen / panel | `components/` (Music: `components/music/`) + registries |
| Shared state / IPC call | `store/` model module |
| New IPC | shared contract → preload → `ipcGuard` ([main-process.md](main-process.md)) |
| New window | new shell `*App.tsx` + senior-engineer review for process/window architecture |

Mockup SPEC panels are builder guidance — never ship them as UI chrome.

## How it's tested

- Unit/model tests under `test/`
- `npm run lint:boundaries` for layer imports
- In-app: `planning/app/checks/*` via `planning/app/start.ps1` / `planning/hw.ps1`
- Visual: `npm run qa:ui` (release gate for PR matrix; see [harness-and-tests.md](harness-and-tests.md))
- Window mode: `MM_TEST_WINDOW_MODE=desktop` (lane A/C default after 3499t); real-click may use foreground

## Rules you must not break

- Layer import direction; views don’t call IPC.
- Commands own undo; Quick mode never hides data.
- Locked/private content not retained in previews.
- Never remove/disable existing features only for looks — reorganize.
- Say **Private Browsing** / Private window only — never another browser's term (test/browserPrivate.test.ts enforces this).
