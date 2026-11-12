# UIREVIEW-DAW-CARRY-5-review3 — Music mixer / Piano roll pop-outs after FIX-UX-DAW-CARRY-5-review2

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **PASS** (0 high, 0 medium, 9 low; 4 of the lows are out of scope by manager decision). No fix task queued. Manager writes the SIGNOFF line.

Journey status: Music pop-out journey (Window menu → mixer / piano roll in its own window → edit → Undo/Redo in either window → Dock back from either place) complete; builder harness carry5-music-popout 30/30, carry5-fix-shots 21/21, carry5-piano-popout 19/19 (from planning/reports/FIX-UX-DAW-CARRY-5-review2.md; this review did not re-run them — read-only task, shots were present and match the build commit 0bf978ed). No regression seen in the shots.

## Images read (all opened and inspected)
- Boards: `planning/designs/concept/MixerV2.png`, `planning/designs/concept/MainV3.png`.
- App (planning/app/shots/): carry5-music-mixer-popout.png, carry5-editor-mixer-detached-1366.png, carry5-piano-popout.png, carry5-editor-piano-detached-1366.png, carry5-fix-mixer-popout-{mirage,light,hc,125,150,1280x800,16strips}.png, carry5-fix-mixer-focus.png, carry5-fix-piano-popout-{mirage,light,hc,125,150,1100x800}.png, carry5-fix-editor-detached-{mirage,light,hc,125,150}-1366.png, carry5-fix-timeline-popout.png.
- Side-by-side: planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review2-mixer-popout.png (MixerV2 | app 1280x800).

## Table 1 — fidelity (element | board | app | difference | severity)

| # | Element | Board | App now | Difference / status | Severity |
|---|---|---|---|---|---|
| F2 | Mixer pop-out Master position | MixerV2 / MainV3: Master directly after the last channel, free space after Master | 900x600 and 1280x800 (Mirage/Light/HC): Master 8 px after the MIDI strip, same gap as between strips; free width right of Master. 16 strips: strip row scrolls (scrollbar visible under the strips), Master stays visible at the right | **fixed** (matches manager decision) | — |
| N1 | Pop-out header button inset | inset buttons | Undo/Redo/Dock back are 24 px inside the 32 px header with top and bottom inset; full borders in Light and HC; same in the timeline pop-out | **fixed** | — |
| N2 | Piano pop-out "?" | label + help | "?" at the right end of the toolbar (named "Piano roll help" per harness); no orphan at the start | **fixed**. Residual: the "?" is drawn as a bare glyph with no button chrome, unlike the bordered "i" in the mixer pop-out; reads as text (N5) | low |
| N3 | Piano pop-out at 125/150 % | grid is the main surface | 125 %: ~10 rows, toolbar one line. 150 %: "More" + "?" wrap to a second toolbar row, grid shows G4..B3 (~10 rows), window scrolls for velocity/status/lists | **fixed** | — |
| N4 | Main window at 150 % (1366x768) | — | still: transport counter wraps "001 \| 1 \| / 000", piano placeholder Dock back cut by the panel bottom, studio bar clips Search and the AI button off the right edge, menu row collapses to "…" | **still open**, out of scope (manager decision: main-window wrap) | low |
| F4 | Row legend column in mixer pop-out | MainV3 docked legend | not in pop-out | still open, out of scope (manager decision) | low |
| F8 | Piano keyboard colours | black keys black | unchanged; Light still shows dark-navy white keys / light black keys (inverted reading) | still open, out of scope (manager decision) | low |
| F9 | Tick ruler | bar numbers | "Beat 1 · 0", "Beat 2 · 480" … | still open, out of scope (manager decision) | low |
| U5 | Per-panel Dock back command | — | only `window.dockAll` | still open, out of scope (manager decision, needs src/shared) | low |
| U9b | Small window / 125–150 % | — | mixer 125 %: scrolls, Add group/Add return partly below the fold; mixer 150 %: M/S row below the fold, vertical scrollbar visible. Piano: see N3 | **fixed / pass** (scrolls, nothing unreachable). New residual N6 | low |
| U9c | Keyboard / focus | — | builder Tab walk header → mixer top row → first strip (harness); carry5-fix-mixer-focus.png: focused non-muted M = outer pink outline on dark key, muted M = solid pink fill + inset ring | **fixed** (distinguishable by fill). Note: both states use the same pink ring colour, so a focused *and* muted M differs from muted-only by only a 2 px offset — acceptable | — |
| F10/F11 | Docked places while detached | MainV3 dock / MIDI Editor lower panel | Mixer column: "The music mixer is shown in a separate window." + Dock back; MIDI Editor: "The piano roll is shown in a separate window." + Dock back, clip status kept, tabs kept. Mirage/Light/HC/125 % good | pass (150 % clip = N4) | — |
| N5 | Piano help "?" affordance | — | bare "?" glyph without border/background at the toolbar end (100 % at x≈1076, small) | new | low |
| N6 | Mixer pop-out 150 % at 900x600 | — | strip row overflows by ~10 px: the MIDI strip's right border is hidden and "Edit MIDI notes" touches the cut edge; the horizontal strip scrollbar is below the fold (window scrolls vertically), so nothing on screen signals more content | new | low |
| N7 | Master strip controls | MixerV2: Master has M S and "Out 1–2"; meter is a stereo pair | Master has fader + single meter bar + "…" only; no M/S, no output label (same in the docked mixer; pre-existing, not introduced by this fix) | new observation (pre-existing) | low |

