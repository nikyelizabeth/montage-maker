# UIREVIEW-DAW-CARRY-5 — Music mixer / Piano roll in their own windows

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 6 medium, 7 low). Fix task queued: `planning/queue/34541a-FIX-UX-DAW-CARRY-5-review.md`, followed by review `34541b-UIREVIEW-DAW-CARRY-5-review2`.

Journey status: Music journey unchanged by this review (read-only). The pop-out journey works (open from Window menu, edit, editor Undo, Dock back) per DAW-CARRY-5 harness 11/11 and 14/14; the findings below are usability/fidelity, not function.

## Images read (all opened and inspected)
- Boards: `planning/designs/concept/MixerV2.png` (strips), `planning/designs/concept/MainV3.png` (docked mixer right, MIDI Editor lower panel).
- App: `planning/app/shots/carry5-music-mixer-popout.png` (900x600), `carry5-editor-mixer-detached-1366.png`, `carry5-piano-popout.png` (1100x560), `carry5-editor-piano-detached-1366.png`.
- Code checked for facts only (no edits): `src/renderer/src/ViewApp.tsx:111-131` (shared pop-out header), `src/shared/commands.ts:166-167`, `src/shared/menuModel.ts:190-191`.

## Table 1 — fidelity (element | board | app | difference | severity)

| # | Element | Board | App | Difference | Severity |
|---|---|---|---|---|---|
| F1 | Pop-out header layout (both windows) | n/a (no board); studio bars put the primary action flush right | "MUSIC MIXER" / "Untitled" / "Dock back" with Dock back stranded at x≈664–754 of 900 (piano: 864–955 of 1100), ~150 px dead space to its right | Header is the shared `view-head` row laid out for the timeline's extra Undo/Redo buttons; without them the button floats mid-right. Dock back must sit at the right edge | medium |
| F2 | Pop-out mixer width use | MixerV2: strips fill the width, Master pinned at the right | 5 strips use 494 of 900 px; right ~400 px empty | Wasted space; strips should fill/space out or the window should open sized to content (min width ≈ strips), Master pinned right like the board | medium |
| F3 | Pop-out mixer fader height | MixerV2/MainV3: faders + meters take most of the strip height | Faders/meters ≈180 px in a 600 px window; top third of each strip is "–" placeholders | Fader/meter zone does not grow with window height ("body fills the window" claim only for the frame) | medium |
| F4 | Mixer row legend | MainV3 docked mixer: INPUT / EFFECTS / EQ / SENDS / PAN / OUT legend column | Docked mixer has EFFECTS/SENDS/PAN/OUT legend; pop-out has none (only per-strip "SENDS" caption, pan knob unlabelled) | Two mixers of the same project look different; pop-out loses row labels | low |
| F5 | Mute active state | MixerV2: active M/S/R are solid filled (S amber, R red) | Pop-out Audio 1 M (muted, track header shows solid pink M) is grey fill + pink outline only — reads as focus ring, not "muted" | Active state not the token "on" fill; inconsistent with the track header in the main window | medium |
| F6 | Strip buttons set | MixerV2: M S R; MainV3 docked: M S | Pop-out: M S + padlock icon; docked: M S | Extra unlabelled padlock only in the pop-out (no tooltip visible in shot) | low |
| F7 | Piano roll grid height | MainV3 lower panel: note grid occupies the panel, velocity lane below | Pop-out 1100x560: grid ≈240 px (A3–G4, ~11 rows), then velocity, status text, two disclosures, ~50 px empty | Grid should take the remaining height (it is the main surface of this window) | medium |
| F8 | Piano keyboard | MainV3: black keys drawn black | Pop-out: white keys with light/notched rows; black keys hard to distinguish | Pre-existing piano-roll look, visible larger here | low |
| F9 | Ruler | MainV3: bar numbers | "Beat 1 · 0", "Beat 2 · 480" (tick counts) | Technical tick numbers in the ruler; pre-existing | low |
| F10 | Docked mixer place while detached (1366) | MainV3: right dock = mixer | Right dock (≈420 px) keeps its full width with one sentence + Dock back; rest empty | Wasted space: the dock should shrink to a slim placeholder (or give the width back to the arrangement) while the mixer is out | medium |
| F11 | Docked piano place while detached | MainV3: MIDI Editor shows the grid | Lower panel shows "The piano roll is shown in a separate window." + Dock back, clip status kept, other tabs usable | Acceptable placeholder; matches docked mixer wording | pass |

