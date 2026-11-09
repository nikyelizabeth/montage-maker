# UIREVIEW-DAW-CARRY-5-review2 — Music mixer / Piano roll pop-outs after FIX-UX-DAW-CARRY-5-review

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 1 medium, 8 low). Fix task queued: `planning/queue/34541b1-FIX-UX-DAW-CARRY-5-review2.md`, followed by review `34541b2-UIREVIEW-DAW-CARRY-5-review3`.

Journey status: Music pop-out journey (open from Window menu → edit → Undo/Redo in the pop-out or editor → Dock back from either window) unchanged and complete per the builder's harness (23/23, 19/19, 21/21). This review is read-only; findings are fidelity/usability.

## Images read (all opened and inspected)
- Boards: `planning/designs/concept/MixerV2.png`, `planning/designs/concept/MainV3.png`.
- App (planning/app/shots/): carry5-music-mixer-popout.png, carry5-editor-mixer-detached-1366.png, carry5-piano-popout.png, carry5-editor-piano-detached-1366.png, carry5-fix-mixer-popout-{mirage,light,hc,125,150,1280x800}.png, carry5-fix-piano-popout-{mirage,light,hc,125,150,1100x800}.png, carry5-fix-editor-detached-{mirage,light,hc,125,150}-1366.png, carry5-fix-timeline-popout.png.
- Side-by-side: planning/reports/fidelity/FIX-UX-DAW-CARRY-5-review-mixer-popout.png (also listed: -editor-detached.png).
- Code checked for facts only: `src/shared/chrome.ts:43` (pop-out windows use `titleBarStyle: 'hidden'` + `titleBarOverlay`, applied to every window via `src/main/ipcGuard.ts:47`) — confirms the ~140 px empty strip right of Dock back in page captures is the native min/max/close area, not dead space.

## Table 1 — fidelity (element | board | app | difference | severity)

| # | Element | Board | App now | Difference / status | Severity |
|---|---|---|---|---|---|
| F1 | Pop-out header layout | primary actions flush right | Undo · Redo · Dock back end where the native caption buttons begin (titleBarOverlay, verified in code); same in timeline pop-out | **fixed**. New low: header buttons are as tall as the 32 px header with no vertical inset; in Light they touch the window top edge and their top border is cut (N1) | — |
| F2 | Mixer pop-out width / Master position | MixerV2 and MainV3: Master sits **directly after the last channel**, free space (if any) at the far right after Master | Master pinned to the right edge (`margin-left:auto`). 900x600: ~110 px gap; **1280x800: ~490 px empty gap between the MIDI strip and Master** (side-by-side shows it clearly) | **still open / changed shape**: the prior review asked for "Master pinned right" — that misread the board; both boards keep Master adjacent to its channels. A wide gap separates Master from the strips it sums, adds eye/mouse travel and reads as a missing channel. Put Master right after the last strip (keep it sticky at the right only when the strips overflow and scroll) | **medium** |
| F3 | Fader height | faders take most of the strip | 900x600: ~185 px; 1280x800: ~380 px; 125/150 % scroll instead of clipping | fixed | — |
| F4 | Row legend column | MainV3 docked legend | not in pop-out | still open (MISSING, builder reason: alignment work); accepted as low | low |
| F5 | Active M | solid "on" fill | Audio 1 M solid accent fill in all themes, matches track header M | fixed | — |
| F6 | Padlock button | — | has aria-label + title | no change needed | — |
| F7 | Piano grid height | grid fills the panel | 1100x560: grid ≈280 px (~14 rows), 1100x800: ~26 rows ≥ 2 octaves; no empty band | fixed. New low at 150 % UI scale: toolbar wraps ("More" on its own row), grid ≈220 px (~8 rows, less than an octave), whole window scrolls and the status line is cut (N3) | — |
| F8 | Piano keyboard colours | black keys black | unchanged; in **Light** the white keys are drawn dark navy and black keys light (inverted reading) | still open, out of scope (manager decision); Light inversion noted for a later piano-roll task | low |
| F9 | Tick ruler ("Beat 2 · 480") | bar numbers | unchanged | still open, out of scope (manager decision) | low |
| F10 | Docked mixer while detached | dock = mixer | 168 px slim column with sentence + Dock back; arrangement gains width; all themes and 125 % OK | fixed | — |
| F11 | Docked piano placeholder | — | centred sentence + Dock back, clip status kept. At 150 % in a 1366x768 window the Dock back button is cut by the panel bottom (reachable by scrolling the column) | pass; 150 % clip is low (N4) | low |
| N1 | Pop-out header button inset | studio/caption buttons have 2–4 px inset | Undo/Redo/Dock back fill the full header height, top border clipped in Light | new | low |
| N2 | Piano pop-out toolbar "?" | label + "?" | the "Piano roll" label is now visually hidden, leaving a lone "?" at the start of the toolbar with no visible subject | new (side effect of U2 fix); acceptable since the header names the panel, but the "?" should sit after the tools or carry a tooltip "Piano roll help" | low |
| N3 | Piano pop-out at 150 % UI scale | grid is the main surface | see F7 | new | low |
| N4 | Main window at 150 % | — | piano placeholder Dock back clipped; transport counter wraps "001 \| 1 \| 000" onto two lines (pre-existing main-window issue, not this task) | new / pre-existing | low |

