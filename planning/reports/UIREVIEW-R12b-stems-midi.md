# UIREVIEW-R12b-stems-midi — Music "Mix as audio file", Advanced › Audio "Also save as"

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 high, 2 medium, 4 low). Fix task queued: `planning/queue/3711e1a-FIX-R12b-stems-midi-review.md`.

Reviewed commits: c007be428 (cp2 code), 5b6924b99 (cp2 docs/shots). Independent review; no product code changed.

## Journey status
Music → export the mix in several formats in one go: **works** in Advanced (3 real renders + 4 stem files read back by ffprobe, 7/7 jobs done in this review's run). **Broken** in Normal once extras are ticked: goal cards and "Reset to recommended" cannot leave "Custom settings" (finding H1).

## Evidence (all real harness, desktop mode, 1366x768)
Run: `npm run build` then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-stems-midi.mjs` → `"passAll": true` (builder's criteria unchanged; only `themeShots` now counts `>=` because review shots were added).

Builder shots read: `planning/app/shots/r12b-stems-midi-also-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `r12b-stems-midi-stems-mirage-1366x768.png`.
Review shots added by this task (read):
- `r12b-stems-midi-review-focus-{mirage,light,hc}-1366x768.png` — real Tab key (CDP) from Format onto "WAV, 16-bit": `focusVisible: true`, outline `solid 2px`.
- `r12b-stems-midi-review-cap-{mirage,light,hc}-1366x768.png` — 3 extras ticked (WAV 32 float, FLAC 16, MP3); the other 4 disabled; `title` of every disabled box `""`.
- `r12b-stems-midi-review-mp3-96k-mirage-1366x768.png` — Sample rate 96 kHz: MP3 extra dropped and disabled, label "MP3 (48 kHz or lower)".
- `r12b-stems-midi-review-normal-mirage-1366x768.png`, `r12b-stems-midi-review-normal-after-goal-mirage-1366x768.png` — Normal view with extras.

Harness probe output (verbatim):
```
"normalBefore":     { "custom": true, "selected": [], "summary": "WAV 24-bit + WAV 32-bit float + FLAC 16-bit · whole song" }
"normalAfterGoal":  { "custom": true, "selected": [], "summary": "MP3 320 kb/s + WAV 32-bit float + FLAC 16-bit · whole song" }
"normalAfterReset": { "custom": true, "selected": [], "summary": "MP3 320 kb/s + WAV 32-bit float + FLAC 16-bit · whole song" }
```
Cause (code read): `audioRecipeChoices` (src/shared/exportGoals.ts:690) spreads `...c` and keeps `also`; `recognizeAudioGoal` returns null whenever `mixAlsoFormats(c).length` (line 707). So a goal pick changes the main format but the dialog stays Custom with the hidden extras still rendered.

Not shot: 1440x900 and 150 % scale (the row is a `flex-wrap` fieldset, `.render-mix-also` styles.css:8492; at 1366x768 it ends exactly at the form edge, right 1101 = 1101, so larger scale wraps rather than clips — judged from CSS, not seen).

## Owner-rule checks
| Rule | Result |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) | present in every shot |
| Export estimate chip in the studio bar | present ("~1 s" before Export mix) |
| One page selector left | yes (Music studio pill) |
| Export window family: Normal/Advanced switch, header "?", pinned footer, Cancel then primary | yes, same as other groups |
| Tokens/typography: legend uses `ui-label`, same size as other labels; spacing tokens | yes |
| Honest UI (no control that does nothing) | **fails in Normal** (H1); disabled boxes look enabled in dark themes (M1) |
| All-themes gate | checked state readable in all 7; disabled state not distinguishable in dark/HC (M1) |
| No long hint lines in the UI | yes (explanation lives in the Audio "?") |

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| H1 | Normal view with extras ticked (goal cards, "Reset to recommended") | Picking a goal or Reset gives that goal's recipe and leaves Custom (spec: Normal and Advanced are the same request; Reset returns to recommended) | Goal click changes the main format only; extras stay; still "● Custom settings", no card selected; Reset does nothing visible (probe above, shot normal-after-goal) | Goal cards and Reset are effectively dead while extras are ticked; extra files keep being rendered without being visible in Normal except in the summary line | **high** |
| M1 | Disabled "Also save as" boxes (cap of 3 reached; MP3 above 48 kHz) | Disabled state visibly different in every theme (dimmed box AND label), per ux-guidelines disabled state | Mirage/Studio/Hardware/Gray/Pink/HC: disabled boxes and labels look the same as enabled unchecked ones; Light: box border fades, label stays full strength (shots review-cap-*) | User clicks a box that looks live and nothing happens | medium |
| M2 | Reason for greyed boxes at the cap | Reason reachable at the control (tooltip/`title` or short inline text when the cap is hit), like the MP3 "(48 kHz or lower)" label | Only the legend "(up to 3)"; disabled boxes have no title (`capTitles` all "") | Reason exists but is not tied to the disabled boxes; with M1 the user cannot tell they are disabled at all | medium |
| L1 | Footer/summary MP3 bitrate unit | Same unit everywhere: the control says "192 kbps", Activity says "Mix as MP3 192 kbps" | Footer and Normal summary say "MP3 192 kb/s" | Unit spelling differs within one dialog | low |
| L2 | MP3 extra dropped when Sample rate > 48 kHz | Silent drop is the manager decision; a short notice would help | Tick vanishes, label gains "(48 kHz or lower)"; no notice | Accepted by manager decision; note only | low |
| L3 | Dither checkbox position | Stable layout | "Add dither when reducing to 16-bit" appears/disappears between Also save as and Sample rate as 16-bit extras are ticked; MP3 quality likewise | Small layout jump; acceptable (conditional controls are the dialog's existing pattern) | low |
| L4 | Stems file count "4 files" | Count includes formats | Correct (2 tracks × 2 formats; 4 real files written); count sits top-aligned beside the select, not vertically centred | Cosmetic alignment only | low |

## UX table
| Topic | Finding | Verdict |
|---|---|---|
| Discoverability of "Also save as" | Directly under Format, one view away, legend in the same label style; good in Advanced. Not mentioned in Normal at all except the summary | ok (Advanced tier is right) |
| Label clarity | "Also save as (up to 3)" + format names identical to the Format list — clear. "(48 kHz or lower)" suffix clear | ok |
| Priority tier / Normal reads Custom | Advanced-only is correct (Rare/Advanced tier). "Custom settings from Advanced." is shown, but it does not say extras are on and there is no way out from Normal (H1) | **fail** (H1) |
| 7 inline checkboxes vs a compact control | One wrapping row of 7 short labels fits 1366x768 in one line; a multi-select popover would hide state. Inline checkboxes are the better choice here | ok |
| Greyed boxes at the cap | Reason only in the legend, disabled state invisible in 6 of 7 themes | **fail** (M1, M2) |
| Small window (1366x768) | Fits exactly on one line (right 1101 = form right 1101); wraps (flex-wrap) when wider labels/scale | ok |
| Keyboard / focus order | Tab from Format lands on the first box; visible 2 px focus ring (mirage/light/hc shots); disabled boxes are skipped by Tab (native) | ok |
| All 7 themes readable | Checked (accent fill + tick) and labels readable in all 7; disabled state see M1 | partial (M1) |
| Screen reader | `<fieldset>` + `<legend>` groups the boxes; native checkboxes; disabled exposed natively | ok |

## Follow-up
- `planning/queue/3711e1a-FIX-R12b-stems-midi-review.md` (H1, M1, M2, L1; L2–L4 optional/no change).
- Per the review-loop cap, no second UIREVIEW unless a blocking/major defect remains after the fix (the fix task self-reviews with re-shots).

## Deviations
- Extended `planning/app/checks/r12b-stems-midi.mjs` with review-only shots/probes (allowed by Owns) and relaxed `themeShots` to `>=` so the added shots do not fail the builder's criterion.
- 1440x900 / 150 % not shot (judged from CSS; see Evidence).

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it had finished. Nothing was reviewed again and no code changed. Checked on HEAD 92f56b66e:
- Review commit 7e12745c1 and fix commits a0292c56f + 8b38b3d86 are ancestors of HEAD (`git merge-base --is-ancestor`, exit 0).
- H1 fixed in source: `audioRecipeChoices` sets `also: []` (src/shared/exportGoals.ts:701), so a goal pick or Reset clears the extras.
- M2 fixed in source: disabled boxes carry `title={why}` (RenderMixDialog.tsx:241).
- FIX-R12b-stems-midi-review report: `Result: done` (M1 and L1 fixed there, with re-shots and the image check).
Verdict stays FAIL at review time, **fixed after the fix task**. No new fix task (review-loop cap).
Result: done
