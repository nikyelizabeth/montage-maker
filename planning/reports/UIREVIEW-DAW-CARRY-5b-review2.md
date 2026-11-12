# UIREVIEW-DAW-CARRY-5b-review2 — review of FIX-UX-DAW-CARRY-5b-review (Inspector inset, pop-out selection, arrangement pop-out evidence)

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **PASS** (0 high, 0 medium, 7 low). No fix task queued. Manager writes the SIGNOFF line.

Journey status: Music pop-out journey (Window › Arrangement / Piano roll in own window → select/edit → Undo → Dock back) complete per the builder's harness (carry5b-fix-shots 17/17, carry5-arrangement-popout 20/20, carry5-music-selection 10/10 — quoted from planning/reports/FIX-UX-DAW-CARRY-5b-review.md; this read-only review did not re-run them because every needed shot already existed). No regression of a passing journey stage seen in the shots.

## Images read (all opened and inspected)
- Board: `planning/designs/concept/MainV3.png` (arrangement region, lower editor panel, mixer dock).
- Signed conventions: pop-out header + docked Detached placeholder (`planning/reports/UIREVIEW-DAW-CARRY-5-review3.md`).
- App: `planning/app/shots/carry5b-fix-inspector-1366.png`, `carry5b-fix-inspector-top-1366.png`, `carry5b-fix-arrangement-popout-mirage.png`, `-light.png`, `-hc.png`, `-125.png`, `-150.png`, `-1280x800.png`, `carry5b-fix-editor-detached-mirage-1366.png`, `-light-1366.png`, `-hc-1366.png`, `-125-1366.png`, `-150-1366.png`.
- Side-by-sides: `planning/reports/fidelity/FIX-UX-DAW-CARRY-5b-review-inspector.png`, `planning/reports/fidelity/FIX-UX-DAW-CARRY-5b-review-arrangement-light.png` (builder's; they cover both regions, so no new composite was made).

## Owner rules checked
Menu row File Edit View Media AI Tools Window Help present on every main-window shot (at 150 % it collapses to "…" after Tools — overflow, see L5). Tabs read Video / Music / Music Video. AI button in brand gradient and "Est. mix: 1–2 s" chip before the Arrange/Mix/Edit group (100/125 %). Pop-outs have no menu row (own windows, signed convention). No help paragraphs in the UI; tokens/typography consistent with the docked panels.

## Table 1 — fidelity (element | board | app | difference | severity)

| # | Element | Board (MainV3) | App | Difference | Severity |
|---|---|---|---|---|---|
| F1 | (a) M1 Inspector inset vs tab row | lower-panel content starts ~8 px in, piano-roll keys flush | "MIDI notes" title, search field and General/MIDI notes sub-tabs at x≈8, aligned with the tab-row box (Collapse button right edge matches the section card right edge); section card content at x≈21 lines up with the tab *text* "MIDI Editor" | none worth fixing; two-level inset (box 8, text ~21) reads as intended | pass (M1 fixed) |
| F2 | (b) M2 selection visible at 1366x768 | — (CP3 goal) | header "MIDI notes 1 note selected · pitch C4 (60) · velocity 100", description and Start tick visible in the 120 px lower body; vertical scrollbar visible | Inspector title/search scrolled out after a new selection. Acceptable: the header carries every value the user needs (count, pitch, velocity), the scroll is lower-panel only and one-time, the scrollbar shows more above, and with the arrangement popped out (detached shots) everything incl. title/search and all four fields is visible without scrolling | pass (M2 fixed) |
| F3 | (b) header summary wording | — | "1 note selected · pitch C4 (60) · velocity 100" | clear, note name + number, matches the piano pop-out's "1 note selected" wording | pass |
| F4 | (c) Light-theme waveform ink | coloured waveform on clip | dark navy ink on light-blue clip, clearly readable (popout-light + side-by-side); Mirage/HC unchanged light ink on dark clip | readable in all three themes; consistent hue family with the track tint | pass (fixed) |
| F5 | Pop-out header (all themes/scales) | signed convention | title "Arrangement — Untitled • Unsaved", Undo / Redo (disabled) / Dock back; right gap reserved for window controls; scales cleanly at 125/150 % | matches signed convention | pass |
| F6 | Pop-out toolbar, overview, ruler, lanes | "Tracks Height S M L Focus", ruler, clips, pink playhead | TRACKS Height S M L More, Overview/Follow, overview strip, bar ruler, tone.wav waveform, MIDI clip, pink playhead; nothing clipped at 125 %; 150 % shows a vertical scrollbar for track 5 (expected); 1280x800 fills to the bottom with empty space below 5 tracks (normal) | section ribbon absent (song has no sections — manager decision) | pass |
| F7 | HC pop-out / placeholder | — | outlined buttons and track header boxes, white rules, playhead pink; readable | — | pass |
| F8 | Docked placeholder (Mirage/Light/HC/125/150) | signed convention | "The arrangement is shown in a separate window." + Dock back, ~76/94/112 px band, centred; Light band has a subtle pink wash | matches signed mixer/piano placeholder | pass |
| F9 | "1.1" corner label | none | still shown; tooltip added (builder) — not visible in a static shot | — | pass (accepted) |
| L1 | Description sentence | — | "1 selected . Position and size changes preserve…" — stray space before the period | text typo | low |
| L2 | MIDI clip mini-notes in Light | (board MIDI clips show note bars) | Mirage/HC show a small light note mark at the clip's lower-left; Light shows no visible mark on the light-blue MIDI clip | same contrast class as the fixed waveform ink, but for MIDI note previews | low |
| L3 | MIDI track header | board's Prophet (instrument) row has R M S FX | "MIDI notes midi" row shows only "0.0 dB ↕" — M/S rendered only for `t.type === 'audio'` (`Arrangement.tsx:629`) | pre-existing, not introduced by this fix; music fidelity scope | low (out of scope) |
| L4 | Inspector search placeholder | — | "Search midi notes properties…" (shared InspectorShell, builder F11) | wording; outside the fix's Owns | low (accepted) |

## Table 2 — UX check (owner philosophy 2026-11-08)

| # | Check | Finding | Severity |
|---|---|---|---|
| X1 | Duplicate controls | Dock back in pop-out header + placeholder: same command, signed. "MIDI notes" label appears four times in the Clip tab (Inspector title, scope chip, sub-tab, section header) — shared InspectorShell pattern, pre-existing | low (L6) |
| X2 | Look-alike buttons, different behaviour | none new; pop-out Undo/Redo = editor history (harness) | pass |
| X3 | Priority tier | Primary: clips, playhead, Dock back, selection summary in the section header; Secondary: Height, zoom, Inspector fields; Advanced: More. Header summary correctly promotes the key values | pass |
| X4 | Unclear labels/icons/tooltips | "1.1" and "↕" now titled (builder). Placeholder text plain and clear | pass |
| X5 | Command registry / Ctrl K | `window.popOutArrangement` unchanged (registry + Window menu + Ctrl K, previous review X5); Dock back reuses `window.dockAll` | pass |
| X6 | Next step obvious | Dock back visible in both windows; no "Show window" (bring to front) — builder decision recorded, no command to reuse | low (accepted, manager decision) |
| X7 | Clutter vs wasted space | Lower panel is only ~120 px tall at 1366x768 with the arrangement docked — the reason M2 needed a scroll. Panel is resizable (Collapse/drag), so not a blocker; pre-existing layout | low |
| X8 | 1366x768 usability | 100 %: fine. 125 %: placeholder + Inspector + three fields fit. 150 % (`editor-detached-150-1366`): transport counter wraps, lower tabs wrap, top bar loses the AI button and clips Search at the right edge, menu row collapses to "…", MIDI notes header cut at the bottom. Manager decision already classes the 150 %-on-1366 wrap as an app-wide scale issue outside this work; the AI button / Search clipping is part of that same issue (L5) | low (L5, out of scope) |
| X9 | Keyboard / focus | no focus evidence in shots; the one-time reveal scrolls only `.lower-body` and does not move focus (builder report) — correct for keyboard users | low (untested) |
| X10 | Honest UI | Record arm hidden in pop-out (manager decision), disabled Redo greyed, meters flat in pop-outs (manager decision), no dead controls | pass |
| X11 | Theme coverage | Mirage, Light, HC, 125, 150, 1280x800 all present now (previous M3) | pass |

## Builder deviations accepted (Flexible tier, recorded with a reason)
- M2: header summary + one-time lower-panel scroll instead of reordering the shared InspectorShell; pitch/velocity *fields* may be below the fold at 1366x768 with the arrangement docked because the values are in the header.
- F11 placeholder wording left in shared InspectorShell (outside Owns); X6 not added (no bring-to-front command).

## Low items (not queued; for the manager / a later music fidelity or scale task)
- L1 "1 selected ." stray space before the period in the MIDI notes description.
- L2 MIDI clip note preview has no visible ink in the Light theme (same fix pattern as the waveform ink).
- L3 MIDI track header has no M/S (audio-only in `Arrangement.tsx:629`); board shows M/S on instrument tracks.
- L4 "Search midi notes properties…" placeholder (shared InspectorShell).
- L5 150 % on a 1366x768 window: AI button and Search clipped from the studio bar, menu row overflows to "…", transport/tabs wrap — part of the app-wide scale issue the manager already noted.
- L6 "MIDI notes" repeated four times in the Clip tab (shared InspectorShell pattern).
- L7 No keyboard/focus evidence for the arrangement pop-out.

## Reviewer decisions
- Did not run `npm run build` / hw.ps1: every shot the task names already exists and was read; nothing needed re-shooting.
- No high/medium → no fix task file (checkpoint 3 not triggered); Status set to done per checkpoint 4.
