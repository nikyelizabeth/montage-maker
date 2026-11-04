# 1.6.2 UI cleanup: audit and plan (UI-0)

Date 2026-11-04. Baseline: 1.6.1 (`develop` at 75bfb37). Authority: `planning/roadmap/DIRECTIVE-2026-11-04.txt` §B, `RECONCILIATION-2026-11-04.md`, `DECISIONS-2026-11-04.txt`.
Rule for every step: refine, don't rebuild; no control is removed (see `docs/spec/2026-11-04-ui-inventory.json`, the preservation list UI-7b tests against); reuse `src/shared/commands.ts`, ops/undo, stores and existing import handlers; nothing from locked/hidden areas in new UI.

## 1. How the audit was done
- Script `planning/app/checks/ui0-run.mjs <1280|1920>` (fresh isolated instance, 60-item project built by `fresh.mjs`, Library with 5 nested folders and 15 items, all menus opened, Quick steps 1-5, Properties scrolled full length docked and detached). Shots: `planning/app/shots/162-ui0-<1280|1920>-*.png`; metrics in `162-ui0-*-log.json`; DOM harvest `162-ui0-1920-props-harvest.json`.
- The test machine's window is 5120x1440 when maximised; the script leaves fullscreen and resizes to 1280x720 / 1920x1080 (only those two sizes are trustworthy; the first 1920 shots in that session, taken at 5120 wide, were overwritten by the second run). DPR 1.5 was not run (no layout is changed by this task; UI-2 and UI-11 must run it).
- `planning/roadmap/owner-shots/` does not exist: **no owner screenshots were available**, none referenced.
- Not captured: native `title` tooltips (CDP screenshots do not show them; the title texts are listed in the log), the Properties card for a selected clip/overlay/text (needs a selection; covered by the source inventory only), Convert/Split/Browser workspaces (out of scope).

## 2. Measured facts
| Fact | 1280x720 | 1920x1080 |
|---|---|---|
| Properties scroll height (all sections open, no selection) | 3587 px in a 428 px view = **8.4 screens** | 3587 in 816 = **4.4 screens** |
| "Layout and panels" section height | 2388 px = 67% of the stack (64 panel buttons, 15 layout tiles, panel block) | same |
| Advanced centre (Preview) | 508 x 459 px (Fit 37%) | 1148 x 847 |
| Advanced Library column | fixed 420 px, 2 cards per row, ~176 px cards | same |
| `<select>` elements in the Library column with 60 items | 11 | 13 (one filter select per visible card) |
| Header (menu row + workspace row + toolbar row) | about 84 px tall, 3 rows | same |
| Properties pop-out | one 460x700 window; same stack, 700 px of 3587 | |

