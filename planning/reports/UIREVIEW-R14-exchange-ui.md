# UIREVIEW-R14-exchange-ui — Save / Open exchange package (Music Studio)
Agent: claude-opus (independent reviewer, did not build R14-exchange-ui)
Result: done
Verdict: **FAIL** (2 medium, no high). One fix task queued: `planning/queue/0200a3b1a-FIX-R14-exchange-ui-review.md`.

## What I looked at
- I read all 40 app shots myself: `planning/app/shots/exchange-{save,progress,saved,opened,after-undo}-<theme>-1366x768.png` for mirage, studio, hardware, light, gray, pink, hc and mirage-150. All shots exist, so no re-shoot was needed.
- Code: `src/renderer/src/components/music/ExchangeSaveDialog.tsx`, `src/renderer/src/ui/Dialog.tsx` (focus and Escape handling), `src/renderer/src/store/exchangeImport.ts` (result messages), `App.tsx:2137-2144, 3111-3112` (shared result dialog), `RenderMixDialog.tsx` (neighbour), and `planning/app/checks/exchange-ui.mjs`.
- Rules checked: menu row is present on every shot (File Edit View Media AI Tools Window Help); "Music Video" naming is correct; no control does nothing; shared Dialog/SegmentedControl/Checkbox/ProgressBar/Button are used; taskbar-safe (dialog centred in the work area, also at 150 %); help text stays out of the way.
- There is no board for this dialog. I judged it against ux-guidelines and the neighbouring Music export dialogs (Mix as audio file; Export MIDI / Import MIDI / timeline result dialogs, which share `MidiFileDialog`).

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Keyboard and focus while saving | When the dialog switches from the choices to the progress view, focus moves to Cancel. Esc means Cancel (task UX check: "Esc while saving = cancel"). | The choices view and the progress view are one reused `<Dialog>` instance, and its focus-on-open effect runs only on mount (`Dialog.tsx:42-50`). The focused "Save package…" button unmounts, so focus falls to `body`, outside the dialog. Tab is then no longer trapped, because `onKey` sits on the dialog box. With `dismissible={false}`, Esc does nothing. The progress shots show no focus ring on Cancel in any theme. | A keyboard user cannot cancel with Esc, and focus is lost during the save. | **medium** |
| 2 | Protected-project hint (`ExchangeSaveDialog.tsx:61`) | No explanation paragraphs in working UI (owner rule 2026-11-08 02:29). Put explanations behind a small "?" (InfoTip) or in a short status. | A full sentence `ui-hint` paragraph: "This project is protected: the package is encrypted and opens only in Montage Mirage with this project unlocked." | An explanation paragraph in the working UI. The harness doesn't shoot it because no protected project is exercised, so this comes from reading the code. | **medium** |
| 3 | Label column of the two segmented controls | The "Stem format" and "Bit depth" segments start at the same x, like a form grid. | "Stem format" is wider, so WAV/FLAC starts about 20 px right of 16-bit/24-bit (all themes, also at 150 %). The builder noted this too. | Ragged alignment. | low |
| 4 | Label typography | Label sizes inside one dialog match, or follow one clear hierarchy. | The segmented labels use small `ui-label` text, while the checkbox label "MIDI files for MIDI tracks" is body size. | Mixed label sizes in a three-row form. | low |
| 5 | Saved result message | Says where the package went, or matches the neighbours. | "Exchange package saved: 2 stems and 2 MIDI files." The folder is known (`SaveReply.folder`) but not shown, and there is no way to open it. Neighbour result dialogs (Export MIDI/timeline) don't show a path either, so this is consistent. | Users must remember the folder they picked. | low |
| 6 | Opened result message | Names the package clearly. | "Opened exchange: 2 stems and 2 MIDI tracks added. Undo removes them." Here "exchange" is the package title (the fixture song name), with no quotes, so it reads like broken grammar. | The title should be quoted, e.g. `Opened "exchange": …`. | low |
| 7 | Stem job line in Activity during the save | Describes a stem. | The row says "Exchange stem 02 Bass … Rendering the mix: 40%". The stage text in `src/main/audioRender.ts:548` is shared with mix renders. | Wrong word ("mix") for a stem. This is pre-existing shared text and is outside the builder's Owns. | low |
| 8 | Activity panel during and after the save | Shows progress without squeezing the arrangement. | Activity opens with one row per stem and stays open afterwards. At 1366x768 it takes about a third of the height. At 150 % only about 2 track rows stay visible (`exchange-opened-mirage-150`). The progress dialog and the Activity row both show progress and both have a Cancel (the Activity one sits behind the scrim). | Two progress views while saving. This is existing music-jobs behaviour, not specific to this feature. | low |
| 9 | Imported track names | You can tell imported tracks from the originals. | After a round-trip into the same song, the mixer shows Lead, Bass, Lead… (the same names). | This is ambiguous only when re-importing into the source song, which is the harness scenario. | low |
| 10 | Studio and Hardware themes | Visibly distinct skins. | The save shots in Studio and Hardware look almost the same as Mirage. Other tasks' Studio shots (for example `fx-editors-cp3-comp-studio`) look the same way, so this is app-wide and not from this feature. Everything is readable. | Out of scope. Noted for the theme owners. | low (not this task) |