## Table 2 — UX check (owner philosophy 2026-11-08)

| # | Check | Finding | Severity |
|---|---|---|---|
| U1 | Unclear header label ("Untitled" + "Dock back") | The centred grey "Untitled" is the project name with no context and no unsaved mark; the tiny caps panel label is the only hint which window this is. Use one title "Music mixer — Untitled" (with the • Unsaved mark like the studio bar) and keep the OS window title in sync | medium (merged with F1 in the fix) |
| U2 | Duplicate labels | Piano pop-out shows "PIANO ROLL" in the header and again "PIANO ROLL ?" in the toolbar | low |
| U3 | Undo/Redo access in the pop-out | The timeline pop-out header has Undo/Redo; the music pop-outs have none, so a user who edits in the mixer/piano window must switch to the main window to undo (harness proves editor Undo only). Look-alike windows, different behaviour | medium |
| U4 | Hidden editor-only controls hint | Recorded builder decision (record arm, recorder/metronome/tuner, freeze/bounce, sampler need editor-only audio IPC) — accepted. But the mixer pop-out gives no hint where they are; the docked mixer has "Tools: recorder, metronome, tuner" | low (one short tooltip/"?" line in the pop-out, per help-text rule) |
| U5 | Command registry / Ctrl K / menu | `window.popOutMusicMixer`, `window.popOutPianoRoll` registered (Window menu + Ctrl K, `checked` while detached). No dock-back-one-panel command (only `window.dockAll`); no shortcut | low |
| U6 | Duplicate controls | Dock back appears in the pop-out header and in the docked place: two access points to the same action (allowed). OK | pass |
| U7 | Text | "1 notes selected · 1 notes total" — wrong plural | low |
| U8 | Next step obvious | Docked placeholders say where the panel is and offer Dock back; clear | pass |
| U9 | Small-window / keyboard / focus | Not evidenced: no shot below 900x600, no keyboard walk; the pink outline on Audio 1 M may be the focus ring (see F5) | evidence gap |

## Standing owner rules
- Menu row: present on both main-window shots; pop-outs are secondary panel windows (no menu row expected, same as existing detached panels). OK.
- Honest UI: no dead control seen; hidden controls are hidden, not disabled-without-reason. OK.
- Tokens/typography: header label uses tiny caps not used elsewhere for window titles (part of F1/U1).
- Taskbar-safe: shots are page captures; placement code not changed in this review. No evidence of overlap.

## MISSING (with stated reason)
- Record arm, recorder/metronome/tuner (mixer pop-out), freeze/bounce, sampler (piano pop-out): hidden on purpose — editor-only audio IPC (DAW-CARRY-5 builder decision). Accepted; only the missing hint is a finding (U4).
- Buses / FX returns / VCAs chips, Show: inserts·sends·I/O, Snapshot A/B, VCA row, loudness readout from MixerV2: not part of DAW-CARRY-5 scope (mixer feature set), not judged here.
- Light / High-contrast themes and 125–150 % scale shots: not taken. Taking them needs an adapted copy of `planning/app/checks/carry5-*.mjs`, which is outside this task's Owns (reports, fidelity, queue only). Moved into the fix task's done-when.

## Not done in this review
- No side-by-side composite in reports/fidelity (no board exists for pop-out windows; comparisons are to region boards, listed above).
