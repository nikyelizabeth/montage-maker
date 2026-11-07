## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (slice A1 theme engine)
Done: A1 (theme set mirage/studio/hardware/light/gray/pink + system, legacy 'dark' -> mirage, default mirage, data-skin CSS blocks, native/window colours per theme, AA contrast + CSS parity test in test/appearance.test.ts)
Next action: A2 = Settings > Appearance live previews of each theme + High-contrast Mirage variant + reduced-motion/counter-font switch + screenshots of Settings in all themes; then slices B, C, D (write 3464b/c/d queue files).
Failing: none (typecheck + test/appearance.test.ts + test/theme.test.ts pass; full npm test not yet run)
Files in progress (uncommitted): none of mine (other dirty planning/ files pre-existed)

# Task

Status: ready
Model: sonnet
Id: UX-app-wide-design-standard
Release: 1.6.8
Lane: A
Size: large (split into 3464b/3464c/3464d follow-ups yourself, one per slice below)
Depends: UX-shared-timeline-visuals
Owns: src/renderer (all screens: styles.css tokens, appearance, components), src/shared/theme.ts + test/theme.test.ts, src/main (window background/title-bar colours only), docs/help, planning/app/checks, docs/spec
Must-not-touch: native/, export/render pipeline, security/encryption logic (visuals of lock/login screens only), saved project data (only UI prefs)

## Goal
Owner 2026-11-07 03:42 PT: the approved design standard (planning/roadmap/DECISION-2026-11-07-visual-design-standard.md, concept https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG) applies EVERYWHERE in the app - login/lock/profile screens, Home page, Library, Media Player, Browser, Convert, Jobs, Documents, Settings, Inspector, dialogs, menus, toasts, detached windows, installer/update screens where we own them - and all themes must work. Start with (default to) the Mirage theme.

