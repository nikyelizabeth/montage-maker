# UIREVIEW — UX-export-normal-and-advanced-build (3511c1)

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **FAIL** (4 medium differences, no high; no Protected-tier deviation). One fix task queued: planning/queue/3511c1a-FIX-UX-export-normal-and-advanced-review.md.

## Journey status
Export journeys unchanged in behaviour per the build report (same entry points, same ExportRequest / RenderRequest). This review found no journey regression; findings are layout/consistency only.

## Read (checkpoint 1)
- Spec planning/design/EXPORT-DIALOG.md (whole), planning/mockups/export-normal-advanced/SIGNOFF.md (notes a-d), build report planning/reports/UX-export-normal-and-advanced-build.md.
- Side-by-sides (board left, app right), read as images: planning/reports/fidelity/export-normal-video-1920.png, export-advanced-video-1920.png, export-normal-music-1920.png, export-advanced-music-1920.png, export-normal-combined-1920.png. These contain the board renders board-export-{normal,advanced}-{video,music}-mirage-1920 and board-export-normal-combined-mirage-1920.
- App shots read: ux-export-video-normal-mirage-1366x768.png, ux-export-video-advanced-mirage-1366x768.png, ux-export-combined-normal-hc-1366x768.png, ux-export-music-normal-light-1366x768.png, ux-export-music-advanced-light-1366x768.png.
- Not read as separate images (the 84-shot set is per-theme repeats of the same layout; harness 22/22 PASS per the build report): the remaining theme/size combinations and the board variants hc / light-custom / music-light-unavailable / combined-1280. Theme coverage here: Mirage, Light, High contrast.
- Code check: src/renderer/src/components/music/RenderMixDialog.tsx:163-165 (dither and "Also save the full mix" exist, shown only for 16-bit / stems, so they are not missing).

## Standing owner rules
| Rule | Result |
|---|---|
| Menu row on every app screen | present behind the dialog in every shot |
| "Music Video" naming | studio pill/tab say Music Video; window title "Export video" (decision 3) |
| Estimate chip before Export in the studio bar | present (Video "Est. export", Music "Est. mix") |
| Honest UI / no fake controls | not-built controls are not rendered (note d) — pass |
| Tokens / shared components | ChoiceCards, SegmentedControl, Select, Button, Popover used |
| All themes | Mirage, Light, HC read: text readable, selected card visible (HC pink border on black), focus ring visible on Music primary |
| Taskbar-safe | dialog keeps a margin inside the window at 1366; footer always visible |

## Board vs app
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Normal/Advanced switch position | same place in both views (spec §1, "never again" after UIREVIEW 3490) | Video 1366: same y (dialog fills height). Video 1920: Normal header y≈139, Advanced y≈161 (display px of side-by-side x1.25). Music 1366: Normal y=218, Advanced y=137; Music 1920 also moves | dialog is vertically centred and its height changes per view, so the switch (and the close X) jumps up/down when switching | **medium** |
| Summary line | format · size · fps · ≈ MB · about time · encoder | format · size · fps · encoder; ≈ size / time only in the full Estimate panel | estimate missing from the summary | **medium** (with next row) |
| Estimate / footer | one-line "≈ 210 MB · about 1 min on this PC · 61 GB free" in the footer | full ExportEstimatePanel (8 rows + Estimate details) inside the body, Normal and Advanced | Video Normal no longer fits 1366x768 without scrolling (spec: 1280x800 fits in Video); Before you export pushed down; footer has no estimate | **medium** |
| Advanced top area (Video) | header, then nav + pane directly | "Before you export" + "Quick choice: YouTube / Phone (vertical) / TV" above the nav, outside the section layout | not in board; Quick choice duplicates Normal's goal cards (two controls for one job, different names) | **medium** |
| Footer buttons across windows | Add to queue + Export (primary right) in every studio | Video: Cancel · Export (primary right). Music: "Choose file and render…" (primary left) · Cancel | button order and primary label differ between the two views of "one window" | **medium** |
| Title | "Export · Summer Trip" | "Export video" / "Mix as audio file" | decision 3 | low (decided) |
| Add to queue | button | absent; Export already queues | decision 1 | low (decided) |
| Close X | in the header row, right of "?" | small X in the top-right corner above the header row | position differs from board | low |
| Video goal cards | 5 in a row | 5 in a row of 6 | match | — |
| Music Video goal cards | 8 in 2×4 | 8 in 2×4 | match | — |
| Audio only reason line (Video) | yes | yes | match | — |
| Same as last time / My presets | yes | Video, Music Video yes; Music no | Music has no data source (recorded, never fake) | low |
| Where / Size(Length) / Quality | yes | yes | match | — |
| Why this? | link | button opening popover | match in behaviour | — |
| Save to | path field + Change… | folder text + Change… | match in behaviour | — |
| What to export | Whole / Range / Parts | Whole / Part / Each panel | existing scopes | — |
| Music Normal Save to / What to export / checks | yes | absent (Length select; file chosen on render) | recorded with reason | low |
| Advanced Video nav | 10 sections | 8 (Captions, Metadata not built) | per spec | — |
| Advanced Format and encoder | 3×2 selects (container, encoder, quality …) | radio list of formats + Quality select; no Encoder select | controls moved, not re-skinned | low |
| Advanced Music | nav: Audio, Range, Metadata, After export, Presets + tech summary | Audio / Range and parts / Metadata as headed groups in one pane; no technical summary | decision 2; missing tech summary | low |
| Music footer vs summary (note b) | must agree | both "WAV 24-bit · whole song" | match | — |
| Not-built controls (note d) | dashed | not rendered | match | — |
| Themes | all | Mirage, Light, HC checked | match | — |

## UX check (owner philosophy)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | Advanced "Quick choice" (YouTube / Phone / TV) duplicates Normal's goal cards + Where | medium |
| Look-alike buttons, different behaviour | Music primary "Choose file and render…" vs Video "Export": same role, different label and position | medium |
| Wrong priority tier | full 8-row Estimate panel at Primary tier in Normal; board puts a one-line estimate there and the details behind "Estimate details" | medium |
| Unclear labels | "Part" / "Each panel" fine; "Tail after the last clip (seconds)" plain number field without unit control — acceptable | low |
| Command registry / Ctrl K | entry commands unchanged (file.export, music.exportWav); no new actions needing registration | ok |
| Next step obvious | yes, Export / Choose file and render is primary | ok |
| Clutter vs wasted space | Video Normal 1920: right third empty in card row (5 of 6 columns) — board does the same; Advanced estimate panel adds clutter | low |
| Small-window usability | 1366: Video Normal body scrolls (estimate panel); footer stays visible | medium (with estimate row) |
| Keyboard / focus | focus ring visible on Music primary (Light); not walked by keyboard in this review | low (not verified) |
| View switch same place | moves vertically (see first row) | medium |
| No fake controls | none rendered | ok |

## Fix task
planning/queue/3511c1a-FIX-UX-export-normal-and-advanced-review.md (one fix round; review-loop cap: anything left after it goes to queue-hold).

## Manager
- Manager: delete planning/queue-hold/UIREVIEW-UX-export-normal-and-advanced-build-waiting.md (superseded; also listed by the builder).
