# UIREVIEW-R12b-dither-src — Mix as audio file, Advanced view, Audio group

Agent: claude-opus | Result: done | Release 1.6.12 | Lane A
Reviewer: independent (did not build R12b-dither-src).

Journey status: the Music Studio "Mix as audio file" journey stage still works (builder's real render: 44.1 kHz mono 16-bit WAV). This review found no regression that blocks it.

## Verdict: FAIL (no high, 2 medium, 5 low). Fix task queued: planning/queue/3711c1a-FIX-R12b-dither-src-review.md

## Evidence read
- planning/app/shots/r12b-dither-src-mirage-1366x768.png: read (image opened and inspected)
- planning/app/shots/r12b-dither-src-light-1366x768.png: read (image opened and inspected)
- planning/reports/R12b-dither-src.md: read
- src/renderer/src/components/music/RenderMixDialog.tsx lines 140-211 (Audio group markup): read
- Board: there is no concept board for this dialog's Advanced audio group. I judged it against the surrounding controls of the same export window and docs/spec/ux-guidelines.md.
- Not re-shot. planning/app/checks/r12b-dither-src.mjs only shoots mirage + light at 1366x768 (its loop at lines 55-59), and this task's Owns does not let me edit the check. A re-run would only reproduce the same two images. The theme/size gap is listed below as a finding (D2).

## Standing owner rules checked
| rule | result |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) on every screen | present in both shots |
| Brand: A1 mark + MONTAGE MIRAGE wordmark | present |
| Help text out of the way (no hint paragraphs) | ok: the old "Sample rate: 48 kHz (project)" hint line is gone and help sits behind "?" |
| Shared components/tokens | ok: Sample rate and Channels use the shared `Select`, the same as Export as and Format; the "?" uses the shared `Popover` |
| All themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) and 1440x900 + 1366x768 | NOT MET: only Mirage + Light at 1366x768 were shot (D2) |
| Taskbar-safe | ok: the dialog sits inside the window at 1366x768 and the body scrolls |
| Export estimate chip / studio bar | unaffected |

## Differences
| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| D1 | Audio group "?" button | Help sits where it belongs, and there is one obvious help entry per scope. Ux-guidelines: no stray controls. | A lone, unlabeled "?" sits on its own row under Channels (`.render-mix-rate-row`, which only held the removed hint line). The dialog header already has a "?" ("About the export window") 520 px away. Its popover ("About Mix as audio file") covers the whole mix (engine, encryption, stems, rate), not the Audio group. | There are two "?" buttons with overlapping scope, and one floats alone so it reads as a stray control. It also takes a whole row at 1366x768, where the body already scrolls. | medium |
| D2 | Theme / size coverage | Every theme (Studio, Hardware, Gray, Pink, High contrast as well as Mirage and Light) at 1440x900 and 1366x768, per the 2026-11-09 all-themes rule | Only Mirage and Light at 1366x768 | Disabled `<option>` rendering (MP3 above 48 kHz) and select contrast are unverified in 5 themes and at 1440x900 | medium |
| D3 | Disabled MP3 rates | The user can tell why 88.2-192 kHz are greyed out when MP3 is chosen | Disabled options with no reason except inside the "?" text ("MP3 goes up to 48 kHz") | The reason is hidden. Native `<option>` cannot carry a tooltip, but the label could, e.g. "96 kHz (not for MP3)". | low |
| D4 | Dither checkbox label | Plain words (FAMILIAR WORKFLOWS) | "Add dither (TPDF, ±1 step) when reducing to 16-bit" | This label existed before R12b. The jargon "(TPDF, ±1 step)" could move into the "?" popover. Optional. | low |
| D5 | Stale class name | Names match their purpose | `.render-mix-rate-row` now only wraps the "?" button | Code hygiene. Fix it along with D1. | low |
| D6 | Normal view after a converted choice | Shows "Custom" and no goal is highlighted | Not shown in any shot. The builder covers it in the exportGoals tests only (20/20 pass, per their report). | No visual evidence. Add one shot in the fix. | low |
| D7 | Below-the-fold content at 1366x768 | The main choices are visible without scrolling | Audio and Range are visible. Metadata is cut at the fold and the body scrolls. | Acceptable for the Advanced tier. D1 frees one row. | low |

Checks that passed:
- Sample rate options: "48 kHz (project)" comes first and the project rate is not listed twice (filtered at RenderMixDialog.tsx:180).
- Labels are clear: "Sample rate", "Channels", "Mono (left and right averaged)".
- Priority tier is right: rate and channels are Secondary and live only in Advanced.
- Order is logical: Format → dither → Sample rate → Channels.
- Keyboard: these are native selects in DOM order, and the primary button has autoFocus.
- Footer summary "WAV 16-bit 44.1 kHz mono · whole song" matches the selections in both shots.
- Light theme: select borders and text are readable, and the checkbox accent is visible.
- No duplicate rate/channel controls anywhere else in the dialog.

## Follow-ups
- planning/queue/3711c1a-FIX-R12b-dither-src-review.md (D1-D7). Review-loop cap: no second UIREVIEW unless a blocking/major defect remains after the fix.

## Re-promotion check (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was finished. The review (f9eb32f1c) and its fix FIX-R12b-dither-src-review (cursor, lane B: 85a22b921, 7784507b8) had already landed. Nothing was redone and no new fix task was queued, because 3711c1a has already run.
Verified on develop HEAD 774ce7c0a:
- Source: `RenderMixDialog.tsx:194-205`. The "?" sits on the Audio heading (`.render-mix-section-head`), and `.render-mix-rate-row` is gone (D1, D5). At :253 the dither label is "Add dither when reducing to 16-bit" (D4). At :270 the MP3-blocked rates read "(WAV/FLAC only)" (D3).
- Post-fix shots I read myself: `r12b-dither-src-studio-1366x768.png` (the "?" is next to AUDIO, there is no lone row, and Metadata starts above the fold), `r12b-dither-src-hc-1440x900.png` (high contrast: selects, checkbox and focus outline on the primary button are all readable), and `r12b-dither-src-normal-custom-mirage-1366x768.png` (Normal shows "● Custom settings", no goal is pressed, and the summary says "Custom settings from Advanced") (D2, D6).
- Remaining (low, not filed, review-loop cap): the tracked `r12b-dither-src-mirage-1366x768.png` and `-light-1366x768.png` on develop still show the pre-fix layout. Lane B merges leave out planning/, so the re-shot copies stayed in lane B. The next run of `planning/app/checks/r12b-dither-src.mjs` in lane A refreshes them.
Verdict after the fix: PASS. No blocking or major difference remains. Signoff is the manager's.

## Commits
- this report: see CODEX-LOG line / git log ("UIREVIEW-R12b-dither-src: ... (Claude)")