## Table 2 — UX check (owner philosophy 2026-11-08)

| # | Check | Finding | Severity |
|---|---|---|---|
| U1 | Header title "<Panel> — <project> • Unsaved" | Clear: bold panel name, muted project, amber Unsaved like the studio bar; same in timeline pop-out. OS title stays generic by manager decision. | fixed / pass |
| U2 | Duplicate "PIANO ROLL" label | gone; see N2 for the orphan "?" | fixed (N2 low) |
| U3 | Pop-out Undo/Redo vs main window | Same labels, same disabled look for Redo, same one editor history (builder harness proves undo + redo reach the editor). Look-alike buttons behave alike. | fixed / pass |
| U4 | "i" hint in mixer pop-out | Small "i" next to "···" at the top right; content per builder: where record arm/recorder/metronome/tuner are. Follows the help-text rule (no paragraph on screen). The "···" and "i" sit 4 px apart — two tiny glyph buttons side by side; acceptable | fixed / pass |
| U5 | Dock-one-panel command / shortcut | still none (only `window.dockAll`); needs src/shared/commands.ts | low, still open |
| U6 | Duplicate controls (Dock back ×2) | allowed (manager decision) | pass |
| U7 | "1 note selected · 1 note total" | fixed | pass |
| U8 | Next step obvious | Placeholders state where the panel is and offer Dock back; mixer pop-out MIDI strip says "Edit MIDI notes in the piano roll" | pass |
| U9a | Clutter vs wasted space | Mixer pop-out at 1280x800 with 5 channels: ~490 px dead gap between channels and Master (F2). Strip upper zone shows three "–" placeholder rows per strip (empty inserts) — consistent with the docked mixer, OK | medium (F2) |
| U9b | Small window / 125–150 % | Mixer scrolls vertically instead of clipping (good; 125 % "Add group/Add return" partly below the fold, 150 % M/S row below the fold, scrollbar visible). Piano 150 % see N3 | low |
| U9c | Keyboard / focus | Still no keyboard-walk evidence for the pop-outs (Tab order header → toolbar → strips, visible focus ring distinct from the active M). The active M shows a fill plus an outer ring in every shot — cannot tell from the image whether that ring is focus or part of the "on" style | low (evidence gap) |
| U10 | Priority tiers | Primary: faders, M/S, Undo/Redo/Dock back visible; Secondary: Narrow/wide, "···"; Advanced/editor-only: hidden with hint (manager decision). OK | pass |

## Standing owner rules
- Menu row: present on all main-window shots; pop-outs are secondary panel windows without menu row (as before). OK.
- Honest UI: no dead control; hidden editor-only controls are hidden with a hint, not disabled. OK.
- Tokens/typography: header title uses token sizes and the studio bar's Unsaved colour in all three themes; HC borders visible. OK.
- Taskbar-safe: window placement not changed by the fix; content now fits the window at 125–200 % (100vh → 100% fix). OK.

## MISSING (with stated reason)
- Record arm, recorder/metronome/tuner, freeze/bounce, sampler in pop-outs: hidden on purpose (editor-only audio IPC; manager decision). Hint present.
- F4 legend column in mixer pop-out: builder — needs its own alignment work (optional low).
- U5 per-panel Dock back command: builder — outside Owns (src/shared/commands.ts).
- F8 keyboard colours, F9 tick ruler: out of scope (manager decision).
- MixerV2 buses/VCAs/snapshots/loudness: out of scope (manager decision).

## Follow-up
- `planning/queue/34541b1-FIX-UX-DAW-CARRY-5-review2.md` (F2 medium + low N1, N2, N3, U9c evidence), then review `34541b2-UIREVIEW-DAW-CARRY-5-review3`.
- Not queued (low, outside Owns): U5 command, F8 Light key inversion, N4 main-window transport wrap at 150 %.
