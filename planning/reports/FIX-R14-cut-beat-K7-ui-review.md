# FIX-R14-cut-beat-K7-ui-review
Agent: claude-opus
Result: done

Journey status: Music Video, "snap my cuts to the song" stage: unchanged and still complete (Apply moves cuts on the beat, one Ctrl+Z restores them; harness 3 and 4 pass at 100 % and 150 %). No journey stage regressed.

## What / why
Fixes the two medium findings and the cheap low ones of planning/reports/UIREVIEW-R14-cut-beat-K7-ui.md.
Touched modules: Music Video assists (src/renderer/src/components/musicVideo/MusicVideoAssists.tsx, musicVideoAssists.css), the Cut to beat runner (src/renderer/src/store/musicVideo/cutToBeatRun.ts), command registry label/description (src/shared/commands.ts), inventory fixture, help page, command map doc, MAP. The `trim.cutToBeat` operation (src/shared/oplayer/defs.ts, src/shared/montage/cutToBeat.ts) is not changed: the note is reworded in the renderer from the operation's fact string.

## Before / after
| # | Finding | Before | After | Status |
|---|---|---|---|---|
| 1 (medium) | Result note unreadable, strip overflows 47 px | "Cut to beat: Moved 3, already on the beat 0, out of tolerance 0, refused 0" wrapped to 3 lines in a 151 px box; slot sw 1121 / cw 1074 | "Moved 3 cuts onto the beat" (zero counts left out; "too far (At most)", "could not move", "Nothing to move: every cut is already on the beat"), one line 159/159 px, full text in `title`, shown as a small chip just above the bar's right end; slot sw 1022 / cw 1022 after Apply; bar row identical before/after Apply (6b); clears after 8 s (6c) | fixed |
| 2 (medium) | "Cut to beat" label overflows its button | text 63 px in 57 px box (59/51 after Apply) | all bar buttons keep natural width (`flex-shrink: 0`); "Cut to beat" sw 92 / cw 92 at 100 % and 150 %, ≥ 4 px gaps to summary and Hits; summary text is what shrinks (ellipsis, full text in `title`) | fixed |
| 3 (low) | Menu/Ctrl K label lacks "…" | "Cut to beat" | "Cut to beat…" (Edit › Trim, Ctrl K); bar button + dialog title stay "Cut to beat" | fixed |
| 4 (low) | Stale description | "…chosen in the assists bar" | "Opens the Cut to beat dialog: … with how far and at most chosen there; …" | fixed |
| 5 (low) | "Move" label unclear | Move: On the beat / Halfway / A quarter | How far: All the way / Halfway / A quarter of the way (+ tooltip "How far each cut moves toward the nearest beat"); values unchanged | fixed |
| 6 (low) | Disabled tooltip lacks the reason | "Move the cuts you already have onto the song beats" | disabled: "No beats: the song has no tempo map yet." (same text as the Ctrl K note, one constant `NO_BEATS_REASON`) | fixed (state still unreachable in practice, as the reviewer noted) |
| 7 (low) | Dialog field rhythm | shared Select spacing | unchanged | accepted by manager decision |

Codex decision (note placement): at 1366x768 the strip has ~40 px left for the summary and the note together (measured: buttons + density ≈ 520 px of a ~620 px bar, the song lane tools take the rest). Any in-row note was squeezed to 23–55 px ("M…", shot read). The note therefore stays the same element in the assists bar (`role=status`, same slot, no new toast system) but is laid out out of the row, as a chip just above the bar's right end; because it now overlays the bottom edge of the timeline it clears itself after 8 s (NOTE_MS). This follows the manager decisions (note stays in the assists-bar note slot, no new toast system).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/cutToBeatNote.test.ts test/cutToBeat.test.ts test/commands.test.ts test/shortcutSnapshot.test.ts test/uiReachability.test.ts test/uxLabelsShortlabel.test.ts test/automation.test.ts`: `tests 78, pass 78, fail 0`.
- New test/cutToBeatNote.test.ts (4 tests): wording, zero counts left out, nothing-to-move, length.
- `npm run ui:inventory`: `inventory complete: no missing menu items or shortcuts` (fixture label → "Cut to beat…").
- Full `npm test` (CSS changed, manager rule 2026-11-10): `tests 6113, pass 6103, fail 0, cancelled 0, skipped 10`.
- `npm run build`: ok. `npm run docs:map`: regenerated (was stale).

## In-app checks
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-cut-beat-k7-ui.mjs` (now runs at MM_TEST_DPR 1 and 1.5): `"pass": true`, 22/22 — builder checks 1a, 0, 1b, shot, 3, 4, 2 still PASS; new 5a/5b (button labels fit, gaps around Cut to beat, before/after Apply), 6 (note one readable line above the bar, slot does not overflow), 6b (row unchanged by the note), 6c (note clears after 8 s), at 100 % and 150 %.
Measured after Apply, 100 %: note `sw 159 / cw 159`, `sh 19 / ch 19`, bottom 713 < bar top 717; slot `sw 1022 / cw 1022`; buttons Energy 67/67, Cuts 52/52, Coverage 83/83, Cut to beat 92/92, Hits 48/48, Takes 60/60. 150 %: same, slot 1025/1025.

Shots (all Read):
- planning/app/shots/r14-cut-beat-k7-ui-review-note-mirage-1366x768.png, r14-cut-beat-k7-ui-review-note-mirage-150-1366x768.png — note readable, buttons separated, row unchanged.
- r14-cut-beat-k7-ui-review-dialog-{mirage,light,hc}-1366x768.png — "How far: All the way" readable, focus ring on Snap to; (studio, hardware, gray, pink re-shot by the same run, not re-read).
- r14-cut-beat-k7-ui-popover-mirage-1366x768.png (= docs/help/music-video/images/cut-to-beat-dialog.png), r14-cut-beat-k7-ui-popover-mirage-150-1366x768.png.
- docs/help/music-video/images/cut-to-beat-note.png (new, from the note shot).

## Commits
See CODEX-LOG line (one commit: the checkpoints share the same files and were validated together by one harness run and one full test run).

## Deviations
- One commit for checkpoints 1–4 instead of one per checkpoint (same files, validated together).
- The review-only "no song" probe was dropped from the harness (it showed the bar is not mounted without a song; nothing to check there).
- docs/spec/2026-11-03-ui-command-map.md: the combined.cutToBeat line updated (dialog, "Cut to beat…") — command-map doc, listed in Owns as "command-map … only if the label change needs them".

## Not done (no second UIREVIEW, review-loop cap)
- Song lane tools (Height / S M L / Edit / Grid·Slip·Shuffle·Spot) at the right of the strip: their Grid/Spot row is clipped vertically at 1366x768. Pre-existing (same width 393 px before Apply and before this task; owned by Arrangement / styles.css, not this task). Candidate for the visual polish queue.
- Mixer summary text at the left of the strip wraps to two lines (pre-existing, MixerDrawer).
- The bar summary ("0 suggested cuts · Coverage 100% · 0 gaps") is truncated to ~93 px at 1366x768 (by design now; full text in its tooltip).
- Context-menu entry: stays with the cp2-5 follow-up of R14-cut-beat-K7-ui (manager decision).

## Manager: delete
none