## 3. Problems found (ID, evidence) and where each is fixed
### Project Media
- **M1 Per-card filter dropdown**: every card carries "Filter: global" select + seconds input + rename pencil + remove ✕ + "shared" chip (`MediaLibrary.tsx`, shot `*-advanced-media.png`, `*-quick-step1.png`). 60 cards = 60 selects. -> **UI-3**.
- **M2 Toolbar wraps to 4-5 rows and eats the column**: (Add files / Add folder / From Library / subfolders / Randomize / Remove duplicates / Clear) + (search / Photos / GIFs / Videos / More filters) + (Sort / Group / Where it is used) + (All / Shared / Panel) + (select all / Assign shown). About 330 of 459 px at 1280 in Advanced, so only one row of cards is visible. -> **UI-4**.
- **M3 Cards are small and the grid is cramped in Advanced** (2 per row); no size slider or view modes (the Library workspace has them). -> **UI-3**.
- **M4 No unobtrusive badges**: type chip, index number, "shared" are all drawn on the thumbnail; no used/unused, missing or lock badge on the card face. -> **UI-3**.
- **M5 Empty state** is a dashed box with two grey lines (`*-empty-montage-quick.png`); no icon, no primary Import action in the box (Add files sits above it, with Randomize / Remove duplicates / Clear shown disabled). -> **UI-4**.
- **M6 Scale**: 60 items already scroll the Quick step 1 card (4 rows visible); thousands are unproven. -> **UI-5**.
### Library workspace
- **L1 Tree has no breadcrumbs / current-location line; nested folders mix yellow folder icons with colour swatches** (`*-library.png`: Family has no swatch, children do). -> **UI-6**.
- **L2 Copied vs referenced is a 9 px "copy" chip on the thumbnail only; project-vs-Library distinction is not stated anywhere in the view.** -> **UI-6** (a "Library (kept on this computer)" header line and a source badge: Copied / Referenced path).
- **L3 Toolbar is 3 rows** (title + import buttons; search + type + state + star; sort + group + view toggles + size + select/Add to project/Find duplicates/Selected). -> **UI-6**.
- **L4 Toast ("Imported 4 files.") overlays the bottom row of cards.** -> **UI-6/UI-12** (dock toasts to a corner that does not cover content).
- **L5 Empty Library** is a left-aligned text wall with the Create button below the fold of the text (`*-empty-library.png`). -> **UI-10**.
### Properties / Inspector
- **P1 One 3587 px stack** (section order Clips, Overlays, Titles & text, Layout and panels, Effects, Sound, Item length, Export settings, Several videos). -> **UI-7a/7b**.
- **P2 "Clips" with nothing selected is a 140 px help paragraph at the top**; the content for the actual selection is hidden until a clip is picked. -> **UI-7a** (selection-aware header).
- **P3 Export settings and Several videos sit at the bottom of Properties** (3 screens down at 1280). -> **UI-8** (Export step/workspace) with Properties keeping a one-line summary + "Open export settings".
- **P4 Two icon buttons on each of 9 section headers** (About `i`, pop-out `⧉`) plus the region-level ones: 20+ repeated icons, no text. -> **UI-7a** (one "…" menu per section).
- **P5 Scope is implicit**: panel block in "Layout and panels" says "Name for panel 1 / in this scene", Item length is project-wide, per-panel lengths are labelled only by long tooltips. -> **UI-7c** (scope chip row: This clip / This scene / Panel / Project, inherited vs local badge).
- **P6 No search, pin, or reset-to-default** anywhere. -> **UI-7a**.
- **P7 64 panel buttons in a grid (`P1..P64`)** are the selector for the panel block; unusable at 64, tiny at 1280. -> **UI-7b** (panel picker as a dropdown + prev/next + "Selected in preview", grid only up to 16).
- **P8 Pop-out Properties is a 460 px wide strip with the same stack** and a tab ("Dock back") that shows the file path as the title (truncated). -> **UI-13**.
### Quick mode
- **Q1 The five steps are a text strip with small number circles; the active step has no strong marker and no completion state** (`*-quick-step*.png`). -> **UI-9**.
- **Q2 Steps 1+2 appear on one screen as two cards, step 3 inside the right column, scroll position jumps when the step is changed** (right column scrolled to "3 · Music" while the left card keeps step 1). -> **UI-9**.
- **Q3 Quick step 1 repeats the full Advanced media toolbar and cards (M1/M2).** -> comes free from UI-3/UI-4; **UI-9** adds a "Recommended" default line.
### Header, menus, toolbar
- **H1 Header is 3 rows, about 84 px** at 1280. Target in the roadmap: <= 56 px at 1280 by wrapping/overflow. -> **UI-2**.
- **H2 Active tab**: Montage/Library are purple filled pills (clear); Quick/Advanced is a segmented control where the inactive half has no border and reads as plain text; Library-tab shows a different undo/redo arrangement (no Save/Import toolbar) which is correct but unannounced. -> **UI-2** (same active style for both groups; add `aria-current`/outline for contrast).
- **H3 Open menu items are covered by their own tooltip**: Clip menu, hovered "Split at playhead" tooltip sits on the next item (`*-menu-Clip.png`). -> **UI-2/UI-11** (tooltip offset, longer delay).
- **H4 Text sizes**: Timeline track labels and the Timeline ruler about 9-10 px; card meta, hints about 10-11 px; Section summaries truncate with "…" (Layout "Single panel fi…"). -> **UI-1** (type scale tokens, min 12 px) and **UI-11**.
- **H5 Menu bar disabled/hover/active states** are subtle (disabled "Remove from timeline" is grey on dark). -> **UI-2**.
- **H6 Toolbar not responsive**: at 1280 the toolbar row shows Save/Import/Folder/Text/Effects/Audio/Focus; the overflow menu exists in the header but Timeline toolbar and the Library column toolbars wrap instead (M2, Timeline toolbar wraps to two rows with the "Library or settings changed" warning). -> **UI-2** (header/toolbar) and **UI-4/UI-6** (view toolbars).
- **H7 Jobs view layout is broken at 1280**: the "Hide app" button sits on top of the "When all jobs finish" label (`*-empty-jobs.png`). -> **UI-10**.
### Empty states
- **E1 Timeline empty**: tracks with "(0)" and no guidance. -> **UI-10**.
- **E2 Jobs empty** is one grey sentence. -> **UI-10**.
- **E3 Montage empty (Advanced)**: black preview, disabled transport, same dashed Media box. -> **UI-4/UI-10**.
### Appearance
- **A1 Colours are hard-coded in `styles.css`** (about 5,900 lines; one dark scheme; purple #7c5cff-like accent), no light theme, accent not switchable. -> **UI-1**.
- **A2 Detached windows** reuse the same stylesheet but have no dock indicator in the main window except a rail (`DetachedRail`). -> **UI-13**.

## 4. Concrete layouts per step
### UI-1 Tokens, themes, accents
- Introduce CSS custom properties in `styles.css` `:root` (`--bg-0..3`, `--fg-0..2`, `--border`, `--accent`, `--accent-fg`, `--focus`, `--danger`, `--warn`, `--ok`, type scale `--fs-xs 12px, --fs-sm 13, --fs-md 14`) and replace literals by mechanical search (no layout change). Themes `[data-theme="dark|light"]` plus `prefers-color-scheme` for "System" (live via `matchMedia` listener, no restart). Accent set: purple (default), blue, teal, green, pink, orange, graphite as `data-accent`. Setting in Preferences > Appearance, stored in app settings (not per profile in the locked profile chooser, so a locked profile's choice does not leak before unlock). Preview and export never use tokens. Detached windows read the same setting.
- Test: a source test that no new hard-coded hex remains in touched files; contrast ratio check for text tokens in both themes.
### UI-2 Header, menus, toolbar
- Header becomes **2 rows at 1280, one row at >= 1700**: row 1 = brand, menus, project name/save state, Lock; row 2 = workspace tabs, contextual toolbar (collapsing into a "More" menu from the right in priority order: Focus, Audio, Effects, Text, Folder), Quick/Advanced, Undo/Redo, Estimate, Export, Assistant. Height <= 56 px per the roadmap target at 1280 (measured by a check on `.topbar`/header).
- Active workspace tab: filled accent pill + underline; Quick/Advanced: same pill style with a visible 1 px border on the inactive half.
- Menus: 28 px item height, visible disabled style (60% fg), hover/active = `--bg-3`, accelerator column right-aligned, separators grouping; tooltip placed to the right of the item with 600 ms delay.
- Every menu item still resolves to the same command in `commands.ts`; command-agreement test over the menu model (exists for 1.6.1 menus; extend).
### UI-3 Media cards
- Card = thumbnail + one-line truncated name (full name in `title` and details) + overlay badges: type (corner), duration, used/unused dot, missing ⚠, lock. Hover reveals a small action strip: ⋯ menu (Rename, Length, Filter…, Replace, Remove, Reveal), ✕. **The per-card filter and length controls move into the ⋯ menu / the selection-aware Inspector "Media item" card (UI-7b) and the existing batch filter ("Apply filter to selected") stays; nothing deleted, same store fields (`filter`, `durationOverride`).**
- Views: Comfortable (default, 160 px), Compact (110 px), Detailed (card + 2 meta lines), List (row); size slider; choice remembered per window (not in the project file).
### UI-4 Media toolbar and empty state
- Three groups on one row, overflowing to "…" at < 520 px: **Import** (split button: Add files, Add folder, From Library…; "subfolders" checkbox inside the menu), **Find** (search, Type chips, filter popover = More filters + Where it is used + Shared/Panel scope, Sort, Group), **Manage** (Randomize, Remove duplicates…, Assign shown to panels…, Clear, selected-item actions when a selection exists).
- Empty state (centered, replaces dashed box): icon, "Start with your media", "Drag photos, videos or whole folders here, or use Import", primary **Import media** (same handler as Add files), secondary "From Library…", plus the same drop zone (existing drop target; audio dropped goes to Music as today).
### UI-5 Performance
- Reuse `VirtualGrid.tsx` for the card grid; `React.memo` per card keyed by item id + version; thumbnail loading queue with cancel on scroll-out; measured at 5,000 items (scroll frame time, mount count) in a `planning/app/checks` script; report numbers.
### UI-6 Library
- Left tree keeps sections (All media, Favourites, Recently used, Finished exports, Not in a folder, Folders, Protected, Collections, Smart). Add a **breadcrumb bar** (Library > Holidays > Beach) above the grid, a persistent one-line banner "Your Library: kept on this computer, shared by all projects. Project media only points here." and per-item source badge **Copied** / **Linked** (path in details). Folder icons: one icon style, colour swatch as a small dot.
- Toolbar two rows max: row 1 title + count + Import / Import folder / Suggestions; row 2 search, filters popover, sort, group, view/size. Selection actions in a bar that appears only when something is selected (Add to project, Move, Tag, Delete, Find duplicates).
- Locked/hidden areas: no names/counts/thumbnails/tooltips until unlocked (existing rule; add a test over the new breadcrumb and badges).
### UI-7a Inspector framework
- Properties panel gets a **header with the selection title** ("Clip photo01.png", "Panel 3 · Scene 2", "Project"), a search box, a category tab strip (only applicable ones): **General, Transform, Media & Timing, Layout, Effects, Color, Audio, Text, Background, Export**. Inside a category: collapsible sections (state kept in `scrollMemory`/panel state across dock/undock and selection changes), per-control reset ("↺" when different from default), pin (★) to a "Pinned" strip at the top, one "…" menu per section replacing the About/pop-out icon pair.
- No selection -> "Project" overview (name, size, fps, length, panel count, media/music counts, warnings) with links to the global categories.
### UI-7b Migrate controls
- Mapping (section -> category): Clips -> Media & Timing (length, flip, crop), Effects (filter), Color; Overlays -> Layout (overlays) ; Titles & text -> Text; Layout and panels: layout presets/gap/background/framing -> Layout (Scene scope); panel name/opacity/border/corner/shadow/hide/delete -> Layout (Panel); panel media/lengths/randomize/mirror/offset -> Media & Timing (Panel); panel background -> Background; Effects -> Effects and Background; Sound -> Audio; Item length -> Media & Timing (Project); Export settings and Several videos -> Export (UI-8).
- **Preservation test**: loads `2026-11-04-ui-inventory.json`, renders Properties for each selection kind (none, clip, panel, scene, text, overlay, background layer, audio) and asserts every `sourceScan` control name/`domSeen` label is reachable (in DOM after expanding its category) and that its patch key is unchanged. 77 scan entries have no extracted name (icon-only/dynamic labels); the test keys those by `source` symbol, and UI-7b updates line numbers when moving code (they are the identity of the control, not a count).
- Panel picker (P7): dropdown + stepper; grid only <= 16 panels.
### UI-7c Scope and multi-select
- Scope chips at the top of a category: This clip / This scene / Panel / Project, showing which is editable; inherited vs local shown as a badge with "Reset to inherited". Multi-select shows "(mixed)" values. No change to stored override semantics.
### UI-8 Export in Export
- Export step (Quick step 5) and the Export dialog hold Size, FPS, Quality, Several videos; Properties > Export shows a summary line and "Open export settings". Advanced-only frame rates stay Advanced-only.
### UI-9 Quick mode
- Step strip: active step = accent pill; done steps get a check; steps with a warning get a ⚠ (e.g. no media, music missing). One step per screen below 1500 px, steps 1+2 side by side only when >= 1500 px; Preview gets the free area. "Recommended" defaults line per step; advanced options collapsed under "More options".
- Switching Quick/Advanced never changes project data (test: serialise before/after). A Quick action that would overwrite advanced configuration (custom layout, keyframes later) shows a confirm with "Keep my settings" as the default and one undo step.
### UI-10 Empty states and Jobs layout
- Timeline empty: centered "Add media to build your timeline" + Import (real handler). Jobs: icon + "No jobs yet. Exports and conversions appear here" + buttons to Convert/Export; fix the overlap of "Hide app" with its label at 1280. Library empty: centered card with icon, one sentence, primary Create the Library here, secondary Choose another folder.
### UI-11 Accessibility baseline
- Contrast tokens >= 4.5:1 text, 3:1 controls; visible focus ring (`--focus`) on every control; min font 12 px; `prefers-reduced-motion` honoured; labels for icon-only buttons (the 77 unnamed scan entries are the list to fix); high-contrast (`forced-colors`) smoke check.
### UI-12 Bounded QoL
- Save-state text in header already exists; add export-readiness line (missing media / no music / empty panels) beside Export; missing-media badge on cards with Relink; selection count chip; toast placement (L4). Nothing beyond this list.
### UI-13 Detached windows
- Detached Properties/Library/Timeline use the same tokens/theme; window title = "Properties" (not file path); the main window keeps a thin rail with a "Dock back" button; Preview reclaims the freed space; scroll position and open sections survive dock/undock (reuse `scrollMemory`). Checks: docked and detached at 1280x720 and 1920x1080.

## 5. Order and dependencies
UI-1 -> UI-2 -> UI-7a -> UI-7b -> UI-7c -> UI-8 -> UI-3 -> UI-4 -> UI-5 -> UI-6 -> UI-9 -> UI-10 -> UI-11 -> UI-12 -> UI-13 (as in the RECONCILIATION queue). UI-3's "Media item" Inspector card depends on UI-7a/7b: until then the filter stays reachable through the ⋯ menu. Each step: one commit `UI 1.6.2: <id> ...`, screenshots `planning/app/shots/162-<id>-*.png` at 1280x720 and 1920x1080 (DPR 1.5 where layout changes).

## 6. Risks / open points
- The inventory's `storeFields` is a heuristic regex; UI-7b must confirm each moved control's real field by reading the source.
- Conditional Properties cards (selected clip, overlay, text, effects scopes, sound panel rows) were not captured as screenshots; UI-7a/7b should shoot them with a selected item.
- Native `title` tooltips cannot be screenshotted by this harness; the "searchable tooltips" requirement needs a custom tooltip component (UI-11) to be checkable.
