# UIREVIEW-DAW-D17d-export-dialog-recheck: Mix-as dialog (RenderMixDialog), review after fix 3459c1a
Agent: claude-opus
Result: done (verdict PASS, no fix task queued)

Journey: Music Studio > Mix as audio file (one mix / stems, WAV/AIFF/FLAC/MP3) unchanged in behaviour; this is a visual/usability review only. No product code changed.

## Verdict
**PASS: no high, no medium.** The previous medium finding (#2, primary action styled secondary) is **fixed**: the render button is now the filled brand-pink primary button in both themes and both sizes, and Cancel stays outlined/secondary, so the two no longer look alike even without focus. Both lows the fix took on (#4 lone "?" row, #7 count without a reason) are fixed too. What remains is low/Flexible or known MISSING.

Read myself: `planning/designs/concept/ExportV2.png`, `planning/app/shots/daw-d17d-stems-mirage-1366x768.png`, `daw-d17d-stems-light-1366x768.png`, `daw-d17d-stems-mirage-1440x900.png`, `daw-d17d-stems-light-1440x900.png`. Code checked: `RenderMixDialog.tsx:87` (`<Button kind="primary" autoFocus …>`), `:111` (count `title` text), `:145-154` (shared `Popover` "?" inside `.render-mix-rate-row`), `styles.css:7021` (rule uses `var(--space-3)` token only). No new shots needed.

Board note (unchanged): ExportV2 draws the Video tab of a full-page unified Export screen; Stems appear only as a preset and as a queue row ("8 × WAV 24-bit"). The Stems content is judged on usability and the board's visual intent.

## Previous review's findings
| # (prev) | Finding | Severity then | Now |
|---|---|---|---|
| 2 | Primary action "Choose folder and render…" styled secondary | medium | **Fixed**: filled pink primary in mirage (dark text on bright pink, like the board's "Export now") and light (white text on deeper pink); Cancel outlined |
| 4 | "?" alone on its own row | low | **Fixed**: "?" sits on the "Sample rate: 48 kHz (project)" line; no extra row |
| 7 | "2 files" with no reason | low | **Fixed** in code (`title` "Muted, empty and (when some tracks are soloed) unsoloed tracks are skipped"; same sentence in the "?" popover). Tooltip not visible in a static shot |
| 3 | Primary left, Cancel right (board: primary rightmost) | low (Flexible) | Unchanged, Flexible (manager decision) |
| 5 | Larger labels, one column vs board's small muted labels in a grid | low (Flexible) | Unchanged, Flexible |

## Difference table (board vs app)
| # | Element | Board (ExportV2) | App (4 shots) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Container | Full-page Export screen | Modal "Mix as audio file" | Unified page not built | MISSING (below) |
| 2 | Primary action | Filled brand-pink "Export now", dark text | Filled brand-pink "Choose folder and render…"; mirage dark text, light white text; autofocus ring on top | Matches intent | ok |
| 3 | Secondary action | Outlined "Add to queue" | Outlined "Cancel" | Different action (queue is MISSING) | ok |
| 4 | Action order | Secondary then primary (primary rightmost) | Primary then Cancel | Order differs | low (Flexible, kept) |
| 5 | Field labels / grid | Small muted labels, 2–3 column grid | Bright ~13 px labels, one column | Typography/grid differ; one column fits a 6-field modal | low (Flexible, kept) |
| 6 | Format text | "WAV 24-bit 48k" | "WAV, 24-bit" + sample-rate line | Accepted earlier | low (kept) |
| 7 | Stem count | "8 × WAV 24-bit" | "2 files" next to Export as, hover reason | Matches intent | ok |
| 8 | "?" help | none | Square "?" button on the sample-rate line | The "?" box (~32 px) is taller than the small muted line it sits on, so the row looks slightly heavy; the piano roll uses a smaller bare "?" | low |
| 9 | Accent | Pink brand underline | Pink top border on dialog | Consistent with brand | ok |
| 10 | Themes | Dark board | Mirage and light both clean, readable | — | ok |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None | ok |
| Look-alike buttons, different behaviour | Fixed: primary filled, Cancel outlined | ok |
| Priority tier | Export as / Format first (primary), range/tail/title secondary, help rare behind "?" | ok |
| Labels / tooltips | Clear field labels; count has a reason tooltip; "?" has an accessible label "About Mix as audio file" | ok |
| Command registry / Ctrl K | `music.exportWav` "Mix as audio file…" (File menu, Ctrl K), unchanged | ok |
| Next step obvious | Primary button says what happens (folder picker then render) and now has primary weight | ok |
| Clutter vs space | Compact; no wasted row; "?" size slightly heavy (#8) | low |
| Small window 1366x768 | Dialog top ~152 px, bottom ~617 px, no scroll, inside the work area | ok |
| Keyboard / focus | Primary autofocused with visible ring; Cancel and × reachable | ok |
| Honest UI | Count real (planStems / audibleStemTracks); tooltip text matches the rule | ok |

## Owner rules checked
- Help text out of the way: OK (one short read-only line, details behind "?").
- Shared components / tokens: OK (shared Button kind primary, Select, TextField, Checkbox, Popover; new CSS rule uses spacing token only).
- Taskbar-safe dialog: OK at 1366x768 and 1440x900.
- Menu row (File Edit View Media AI Tools Window Help), AI button, "Music Video" tab name: present behind the modal.
- Brand: MONTAGE MIRAGE wordmark + mark in the top row: OK.

## MISSING (not failures)
- Unified full-page Export screen (Video/Audio/Stems/Captions/Range tabs, preset tree, render queue, export several at once, publish): not part of DAW-D17 (manager decision in earlier reviews).
- "Add to queue": belongs to the unified Export screen; the dialog always runs as a job.

## Follow-ups
None queued (PASS). Optional low #8 ("?" button size on the sample-rate line) can be folded into the unified Export screen work; not worth its own task.

## Reviewer decisions
- Codex decision: #8 is low; it is the shared Popover trigger at its normal size and costs no space.
- Manager: delete: none.
- Manager writes the SIGNOFF line.
