# UIREVIEW-DAW-D17-export-dialog: Mix-as dialog (RenderMixDialog), Format / MP3 quality / Title tag / Files (stems)
Agent: claude-opus
Result: partial (code-level and board review done; visual comparison waits for the D17d shots)

## Verdict
**FAIL (medium findings, no high).** Visual comparison could NOT be done: the D17c app shots named by the task do not exist. DAW-D17c ended `partial` and moved the harness shots (Stems, 1366x768 + 1440x900, mirage + light) to `planning/queue/3459c-DAW-D17d-stems-native-null-and-harness.md`. No shot under planning/app/shots matches d17/stem/mix-as (Glob checked). Writing a new harness check is outside this review's Owns, so the visual part moves to the re-review `3459c1`, which runs after 3459c has taken the shots.

What was reviewed: `planning/designs/concept/ExportV2.png` (Read), `src/renderer/src/components/music/RenderMixDialog.tsx` (read-only), the command entry `music.exportWav` in `src/shared/commands.ts:115`, `MusicToolbarEstimate.tsx` labels, the pre-existing qaUi failure recorded in the PQ-7 report.

Board note: ExportV2.png shows the **Video** tab of a full-page unified Export screen (tabs Video | Audio | Stems | Captions | Range, Presets tree with Audio > WAV 24-bit 48k / MP3 320 / Stems (per track), Render queue panel). The board does **not** draw the Stems tab content, so the Stems controls are judged on usability and on the board's visible intent (the queue row "Sunset Session — stems / 8 × WAV 24-bit").

## Difference table (board vs app)
| # | Element | Board (ExportV2) | App (RenderMixDialog, from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Container | Full-page Export screen with tabs, presets tree, render queue | Modal Dialog "Mix as audio file" | Unified Export page not built; see MISSING | MISSING (not a failure here) |
| 2 | Stems choice | Own top-level tab "Stems" / preset "Stems (per track)" | `Files` select is the **5th** field, after Title tag | The most consequential choice (one file vs a folder of stems; changes the primary button) is buried at the bottom | medium |
| 3 | Explanatory text | None in the form; short sub-labels only | Two muted paragraphs at the top (engine/FFmpeg/job, .mmenc) + a sample-rate sentence at the bottom | Breaks owner rule "Help text stays out of the way" (2026-11-08 02:29): explanations go behind a "?" popover / help page | medium |
| 4 | Controls | Shared dropdown/field components (Format, Quality, File name boxes) | Raw `<select>`/`<input>` x6; full suite fails qaUi "RenderMixDialog.tsx: 6 raw controls, allowed 4" | Not using the shared component library; a gate is red because of it | medium |
| 5 | Stem count / result preview | Queue row shows "8 × WAV 24-bit" | No indication how many files the stems choice will produce | User cannot see what they get before picking a folder | medium |
| 6 | Primary action | "Export now" (+ "Add to queue") | "Choose file and render…" / "Choose folder and render…" | Wording differs; app wording is honest (save dialog first) | low (Flexible tier, keep) |
| 7 | MP3 quality default | Preset "MP3 320" | Default 192 kbps (`DEFAULT_MP3_KBPS`) | Board's audio preset implies 320 | low |
| 8 | Format label | "WAV 24-bit 48k" | "WAV, 24-bit" + sample rate in footer text | Sample rate not in the option; acceptable (project rate always used) | low |
| 9 | Title tag with stems | — | One Title field applies to every stem | Unclear whether stems get "Title" or "Title – Track"; label does not say | low |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Discoverability / Ctrl K | Command `music.exportWav` is still labelled "Mix as WAV…" with description "WAV file (16/24-bit or 32-bit float)"; Ctrl K search for "MP3", "FLAC", "AIFF" or "stems" will not find the dialog. The estimate chip says "Open Mix as WAV". Dialog title says "Mix as audio file": three names for one command | medium |
| Field order | Range, Tail, Format, (MP3 quality), Title, Files, checkboxes: "what files" should come first (Files), then Format/quality, then Range/Tail, then Title | medium (same as #2) |
| Wording | "Files" label is vague; "Output" or "Export as" with options "One mix file / Stems: one per track / Stems: one per folder or group" reads better | low |
| Conditional controls | MP3 quality appears only for MP3, dither only for 16-bit non-MP3, "Also save the full mix (Master)" only for stems: good, honest | ok |
| Focus / keyboard | Primary button has autoFocus, so Enter starts at once; all fields have `<label htmlFor>`; checkboxes wrapped in labels; Escape closes unless busy: ok. After switching Files the button text changes but nothing announces it (no aria-live): low | low |
| Honest UI | No control that does nothing; loop option disabled with reason; limitation shown as alert: ok | ok |
| Small window (1366x768) | Not verifiable without shots; the dialog has up to 8 fields + 3 paragraphs, likely to need scrolling at 1366x768 125% | re-check in 3459c1 |

## MISSING (not failures)
- Unified full-page Export screen (tabs, presets tree, render queue, export-several-at-once, publish). Reason: not part of DAW-D17; this task reviews the existing Mix-as dialog only. Not queued by this review.

## Owner rules checked
- "Help text stays out of the way": violated (#3).
- Shared components/tokens: violated (#4, qaUi red).
- One command = one registry implementation: OK (single `music.exportWav`), but its label/description are stale (usability row 1).
- Music features behind `musicStudio`: OK (`needs: ['unlocked','music-studio']`).
- Menu row, AI button, Music Video naming: not applicable to a modal; check in shots.

## Follow-ups queued
- `planning/queue/3459b1a-FIX-UIREVIEW-DAW-D17-export-dialog.md` (fixes #2-#5 and the command label; sorts before 3459c so the D17d shots show the fixed dialog).
- `planning/queue/3459c1-UIREVIEW-DAW-D17d-export-dialog.md` (re-review incl. the visual comparison, after 3459c takes the shots; this is also the review 3459c's manager decision asks for).

## Reviewer decisions
- Codex decision: the missing shots are not a reason to stop as `waiting`: the code-level findings are real now, and the fix should land before 3459c shoots, so the shots show the final dialog.
- Codex decision: keep the honest button wording ("Choose file/folder and render…") instead of the board's "Export now", because a save dialog follows.