## Themes
- Theme set: Mirage (DEFAULT for new and existing users unless they explicitly chose another theme), Studio Dark (flatter, denser), Hardware (stronger counter/LCD styling), Light (Mirage language on a light ground), Gray (owner 03:44 PT: neutral mid-grey surfaces, low-saturation chrome, colour mainly from track colours and the accent; readable like a classic studio grey theme), Pink (owner 03:44 PT: a pink-forward theme - deep plum/rose-tinted surfaces with pink as the dominant brand colour, distinct from Mirage where pink is only an accent; text contrast must still pass AA and track colours must stay distinguishable), plus "System" (follows OS light/dark -> Mirage or Light). Existing accent presets and custom accent keep working on every theme (pink #FF4F9A becomes the Mirage default accent; a user's saved accent is kept).
- One token set (colours, surfaces/elevation, type scale, spacing, radius, counter display style, track-colour palette) in styles.css + src/shared/theme.ts, kept in sync by test/theme.test.ts; every theme defines every token (a test fails if one is missing). Main-process window backgrounds/title bar follow the active theme (no white flash).
- Accessibility per theme: WCAG AA text contrast (automated check over token pairs), a High-contrast variant of Mirage, reduced-motion turns off the counter glow/animations, the counter font can be switched to plain.

## Slices (each one checkpointed, tested, committed)
A. Tokens + theme engine: theme set above, migration of the appearance pref (unknown/old values -> Mirage, explicit choices kept), theme tests, contrast check, Settings > Appearance shows live previews of each theme. Done when: tests + screenshots of Settings in all themes.
B. Shell: top bar with the workspace switcher, login/profile picker, lock screen, decoy/Private Browsing indicators (same safety behaviour; visuals only), Home page, Settings, dialogs, menus, toasts, context menus, Command search. Done when: harness screenshots of each screen in Mirage + one other theme, 1280x800 and 4K; privacy harness still passes.
C. Media surfaces: Library/Media pool (thumbnail badges, grid/list), Media Player (Mirage counter for timecode, transport, meters, playlist), Browser (tabs, toolbar, Private Browsing chrome), Convert, Jobs. Done when: screenshots + existing tests unchanged.
D. Documents and remaining panels: Documents editor chrome, Inspector, panels/docking/detached windows, onboarding, help viewer; then an automated "design-standard check" that flags raw colours/sizes outside tokens in renderer code (allowlist for exceptions). Done when: check passes; full npm test + all harness checks + export parity pass.

## Rules / Manager decisions
- Visual alignment only; no behaviour changes; every existing test and harness check must pass unchanged (update screenshot baselines only).
- Security screens (login, lock, decoy, Private Browsing) keep every existing safety behaviour; review them with the privacy harness after restyling.
- Write remaining slices as your own follow-up queue files (CURRENT-RULES "Finishing a task").
- Report planning/reports/UX-app-wide-design-standard.md with before/after screenshots per screen, Status: done.


Manager 2026-11-07 03:46 PT: owner wants the design standard ASAP -> moved into 1.6.8 and run right after the mixer + DAW polish (order: MX-0, MX-1, MX-1b, DAW-UI-polish, shared timeline, app-wide design + themes), before the rest of 1.6.8.

Owner 2026-11-07 04:12 PT: efficiency matters, not only looks. Roll out the shared button system, toolbar rules and layout presets from 3435g2 (UX-video-efficiency) to every screen: consistent button hierarchy, grouped one-row toolbars with overflow, context actions, tooltips + shortcut hints, fewer clicks for each screen's top jobs (list them per screen with before/after click counts in the report).

Owner 2026-11-07 04:14 PT: Home page, login/profile picker and a logo + watermark are part of this task. Concept artboards "Home page", "Login / profile picker" and "Logo concepts" in https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG.
- Home: greeting, Create cards (Video, Music, Combined, Live, Image, Document), recent projects grid with type badges and Protected marker, What's new, Library/Jobs card, Templates, global search (Ctrl K); no invented numbers (storage etc. from real data).
- Login/profile picker: profile cards, unlock card (PIN/password), Private Browsing entry, add profile, footer with version; every existing lock/decoy/Private safety behaviour kept (the decoy profile must stay indistinguishable; no hint of hidden profiles).
- Logo: use the mark the owner picks from the concepts (default A "Mirage M" until the owner chooses); export SVG + PNG app icons at all OS sizes (Windows .ico, macOS .icns, Linux png set), installer/taskbar/window icon, wordmark. The logo is our own original artwork; no fonts with restrictive licences baked into the mark (Space Grotesk and Inter are SIL OFL).
- Watermark: a very faint large mark on the Home and login backgrounds only (theme token for opacity; off in High-contrast and reduced-transparency modes).

Owner 2026-11-07 04:26 PT: logo = A1 'Sharp Peaks' mark (concept artboard 'Logo concept A, refined') with the capitals wordmark MONTAGE MIRAGE in Space Grotesk SemiBold, wide tracking (artboard 'Logo: A1 + capitals wordmark'; MIRAGE in the pinkâ†’violet GRADIENT (owner chose 2026-11-07 04:30 PT; artboard 'Logo: A1 + capitals wordmark' version 2; Home and Login artboards updated to it)). App icon = A4 tile. Layouts: one-line (header), stacked (splash/login), one-colour (print).

Owner 2026-11-07 04:35 PT: the Home page concept (artboard "Home page") is THE pattern for every hub/start screen in the suite (Home, Library, Documents, Live, Image, Capture, Sheets, Stage, Lighting, DJ home views as they arrive):
- Greeting by time of day ("Good morning/afternoon/evening, <profile name>") - owner likes it.
- Status strip in the Mirage counter style: live clock + date, editing time this week, jobs running (count + overall %), each clickable.
- "Continue where you left off" banner: last project thumbnail + type badge, what you were doing (section/tool), playhead or position, other open projects, queued exports; one Continue button that restores the exact view (workspace, selection, playhead).
- Box/card grid with colour bands and real thumbnails: Create cards (one per studio), recent projects (type badge, Protected marker), side cards: What's new, Library (real storage numbers only), Jobs (live progress bars), Templates.
- Global search bar (Ctrl K) in the top bar on every screen.
- Same treatment on the login/profile picker (owner likes it): logo lockup, profile cards, unlock card, Private Browsing entry.
- All numbers are real (from the jobs system, library index, session history); nothing invented. Protected profiles: Continue/recent items for protected projects show no title/thumbnail while locked and never leak into the decoy profile.

Owner-shared design review 2026-11-07 04:46 PT: apply planning/roadmap/DESIGN-REFINEMENTS-2026-11-07.md (sections relevant to this task are binding acceptance; responsive table section 5 applies to every screen you touch).


## Visual targets added 2026-11-07 (owner-approved)
Concept canvas https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG â€” match these artboards:
- HomeV2.dc.html: customizable Home (customize bar + presets Music producer/Filmmaker/Everything, drag-reorder and hide sections, saved per profile; big Continue preview with Resume; recent projects with sort/favourites/hover Open/Duplicate/more; resizable collapsible sidebar; Ctrl K unified search with grouped results PROJECT/MEDIA/TOOL/SETTING/COMMAND; job detail with Pause/Cancel/Show log; one icon family).
- HomeCompact.dc.html: 1366x768 layout (sidebar collapses to icon rail, Create wraps 3x2, 4 recent, taskbar-safe work area).
- LogoOptical.dc.html: logo optical sizes 64/48/32/24/16 (full 4-band reflection, simple 2-band, micro no reflection), tokens Mirage Pink #FF4F9A / Mirage Violet #9B7BFF, tuned wordmark spacing. Use the right size variant per context (taskbar/tray/favicon = micro).


Owner UI/UX directive 2026-11-07 05:05: build on 3435f1 inventory/audit, 3435f2 component library + tokens (slice A = theme engine on those tokens, do not duplicate) and 3435f3 registries. No feature removed; reachability test must pass.

## Hand-off from component library (3434e, Claude, 2026-11-07)
Not migrated, in this order (simplest first):
1. Remaining `.modal-backdrop` dialogs (`role=dialog` 24 now): SignOut-style simple ones first: UpdateNotice (2), Thumb, SmartPanel, CommandSearch (keep its own popup behaviour), KeyframeControls/MarkersPanel popups (use Popup), then ThumbnailDialog, ExportSetup, LibraryView picker, HomePage (3), SetupWizard (2), ProfileManagerDialog, PreferencesDialog, BrowserMediaDialog, App.tsx (2), TourOverlay. Do not touch encryption/password logic, wrapper markup only. Form dialogs: keep `<form id>` in the body and `<Button type="submit" form="id">` in `actions`.
2. `LibraryBackup` action row still lives in the body (`ui-dialog-actions`): move it to `actions`.
3. BrowserView tab strip: draggable tabs with nested close button, context menu and cross-window drop do not fit `Tabs`; needs a `Tabs` variant with per-tab draggable and a close action, or stays custom with a written reason.
4. `.mu-toggle` plain buttons that are not toggles (move up/down, remove, send remove in InsertStrip/Mixer) should become IconButton; `.mu-toggle` CSS can then lose the `.on` rules except the RecordInputs CLIP output.
5. Harness checks in planning/app/checks that select `.modal` / `.modal-backdrop` need `.ui-dialog` / `role=dialog` selectors for the migrated dialogs (not run in `npm test`); musicStudio strips screenshot with tone buttons was not taken.
6. `LibraryPickerDialog` (whole-Library wrapper with no title).
7. `ui:audit` still shows `input checkbox (toggle)` 127: move on/off checkboxes to `Switch` (hideLabel for table cells) and choice groups to `Checkbox`/`RadioGroup`.

## Hand-off from video efficiency (UX-video-efficiency-d, Claude, 2026-11-07)
Spec section 9 of docs/spec/2026-11-07-video-ux-efficiency.md. 25% fewer clicks is NOT demonstrated (4 of 12 jobs measured: 4, 5, 7, 12). Left: scripted paths with `planning/app/checks/ux-click-count.mjs` (restore from git; hw.ps1 deletes tracked check files after a run) for job 6 transition (open Effects, expand the collapsed palette section, click a transition chip), job 8 keyframe (property diamond, not the "Expand the keyframe lane" toggle), job 9 colour/LUT (clip colour control), job 10 Music + beat sync, job 11 audio level (needs a video fixture, e.g. videos/clip01.mp4). Job 7 must be re-checked in Advanced mode. No other 3434x follow-up exists.
