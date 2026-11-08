# UI component and organization audit (baseline)

Agent: Claude. Date 2026-11-07. Task UX-audit-and-feature-inventory (cp2, cp3). No visual changes were made.
Numbers come from `npm run ui:audit` (scripts/ui-audit/audit.ts, 269 files under `src/renderer/src`) and `npm run ui:inventory`. They are regex counts: good for ranking, not exact.

## 1. Component inventory (cp2)

| Kind | Count | Notes |
|---|---|---|
| `<button>` | 1067 | No shared `Button` component; styling by class: `primary` 115, `link` 107, `small` 71, `icon-btn` 48, `icon` 15, `btn` 12, `danger` 19 + `danger-btn` 5 |
| distinct button class names | 130 | long tail of one-off classes (`mixer-btn`, `export-btn`, `render-btn`, `lock-btn`, `more-btn`, `tutorial-btn`, `mu-toggle`, `sbo-arrow-btn`, ...) |
| `<select>` | 207 | native, unstyled per theme; no shared dropdown |
| checkbox (used as toggle) | 141 | `role=switch`: 0. Toggles are checkboxes or `mu-toggle` buttons (music) |
| range slider | 44 | `role=slider`: 6 (custom sliders: mixer fader, pan, trim). `.mu-slider` (music) vs native range elsewhere |
| number input / text input | 75 / 56 | |
| tabs | 4 `role=tab` | tabs implemented 5 ways: `.view-tabs`, `.tabs`, `.inspector-tabs`, `.lower-tabs`, `.browser-tabs` |
| dialogs | 59 `role=dialog`, ~55 dialog files | **No shared Dialog/Modal component**; each dialog repeats overlay + card markup (App.tsx, ProjectProtection.tsx 19 uses, ProtectionDialogs.tsx 18, LibraryView 17, LibraryTransfer 15, RenderDialog 13) |
| menus | 22 uses of Menu/ContextMenu/PanelMenu | Menu, ContextMenu, PanelMenu, Popup: four popup/menu implementations |
| tooltips | 973 `title=` vs 13 `InfoTip` | native `title` is the de facto tooltip; hover help system in `src/renderer/src/hover` is used far less |
| aria-label | 610 | icon buttons without label/title found by heuristic: 0 (good) |
| design-system docs | **missing** | `docs/design-system/` (named in CURRENT-RULES) does not exist; `docs/spec/ux-guidelines.md` is the only standard |

### Duplicated implementations
- Two transport bars: `components/TransportBar.tsx` (video) and `components/music/TransportBar.tsx` (music).
- Two slider families: native range (44) and `mu-slider*` (music) plus the custom mixer fader.
- Two toggle families: checkbox (141) vs `mu-toggle`/`mu-toggles`/`.toggle` buttons.
- Three "chip" families: `.chip`, `.chip-mini`, `.lib-chip`, `.bm-chip`, `.panel-chips`.
- Five tab strips (above) and several table classes (`summary-table`, `bench-table`, `storage-table`, `updates-table`, `estimate-table`, `lib-dup-table`, `mu-audio-table`, `midi-event-table`).

### Raw colours / sizes outside tokens
- Custom properties defined: 26 (`styles.css`); `var(--…)` uses: 826. Tokens exist for colour but **not for spacing, radius, font size or elevation**.
- Raw colour literals (hex/rgb/rgba, excluding `--var` definitions): **261**. styles.css 148, TimelineView.tsx 40, EffectSample.tsx 16 (legitimate sample colours), BackgroundFields.tsx 9, BgAreaHandles.tsx 6, music/Canvases.tsx 6 (canvas drawing), PanelMenu.tsx 4.
- Pixel literals: **2401**, 2318 of them in styles.css (single 6670-line stylesheet); components with inline px: MarkersPanel 19, TimelineView 13. No size scale token.
- Inline `style={{}}` objects: **171**: MarkersPanel 16, KeyframeLane 12, music/Arrangement 11, CommandSearch 8, StoryboardOutline 8, Storyboard 6.