## Table 2 — UX check (owner philosophy 2026-11-08)

| # | Check | Finding | Severity |
|---|---|---|---|
| X1 | Duplicate controls | Dock back in pop-out header + docked place: allowed (manager decision), same action. No other duplicates. | pass |
| X2 | Look-alike buttons, different behaviour | Pop-out Undo/Redo match the main window's (one editor history, builder harness). Mixer "···" (options) and "i" (hint) are distinct glyphs; "i" has a circle, "···" none. | pass |
| X3 | Priority tiers | Primary: faders, M/S, Undo/Redo/Dock back in view; Secondary: All/Tracks/Buses filter, Narrow/wide, "···"; editor-only controls hidden with the "i" hint (manager decision). | pass |
| X4 | Labels / icons / tooltips | Piano "?" now at the toolbar end with name "Piano roll help" — clear position, weak affordance (N5). Header title "<Panel> — Untitled • Unsaved" clear in all themes. Padlock has a label (prior F6). | low (N5) |
| X5 | Next step obvious | Docked placeholders say where the panel is and offer Dock back; MIDI strip says "Edit MIDI notes in the piano roll. Plays through the built-in instrument." | pass |
| X6 | Clutter vs wasted space | 5 strips: free width now right of Master, reads as "end of the board" (like MixerV2's right margin) rather than a missing channel. 16 strips: row scrolls, Master visible, scrollbar visible. Three "–" rows per strip for empty inserts, consistent with the docked mixer. | pass |
| X7 | Small window / 125–150 % | Mixer and piano scroll instead of clipping; piano keeps ≥ 10 rows. Residual N6 (mixer 150 % hidden overflow cue). | low (N6) |
| X8 | Keyboard / focus | Tab walk header → mixer row → strips proven by harness; focus outline vs lit M distinguishable (fill). | pass |

## Standing owner rules
- Menu row: present on every main-window shot (collapses to "…" at 150 %, pre-existing); pop-outs are secondary panel windows without menu row (as before, not a studio screen). OK.
- Honest UI: no dead or fake control; hidden editor-only controls are hidden with a hint, Redo disabled when there is nothing to redo. OK.
- Tokens/typography: header, toolbar, strip text use the same type and colours as the docked surfaces in Mirage/Light/HC; HC borders visible on all buttons. OK.
- Taskbar-safe: window placement not changed; content scrolls within the window at 125/150 %. OK.
- Help text out of the way: no paragraphs added; hints behind "i" and "?". OK.

## MISSING (with stated reason)
- Record arm, recorder/metronome/tuner, freeze/bounce, sampler in pop-outs: hidden on purpose (editor-only audio IPC; manager decision); "i" hint present.
- F4 row legend column in mixer pop-out: out of scope (manager decision).
- F8 keyboard colours (incl. Light inversion), F9 tick ruler: out of scope (manager decision).
- U5 per-panel Dock back command: out of scope (needs src/shared/commands.ts; manager decision).
- N4 main-window layout at 150 %: out of scope (manager decision).
- MixerV2 buses/VCAs/snapshots/loudness/Bounce: out of scope (manager decision).

## Follow-up
- Verdict PASS: no fix task queued (only lows). Suggested for a later mixer/piano polish task (not queued here): N5 give the piano "?" the same small bordered help-button style as the mixer "i"; N6 keep the strip row from overflowing at 150 % in a 900 px window (or show an edge fade); N7 Master M/S + output label + stereo meter as in MixerV2; F8 Light key inversion; N4 main-window 150 % layout.
