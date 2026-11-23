# UIREVIEW-CA-text-edit-fix — re-review of "Edit by transcript" after FIX-CA-text-edit-review

Agent: claude-opus
Result: done
Verdict: **PASS** — H1 and M1–M5 fixed; only the four low items from the first review remain open (already in `planning/queue-hold/2000a11-HOLD-CA-text-edit-polish.md`). No further fix round (review-loop cap).

## Evidence read
- Shots (Read as images, all 1280x800): `planning/app/shots/ca-text-edit-sel-mirage.png`, `-sel-light.png`, `-sel-gray.png`, `-sel-hc.png`, `-quick.png`, `-fillers.png`, `-ctrlk.png`.
- Help page `docs/help/video/edit-by-transcript.md` (read in full).
- Code diff of commit eca4ad862: `TranscriptPanel.tsx` (`transcriptKeyAction`, roving tabindex, `registerCommands`), `styles.css` (`transcript-*` rules), `src/shared/commands.ts` (`text.cutTranscriptSelection`).
- Fix report `planning/reports/FIX-CA-text-edit-review.md` (harness "ALL PASS 20" is the builder's output; this session did not re-run the app harness, so the keyboard walk is confirmed from code + unit test + the builder's harness lines, not from a fresh run).
- Re-run in this session: `node --import ./test/ts-hooks.mjs --test test/transcriptTextCut.test.ts` → **tests 8, pass 8, fail 0** (includes "word list keys are handled locally (and stopped); modified keys go to the global shortcuts" and "Cut selected words is a local Delete command in the registry").

## Difference table (original findings)
| # | Finding | Now | Status |
|---|---|---|---|
| H1 | No help page / tutorial | `docs/help/video/edit-by-transcript.md` with 3 real harness shots, linked from video README, captions page, COVERAGE.md; tutorial section in topic `overlays-titles`. Text matches what the shots show (Advanced only, Delete/Shift+arrows, Fillers list, estimated word times). | **fixed** |
| M1 | One tab stop per word | `tabIndex` is 0 only for the selection end / current / first word, -1 for the rest (diff `tabIndex={w.i === focusWord ? 0 : -1}`); harness line `tabStops:1` and Tab walk `["word","INPUT","Go to"]`. | **fixed** |
| M2 | Arrow/Delete leak to global shortcuts | `onKey` uses `transcriptKeyAction`, then `preventDefault` + `stopPropagation`; Ctrl/Alt/Meta chords still pass through; unit test asserts both; harness window keydown spy `reached: []`. Not re-run in-app here. | **fixed** |
| M3 | Selection not distinct / not verified per theme | Selection = solid `--accent` fill + `--accent-fg` text, current bold, hit underline, own focus ring. Seen in Mirage, Light, Gray, HC shots: "Hello um everyone" clearly filled vs plain "second line here". Contrast on Light/Gray/HC is acceptable (white on strong pink). | **fixed** |
| M4 | Evidence: themes, size, modes, fillers | Four themes at 1280x800, Quick shot (panel absent, guided steps shown), fillers shot (filler ticked + pause, "Tick all / Reject all / Cut ticked (1)"), Ctrl K shot. | **fixed** |
| M5 | Not in Ctrl K | Ctrl K shot: "Cut selected words · Edit · Del" at the top of the results. Registered as local Delete, held from automation. | **fixed** |
| L1 | "Reject all" label | unchanged (still "Reject all" in the fillers shot; the help page describes it correctly as "clears the ticks") | open (hold file) |
| L2 | Inline styles | moved to `transcript-*` classes with tokens | fixed (bonus) |
| L3 | Find a word: no hit count / next-prev | unchanged | open (hold file) |
| L4 | Permanent hint line | unchanged | open (hold file) |
| L5 | Field layout in narrow inspector | unchanged; "Find a word" field is still narrower than the row | open (hold file) |

## New observations (low, no action)
- Light-theme shot: the timeline lane area stays dark. The builder disclosed this as pre-existing (theme set by data attributes in the harness) and it is outside this panel.
- The Properties panel scroll position in the shots hides the "Edit by transcript" summary row; the selected run and Cut button are visible, which is what the shot shows.
- The mouse-focus ring on "Go to" in the fillers shot is the shared button focus style; fine.

## Checks requested
- Keyboard walk: Tab (one stop, then next control), Left/Right, Shift+Left/Right, Delete/Backspace on the word list handled and stopped locally; verified by code and unit test, builder harness lines match.
- All themes (Mirage, Light, Gray, HC) evidenced; 1280x800; Quick vs Advanced evidenced.

## Follow-ups
- Open lows: `planning/queue-hold/2000a11-HOLD-CA-text-edit-polish.md` (L1, L3, L4, L5). No new file needed.

## Manager: delete
none