All themes are readable: in every theme the text, the selected segments (accent fill), the checkbox, the focus ring on WAV, the primary "Save package…" button, the progress bar fill and the OK focus ring are visible. HC has clear outlines. Light and Pink have good contrast. At mirage 150 % nothing is clipped and the dialog stays inside the window.

## UX table (owner philosophy 2026-11-08)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | There are no duplicate on-screen commands: Save and Open are only in File › Export / File › Import and Ctrl K. During the save there are two progress views (dialog + Activity), see #8. | low |
| Look-alike buttons with different behaviour | Cancel in the choices view closes the dialog. Cancel in the progress view aborts the save. Same label, same place, and in context both mean "stop this", so that is acceptable. The result dialog has only OK, so there is no ambiguity. | none |
| Priority tier | Advanced (File menu + Ctrl K only). Correct, with no toolbar button. | none |
| Labels | "Stem format" and "Bit depth" are clear. "MIDI files for MIDI tracks" is understandable, though "Also save MIDI tracks as .mid" would read better (optional). "Save package…" correctly ends in an ellipsis, because a folder dialog follows. | low |
| Protected hint line | It is a paragraph, see #2. | medium |
| Progress wording | "Writing 2 of 4: Bass" is enough. It counts stems and MIDI files together, and the name tells which one. "Choose where to save the package…" covers the folder-dialog wait. | none |
| Small window | The dialog is compact (about 275 px wide at 1366x768) and fits at 150 %. The arrangement area gets crowded by Activity (#8). | low |
| Keyboard and focus | The first focus lands on WAV (ring visible in every theme). Esc closes the choices view. In the progress view focus is lost and Esc is ignored, see #1. | medium |
| Every theme readable | Yes (see above). | none |
| Help out of the way | The help page exists (`docs/help/music-video/stem-exchange.md`). The dialog has no "?" InfoTip linking to it. Adding one would also give #2 a home. | low |

## Result
- FAIL because of two medium findings (#1, #2). Both are small and confined to `ExchangeSaveDialog.tsx`, which is inside R14-exchange-ui's Owns.
- Fix task: `planning/queue/0200a3b1a-FIX-R14-exchange-ui-review.md`. I named it after this review's real queue prefix `0200a3b1` (the runner renumbered `4001gb1` to that). The task text's `4001gb1a` would sort after the 1.6.16 release gates. It includes #1, #2, #3, #6 and the optional InfoTip. #5, #7, #8, #9 and #10 are recorded here only (shared or pre-existing behaviour).
- Review-loop cap: no second UIREVIEW after the fix.
- No product code was changed in this task.
