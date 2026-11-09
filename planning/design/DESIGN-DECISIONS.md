# Design decisions log (UX philosophy, owner 2026-11-08)

Every meaningful deviation from an approved board, and every Flexible-tier UX change, gets one entry. Newest first. Protected-tier items are never changed here; Approval-required items go to planning/design/OWNER-PROPOSALS.md instead.

Format:
## YYYY-MM-DD <studio/area> — <short title>
- Task: <queue id> · Commit: <hash>
- Board said: <...>
- We did: <...>
- Why better: <usability reason; cite REFERENCE-PATTERNS Pn / NN/g heuristic if relevant>
- Tier: Flexible
- Evidence: <shot paths read, interaction test, click count before/after>

## 2026-11-09 Studio tabs: none active on a page; Music Video Studio shows them; pill dot in studio colour
- Task: FIX-UX-one-page-selector-review (UIREVIEW D1, D2, D4) · Commit: see planning/reports/FIX-UX-one-page-selector-review.md
- Board said: MainV3/VideoEditorV3 show Video | Music | Music Video (board: "Combined") tabs with the current studio active in every studio; the pill dot is the studio colour.
- We did: (D1) on a page bar (Library, Browser, Split, Convert, Jobs) no tab is checked (no `active`, aria-checked=false); the open project's studio keeps the roving tab stop and a small accent dot (`project-studio`), title "(studio of the open project)". Clicking a tab still opens that studio. (D2) Music Video Studio shows the same three tabs, Music Video checked, under the Video width rules: Advanced bar from 700 px, Quick bar from 1440 px (Quick at 1366 has no tabs, same as Video Quick; measured: Advanced 1366x768 and 1440x900, mirage + light, 0 clipped bar elements). (D4) the pill dot uses existing tokens via `pillDotColour`: Video `--track-5` (blue), Music `--mirage-pink`, Music Video `--mirage-violet`, pages `--muted`, Browser `--ok`. Logic lives in `studioTabStates`/`pillDotColour` (src/shared/pageDestinations.ts).
- Why better: the pill and the tabs give one answer to "where am I" (NN/g #1); all three studios behave the same (NN/g #4).
- Tier: Flexible (reviewer decision in the task's Manager decisions)
- Evidence: planning/app/shots/ops-library-mirage-1440x900.png, ops-musicvideo-advanced-mirage-1440x900.png, ops-musicvideo-advanced-light-1366x768.png; harness 124/124.

## 2026-11-08 All studio bars — ONE page selector, the left pill
- Task: UX-one-page-selector-left · Commit: see planning/reports/UX-one-page-selector-left.md
- Board said: studio boards (MainV3, VideoEditorV3) show a "● <Studio> ▾" pill at the left; BrowserV3/Library boards show a page title. The app had added a second, centred "<Page> ▾" page menu on Library/Browser/Split/Convert/Jobs and Video Quick (owner 2026-11-08 23:09: duplicate selector).
- We did: the centred page menu is removed; the centre shows only the project name + save status. Every studio bar except Home starts with one pill (`pagePill` in Header.tsx): "● Video studio ▾" / "● Music studio ▾" / "● Music Video studio ▾" on studios, "● Library ▾", "● Browser ▾", "● Player ▾" etc. on pages. Its menu: the three studios, a separator, then the seven pages of the shared list `src/shared/pageDestinations.ts` (Home, Library, Player, Browser, Split, Convert, Jobs), which Home's tab row now also reads; each item runs its registry command (studio.*, file.home, workspace.*, player.open), so Ctrl K lists the same destinations. The Video | Music | Music Video tabs stay beside the pill where they were, except Video Quick below 1440 px wide, where they give way (measured: the AI button was clipped by ~20 px at 1366x768); the pill lists the studios there. ~~Music Video Studio keeps no tabs (as before).~~ Superseded by the entry below. Home keeps its own tab row, no pill. The pill's aria-label starts "Page: <name>" (screen readers, and the qa:ui harness finds it by that name).
- Why better: one control for one job, always in one place (NN/g #4 consistency; UX philosophy duplication rule); the current page or studio is named at the left (NN/g #1).
- Tier: Flexible (owner decision 2026-11-08 23:09)
- Evidence: test/pageDestinations.test.ts; planning/app/checks/ux-one-page-selector-shots.mjs 92/92 at 1366x768 + 1440x900, mirage + light; shots planning/app/shots/ops-*.png (read).

## 2026-11-08 Browser — open-box state on the toolbar, one homepage button style, small lows
- Task: 3451yi1b1a FIX-browser-boxes-review3 · Commit: see report
- Board said: BrowserV3 right panel marks the active panel tab; card buttons share one bordered style.
- We did: (M2) the toolbar button of the open box is pressed: Bookmarks/History via a new opt-in shared Toolbar `pressedLook` (ui.css: selected-token background + accent border, Highlight outline in forced colours); the pink Media button keeps its fill and gets accent-2 + an inset ring; the ⋯ button (it opens Browser settings) gets the same selected tokens through a new optional `pressed` prop on the shared Menu (aria-pressed). Tooltips of an open box button end in "open. Click again to close it". Opt-in, not global, so no other studio toolbar (Video timeline density/snap, Player queue) changes look in this task. (M1) Settings homepage: field + "Save" + one "Use…" menu (Use current page / Use Google / Use blank page, none removed), both bordered secondary; the card gets a "Homepage" heading and the field is labelled "Homepage address" (L4). (L1) tab × is a 20 px muted glyph button. (L2) side-box media pictures use object-fit cover in their 40 px square (contain elsewhere, e.g. dialogs, keeps the earlier "shown whole" rule). (L3) Media "Select all"/"Clear" are bordered secondary buttons. (L5) "Delete all bookmarks" is danger-styled from the start; the click-again confirm stays. (L7) every box header is 32 px; the "Clear history…" header button is a compact secondary button. L6 (Private eye-slash glyph): kept, the tooltip names it and the toggle shows pressed while private; a mask glyph would need a new icon family decision. L8 (locked card title alignment): unchanged in this task (optional low; the card reuses the shared lock-card/SecretPad layout, and a Browser-only alignment would fork it).
- Why better: system status visible (NN/g #1): which box is open and that the button closes it; one visual weight per action group; destructive action recognisable.
- Tier: Flexible
- Evidence: test/browserBoxes.test.tsx (aria-pressed only on the open box button, presets still call useCurrent/prefs); shots in planning/reports/FIX-browser-boxes-review3.md.

## 2026-11-08 Browser — side boxes: card rows, rare actions behind menus/tips
- Task: 3451yi1a FIX-FIX-browser-bar-panels-lock-previews-review · Commit: d9d6cb4a
- Board said: BrowserV3 right panel (~324 px) with rounded bordered cards 12 px inside the edge; no History/Settings box on the board.
- We did: one side-box CSS block for Media/Bookmarks/History/Settings (12 px inset, stable scrollbar gutter, card rows, panel 324 px). Media: filters as one SegmentedControl + Scan again icon button; "Hide small images" (detail in tooltip); selection row only when items can be picked, bulk Download N / Extract & Convert… only when something is ticked (so no disabled primary block, review #12); row Download and Open as icon buttons (title gets the width); "Where the files go, range…" summary renamed "Download options". History: card rows (title; site · time; bin icon); the 4 Clear ranges moved into one "Clear history…" menu in the header with a confirm card (ranges and Security copy unchanged). Settings: single-column card groups; popups, custom search and media-extraction explanations behind "i" tips; Security link is a button. Bookmarks: list first; "New folder" icon reveals the name field; right-click hint behind "i"; edit/delete icons; duplicate "Show bookmarks bar" checkbox removed (kept in Settings, ⋯ menu, Ctrl+Shift+B, Tools menu).
- Why better: primary content first, rare/destructive actions one step away (priority tiers); no truncated values; owner help-text rule.
- Tier: Flexible
- Evidence: planning/app/shots/fix-browser-{media,media-selected,bookmarks,history,settings}-mirage{,-1366}.png; harness measures 13 px inset, 8 px clear of the scrollbar, one filter row, one-line titles, all Settings values fit at 1440 and 1366.

## 2026-11-08 Browser — Lock Browser vs app Lock
- Task: 3451yi1a · Commit: d9d6cb4a
- Board said: n/a (owner: visible Lock button in the Browser toolbar).
- We did: the Browser toolbar lock uses its own glyph (page frame + padlock) and shows the text "Lock Browser" at windows ≥1400 px wide; tooltip "Lock Browser: hides the Browser pages until you enter your PIN or password (the app stays open)". The menu-row "Lock" (app lock, Ctrl+L) is unchanged. Private gets an icon (eye with stroke) + tooltip with Ctrl+Shift+N. Star is a plain glyph, yellow/filled when set.
- Why better: same glyph for two scopes was confusing (review U1); icon-only toolbar now consistent (U4).
- Tier: Flexible
- Evidence: harness `locks` step (glyph paths differ; label shown at 1440, hidden at 1366), fix-browser-media-mirage.png / -1366.png.

## 2026-11-08 Music — one output meter (status-bar "Output" meter removed)
- Task: 3451yg1a FIX-UX-music-docked-mixer-and-meter-strip-review · Commit: see report
- Board said: MainV3 has one output meter strip under the transport; the status bar shows only text.
- We did: removed the status-bar "Output" level meter in the Music studio; the transport meter strip (12 bars + held peak dB) is the one output meter. The same output level stays in Audio setup (Output meter) and on the Master strip meter.
- Why better: two meters showing the same signal on one screen compete for attention (NN/g: aesthetic and minimalist design); nothing is lost.
- Tier: Flexible
- Evidence: planning/reports/fidelity/music-arrange-mirage-1440x900.png; ux-music-mix-shot "one output meter on screen".

## 2026-11-08 Music — playhead scrub track shares the meter row
- Task: 3451yg1a · Commit: see report
- Board said: one compact meter row under the transport, no extra bar.
- We did: the transport's playhead scrub control (click/drag/keyboard seek, loop range) is now a slim line in the meter row, to the right of the meter, instead of its own full-width bordered box.
- Why better: no empty-looking full-width box; the control keeps working and keeps its keyboard access.
- Tier: Flexible
- Evidence: music-arrange-*.png; ux-music-mix-shot "meter strip and scrub track are one compact row".

## 2026-11-08 Music — faders fill the mixer panel; "fader height" is now the minimum
- Task: 3451yg1a · Commit: see report
- Board said: MainV3 docked faders reach the bottom of the dock; MixerV2 faders fill the view.
- We did: in the docked mixer and the Mix view the fader + meter row grows to fill the panel height. The ⋯ menu "fader height" control (−, slider, +) keeps working and sets the smallest fader height (default 90 px = the minimum token); below it the panel scrolls instead of shrinking faders. The old "+70 px in the Mix view" rule is gone (filling replaces it).
- Why better: no unused space under short faders, and M/S + routing stay on screen at 1366x768.
- Tier: Flexible
- Evidence: music-arrange/mix shots at 1440x900 and 1366x768; ux-music-mix-shot checks.

## 2026-11-08 Music — insert-effects limitation notice is a dismissable banner
- Task: 3451yg1a · Commit: see report
- Board said: no raw sentences in the working UI; notices are shared banners.
- We did: same condition and text, shown with the new shared `Notice` (warning icon, tinted, padded, ✕). ✕ hides it for this app session (session storage, keyed by the text, so a different limitation shows again). Mix render still refuses on its own.
- Why better: readable, clearly a notice, and out of the way once read.
- Tier: Flexible
- Evidence: music-arrange-*.png; ux-music-mix-shot "insert notice uses the shared Notice".

## 2026-11-09 Video bar — estimate chip is Primary, tools give way to More first
- Task: FIX-video-bar-narrow-estimate-and-overflow · Commit: see report
- Board said: estimate chip before Export in every studio bar (owner 2026-11-08 14:53); More ▾ as in the Music bar.
- We did: row-2 give-way order is Quick/Advanced switch, then narrower tabs, then AI, and the estimate only below 1024 px; Quick bar chip uses the short form under 1440 px; the overflow is "More ▾" placed before AI and lists only what no longer fits (the Advanced bar no longer repeats "Export estimate…").
- Why better: export cost stays visible at small windows; no duplicated controls.
- Tier: Flexible
- Evidence: fix-video-bar-*-{1024x768,1280x800,1366x768}.png; check fix-video-bar-narrow.mjs.