### Interaction states
Global rules exist: `button:hover:not(:disabled)`, `button:disabled`, `:focus-visible` (styles.css 112, 155, 158). A per-class scan of 39 button/tab/chip-like classes found 34 without their own `:hover`, 32 without own `:focus`, 38 without own `:disabled`; most are covered by the global rules, so the real gaps are non-`<button>` controls (`.mu-slider`, `.chip` spans, `.browser-tab`, `.section-toggle`, tabs with `role=tab`) and custom `[role=slider]` focus rings. Verify per control in the QA gate (`qa:ui`), not by source scan. `role=switch` is absent: toggles do not announce on/off to screen readers.

### Inconsistent behaviour between studios
- Video timeline and music arrangement use different selection/zoom/scroll implementations (TimelineView vs music/Arrangement) with similar gestures; shortcut scopes (`video|music|piano`) keep keys apart but bare keys differ (Space/S/Delete).
- Music panels are hidden behind the `musicStudio` flag and use `mu-*` classes; video inspector uses `InspectorShell`/`InspectorGroup`. Music Inspector (`MusicInspector.tsx`) does not share those.
- Player shortcuts (`player.*`, 49 commands) share keys with the editor (Space, `,`, `.`, C, M, K); separation relies on the dispatch `ids` filter, not the registry. Same-scope "conflicts" listed in the inventory are by design only if each window passes its own id list: add a registry test.

### Ranking by impact (for 3435f2/f3/g*/h*)
1. No shared component library or design-system doc (Button, Dialog, Select, Toggle/switch, Slider, Tabs, Menu, Tooltip). Highest leverage: 1067 buttons, 59 dialogs, 207 selects.
2. Missing non-colour tokens (spacing, radius, type scale, elevation, motion) and 2318 raw px in one stylesheet.
3. Dialog duplication (55 files) and four menu/popup implementations.
4. Tab/chip/toggle/slider families duplicated across studios (music vs video).
5. Tooltips: `title=` (973) vs InfoTip/hover system (13): unify behind one Tooltip.
6. Accessibility: no `role=switch`, 6 `role=slider`, 4 `role=tab` vs 5 tab strips.
7. 171 inline styles and 261 raw colours (most in TimelineView and styles.css).

## 2. Organization audit (cp3)

Menu model (`src/shared/menuModel.ts`): 13 top menus, 102 entries, **maximum depth 2 (menu > submenu > item)**: no menu deeper than 2 levels. Only submenus: File > New, File > Export (both empty while `musicStudio` is off, so left out).

| Menu | Entries | Note |
|---|---|---|
| File | 17 | longest top section; Browser items (New Browser window, New private window) sit in File with no Browser menu |
| View | ~19 | mixes studio switch, mode, workspace, panels and window actions with Window menu; `view.expandSections/collapseSections` duplicated in Timeline menu |
| Security | 12 | seven project-password items plus four profile items in one flat menu |
| Timeline / Trim / Clip | 11 / 9 / 5 | `timeline.split` and `timeline.duplicate`/`delete` appear in both Trim/Clip and Edit: three paths to the same command (intended redundancy but confuses discoverability) |
| Window | 10 | pop-out, presets, positions: ok, group with View > presets |

### Hidden / undiscoverable (Ctrl K only, 67 of 163 commands have no menu entry)
- Player: all 49 `player.*` commands (menu-less; reachable only from the Player window/keys and Ctrl K). The Media menu has only "Open file".
- Music: `music.deviceSetup`, `music.addAudio`, `music.playStop`, `music.loopToggle`, `music.locateBack/Forward`, `music.deleteClips`; piano roll `piano.*` (9). No Music menu exists even though Music Studio is a first-class studio.
- Video: `media.fromLibrary`, `section.text`, `section.effects`, `section.notes`.
- Browser: `browser.privateToggle`, `browser.history` (History is only a panel + Ctrl H).
Full list: `planning/reports/UI-FEATURE-INVENTORY.md` ("Reach summary").

