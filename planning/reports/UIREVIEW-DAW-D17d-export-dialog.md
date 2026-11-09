# UIREVIEW-DAW-D17d-export-dialog: Mix-as dialog (RenderMixDialog), visual re-review
Agent: claude-opus
Result: done (review complete; verdict FAIL on 1 medium, fix queued)

## Verdict
**FAIL: 1 medium, no high.** All medium findings of the first review (UIREVIEW-DAW-D17) are fixed and visible in the shots. One new medium: the primary action "Choose folder and render…" uses the secondary button style (`<Button>` with default `kind='secondary'`, `RenderMixDialog.tsx:96`). In both themes it only stands out because of its autofocus ring, so after focus moves it looks the same as Cancel. The board's primary action ("Export now") is the filled brand-pink primary button, and 19 other components already use `kind="primary"` for their main action.

Read myself: `planning/designs/concept/ExportV2.png`, `planning/app/shots/daw-d17d-stems-mirage-1366x768.png`, `daw-d17d-stems-mirage-1440x900.png`, `daw-d17d-stems-light-1366x768.png`, `daw-d17d-stems-light-1440x900.png`. Also read: `RenderMixDialog.tsx` lines 78-157, `ui/Button.tsx` (default kind), `music.exportWav` in `src/shared/commands.ts:115`. I did not take new shots; the four D17d shots cover what this review needed.

Board note: ExportV2 draws the **Video** tab of a full-page unified Export screen. Stems appear only as a preset ("Stems (per track)") and as a queue row ("Sunset Session — stems / 8 × WAV 24-bit"). So the Stems content is judged on usability and on what the board is clearly aiming for.

## Previous review's medium findings
| # (prev) | Finding | Now |
|---|---|---|
| 2 | Stems choice buried 5th | **Fixed**: "Export as" is the first field in all 4 shots |
| 3 | Explanation paragraphs in form | **Fixed**: no paragraphs; one short "Sample rate: 48 kHz (project)" line, and the rest is behind "?" (shared Popover) |
| 4 | Raw controls, qaUi red | **Fixed**: shared Select/TextField/Checkbox (fix report quotes qaUi pass); controls look the same as the other app selects (e.g. piano roll "Clip" select) |
| 5 | No stem count | **Fixed**: "2 files" next to Export as (harness: 2 audible MIDI tracks; empty audio tracks are skipped) |
| usability 1 | Three names for one command | **Fixed**: dialog title, command label "Mix as audio file…" and description (WAV/AIFF/FLAC/MP3/stems) match |
| Small window | Not verifiable before | **OK**: at 1366x768 the whole dialog fits (top ~140 px, bottom ~630 px); no scrolling, nothing under the taskbar |

## Difference table (board vs app)
| # | Element | Board (ExportV2) | App (shots) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Container | Full-page Export screen | Modal "Mix as audio file" | Unified page not built | MISSING (below) |
| 2 | Primary action style | "Export now" filled brand pink (both footer and top bar) | "Choose folder and render…" secondary style (dark fill in mirage, white in light) + pink focus ring from autoFocus | Primary not marked as primary; without focus (Tab to a field) it looks the same as Cancel | **medium** |
| 3 | Primary action order | "Add to queue" then "Export now" (primary rightmost) | Primary left, Cancel right | Order differs from the board; app convention elsewhere varies | low (Flexible) |
| 4 | "?" help button placement | Board has no help; app pattern: "?" next to a section title (piano roll "PIANO ROLL ?") | "?" on its own row under the sample-rate line, bottom-left of the form | Uses a full row for one small button, far from the title it explains | low |
| 5 | Field labels | Small muted labels (≈11 px, grey) above fields, laid out in a 2–3 column grid | Larger bright labels (≈13 px), one column | Typography/grid differ; one column is fine for 5–7 fields in a modal | low (Flexible) |
| 6 | Format option text | "WAV 24-bit 48k" | "WAV, 24-bit" + "Sample rate: 48 kHz (project)" line | Accepted in previous review | low (kept) |
| 7 | Stem count | "8 × WAV 24-bit" | "2 files" | Matches the intent; no hint *why* 2 while 6 tracks are listed (empty tracks skipped) | low |
| 8 | Accent line | Pink brand underline in top bar | Pink top border on the dialog | Consistent with brand | ok |
| 9 | Theme | Dark board | Mirage and light both render cleanly, readable contrast | — | ok |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None | ok |
| Look-alike buttons with different behaviour | "Choose folder and render…" and "Cancel" share the same secondary style (see #2) | medium (same as #2) |
| Priority tier | Export as / Format = primary (top); Range/Tail/Title = secondary; help = rare behind "?": correct | ok |
| Labels / tooltips | Clear: "Export as", "What to render", "Tail after the last clip (seconds)", "Title tag (optional, same for every stem)". "2 files" could use a tooltip "Silent or empty tracks are skipped" | low |
| Command registry / Ctrl K | `music.exportWav` "Mix as audio file…" in File menu, description finds mp3/flac/aiff/stems | ok |
| Next step obvious | Button text says what happens next (folder picker, then render) | ok, but weak visual weight (#2) |
| Clutter vs space | Compact; only the lone "?" row is wasted space (#4) | low |
| Small window 1366x768 | Fits, no scroll, inside the work area | ok |
| Keyboard / focus | Primary has autoFocus (visible ring); labels bound; aria-live text on mode change (code) | ok |
| Honest UI | Loop option disabled with reason; count is real (planStems) | ok |

## Owner rules checked
- Help text out of the way: OK (only one short read-only line; details behind "?").
- Shared components/tokens: OK for controls; primary button misses the shared `kind="primary"` (#2).
- Taskbar-safe: OK at 1366x768 and 1440x900.
- Menu row present behind the modal (File Edit View Media AI Tools Window Help): OK. AI button present: OK. Music Video naming in the studio tabs: OK.
- One command = one registry entry: OK.

## MISSING (not failures)
- Unified full-page Export screen (tabs Video/Audio/Stems/Captions/Range, presets tree, render queue, export several at once, publish). Reason: not part of DAW-D17 (manager decision in the previous review); not queued here.
- "Add to queue" button: the dialog always runs as a job; a separate queue action belongs to the unified Export screen.

## Follow-ups queued
- `planning/queue/3459c1a-FIX-UIREVIEW-DAW-D17d-export-dialog.md` (#2 medium; optional lows #4, #7).
- `planning/queue/3459c1b-UIREVIEW-DAW-D17d-export-dialog-recheck.md` (re-review after the fix).

## Reviewer decisions
- Codex decision: #2 is medium, not high. The action is still findable (it has a clear label and focus) but it breaks the shared primary-action pattern and the board's visual intent.
- Codex decision: button order (#3) stays Flexible; not part of the fix.
- Manager: delete: none.