### Proposed regrouping (no removal)
1. Add a **Music** menu (device setup, add audio, play/stop, loop, locate, delete clips) and a **Player** submenu or menu (49 commands grouped Playback / Audio / Compare / Marks / Send-to); both keep Ctrl K and shortcuts.
2. Add a **Browser** menu (new window, private window, Private Browsing toggle, History) and remove nothing from File (keep as aliases).
3. Split Security into Profile (lock, sign out, security, profile) and Project (password items); same ids.
4. Fold Trim + Clip into Edit sub-sections or keep as-is but make Edit the canonical home; keep the other paths.
5. View: studio / mode / workspace / panels in four groups; presets stay dynamic.
6. Surface section commands (`section.*`) and `media.fromLibrary` in an Insert/Media menu.
7. Primary action placement: Export is a File menu item and a header button; Save is File only plus Ctrl S (verify the header shows save state; see the screenshots); the Studio switcher (Video / Music / Combined) sits in the header, good.
8. Toolbar: Header has 3 `tool-btn` and `icon-btn` clusters (Header.tsx 517 lines) with a `compact` tabs mode; overflow behaviour is part of the responsive findings in `UX-audit-and-feature-inventory.md`.

### Per-surface notes
- Home/Hub: tiles generated from `hubTiles` and filtered by registry (consistent, good model for other surfaces).
- Video studio: sections (Text, Effects, Notes, Panels, Layers, Audio, Layout) in the Inspector; deep per-section controls are not in the registry; proposed: register section toggles (already `section.*`).
- Music studio: transport, mixer strips, piano roll, lower panel tabs; controls registered only for transport and piano.
- Library / Convert / Split-Trim / Jobs / Browser: each owns a local toolbar; Library has the most buttons (LibraryView 17 dialogs/popups, LibraryTransfer 15).
- Live / Capture / Image / Documents studios: not present in code as views (Phase 1.7+ roadmap); nothing to inventory yet.

## 3. Responsive / multi-monitor sweep (cp4)

Check: `planning/app/checks/ux-audit-responsive.mjs` (run through `planning/hw.ps1 check`). Fresh profile, empty project, `musicStudio` flag on. Nine configurations (`size@scale`): 1024x640@1, 1280x800@1/1.25/1.5, 1366x768@1.25, 1920x1080@1/1.5, 2560x1080@1, 3840x2160@2. Per configuration it visits Home and the six view tabs (Montage, Library, Convert, Split / Trim, Jobs, Browser), reporting controls with clipped text, controls outside the window, and controls under 20 px. Screenshots: `planning/app/shots/uxa-<view>-<size>-s<scale>.png` (one per view per configuration).

Results (real output, 9 configurations x 7 surfaces):
- **Clipped or off-window controls: 0** in every configuration and view. The header never overflowed horizontally (scrollWidth = clientWidth everywhere, including 1024x640).
- **Controls under 20 px**: Home, Library, Split / Trim, Jobs, Browser: 0. Montage: 2 to 3 (the "About Media" and "About More layout options" help buttons at 18x18, the "subfolders" checkbox label 77x19), but **15 at 1280x800@1.5 and 16 at 1920x1080@1.5** (e.g. "Reverse" 32x20), so 150% scale gives the most small targets in Montage. Convert: 6 (checkbox labels 17 to 19 px high: "subfolders", "only show HEIC/HEIF photos", "select all matching (0)").
- Targets of 17 to 20 px are below the usual 24 px minimum; fix with a shared control-size token (3435g*).

Not covered (untested; for the follow-up tasks): Music and Combined studios at these sizes (the mixer is covered at 1280x800 and 3840x2160 by `mx1b2-strip-features` and `harness:shot`), a project with media loaded (dense timeline and inspector), dialogs, Settings, the Lock/Login screen, 200% scale at laptop sizes, and multi-monitor moves. Sizes are given to `MM_TEST_WINDOW_SIZE`; scale uses `MM_TEST_DPR`.

### Pop-out and docking paths (from code and inventory)
- Commands: `window.dockAll`, `window.monitorsAtOnce`, `window.rememberPopouts`, `window.arrange`, `window.resetPositions`, `window.reset`, `window.savePreset`, `window.managePresets`, `window.restoreDefault` (Window menu) and `player.detach` ("open in its own window").
- Components: `PopOut.tsx`, `DetachedRail.tsx`, `PlayerDock.tsx`, `PlayerApp.tsx`, `MonitorApp.tsx`, `ViewApp.tsx` (separate renderer entry points). Existing checks: `d34-*`, `bx-2*`, `tl-detached.mjs`, `ui7d-*`, `f5-09-detached.mjs`.
- Pop-out shortcuts are limited to `edit.undo`, `edit.redo`, `security.lockNow` (`POPOUT_SHORTCUTS`).
