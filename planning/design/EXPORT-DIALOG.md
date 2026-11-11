# Export dialog: Normal + Advanced (3511b, UX-export-normal-and-advanced)

Owner 2026-11-09 14:57: "a normal export screen as well as advanced — do what's best, not easiest".
Status: **design for manager SIGNOFF** (boards: `planning/mockups/export-normal-advanced/`). Build is the follow-up task 3511c.
Owns the export dialog redesign. 3554m keeps the Library screens and the export **queue** only (its own Coordinate note).

## 1. One window, two views of one request

- One Export window. A `Normal | Advanced` switch sits in the dialog header, **same place in both views** (UIREVIEW 3490 found a mode switch that moved sides; never again).
- Both views read and write the **same** settings: `project.render` (`format`, `resolution`, `fps`, `quality`, `hdr`, `audioQuality`, `batchCount`, …), the `store/exportRequest` draft (`scope`, `range`, `split`, `panels`, `name`, `collision`) and, in Music, the existing audio `RenderRequest`. **No new wire fields.** Saved presets (`ExportPreset` in app settings) load unchanged.
- The chosen view is remembered per user: optional app-settings key `exportView: 'normal' | 'advanced'` (missing/unknown = `normal`; no project-format change, older builds ignore it). Quick UI mode opens Normal by default; the switch is always there (modes never hide data).
- Entry points are protected and unchanged: `file.export` (File › Export…, studio-bar Export, empty state), the toolbar estimate chip (opens with the estimate details expanded, as today), Music `music.exportWav` ("Mix as audio file…") now opens the same window with Music goals; `music.exportMidi` stays separate. No new shortcut; no shortcut removed.

## 2. Normal view (start from the goal)

Order, top to bottom (1280×800 fits without scrolling in Video; Music Video scrolls only the body, footer stays):

1. **What's it for?** goal cards (`exportGoals.STUDIO_GOALS`):
   - Video: Share online · Play anywhere · Another editor · Best quality · Audio only · Archive
   - Music: Audio only · Stems · Mix
   - Music Video: Share online · Play anywhere · Another editor · Best quality · Audio only · Stems · Mix · Archive
   - Quick picks at the right of the title row: **Same as last time** (re-applies the last successful export's settings, which `project.render` already holds) and **My presets ▾** (existing saved presets).
2. **Three controls** that change with the goal: **Where** (destinations of the goal), **Size** (only sizes that make sense for the destination; default "Same as project (W×H)"; Music shows **Length** instead: whole song + tail / loop / selection), **Quality** (Smaller file · Balanced · Best → `small` / `standard` / `high`; Music → 16 / 24 / 32-bit or MP3 192/256/320).
3. **Summary** (live region): `format · size · fps · ≈ size · about time · graphics card / CPU`, then "Recommended for X." and `✓ Tested on this PC.` or "Not tested on this PC yet" (only possible for MP4 H.264, which the app always made), loudness target as advice when the destination has one. **Why this?** is a small link that opens a popover with one or two plain sentences (`whyThis()`); no paragraph text in the dialog (help-text rule 2026-11-08).
4. **Save to** (folder + Change…, existing `OutputDestination`) and **What to export** (Whole / Range / Parts; Music: Whole song / Loop range / Selection) — existing controls, compact.
5. **Before you export**: the existing `ExportChecks` list (disk space, unsupported, protected-source notes, fixes) — reused, not re-implemented.
6. Footer: estimate text (existing `ExportEstimatePanel` summary), **Add to queue**, **Export** (primary).

### Recipes (src/shared/exportGoals.ts, done in this task, 10 tests)

- A goal + destination + quality resolves to a recipe using **only formats offered by this build and verified on this PC** (the per-format test encodes `FormatTest`, `formatAvailability`). Public-safe builds never get HEVC even if a test passed. Nothing is recommended from licensing assumptions.
- Preference lists fall back in order (TV / Best / Archive prefer HEVC, then H.264); the fallback is named in "Why this?".
- A destination with no usable format is **not offered**; a goal with no usable destination is **removed from the card grid** and listed once under it: "Not offered here: **Another editor**: this PC hasn't passed a test export of Edit master (MOV). Run the test again". While the PC is still being tested the card says "Checking this PC…" (not clickable).
- Audio goals need the music engine (`audioRender`); video-only projects never start the audio service, so Video shows "Audio only" as a one-line reason, not a card.
- Backend registry (3495u2, `src/shared/codecBackends.ts`) is wired in: `goalCapabilities(..., { backends })` offers a format only when its video AND audio codec resolve to an implemented backend allowed in the build profile on this OS and present on this machine (`formatBackends`); the registry's reason is the one-line reason. Default context = active build profile, Windows, no probe; the main process may pass its probed encoder set. Public-safe Windows has no H.264/HEVC/AAC/Edit master, so YouTube / Computer / Best quality / Archive fall back to a verified WebM · VP9 (with its own "why" sentence and "isn't included in this build" wording); Vertical, Square, Phone, TV and Another editor are hidden with the reason.

### Sync rules

- Picking a goal applies `videoRecipePatch()` (format, resolution, fps, quality; HDR and custom audio back to the format default) — one undo step named "Export settings".
- Opening Normal runs `recognizeVideoGoal(settings, studio, project, caps, lastSelection)`: if the settings equal some recipe, that card/destination/quality is selected (the last user choice wins when two recipes coincide).
- If Advanced changed anything Normal can't express (HDR, custom audio, a size/fps/format no recipe uses), Normal shows **● Custom settings** + **Reset to recommended**, selects no card, shows the true summary of the custom settings and never overwrites them until the user picks a goal or resets.
- Presets work in both views (load = apply the preset fields; Normal then recognises or shows Custom).

## 3. Advanced view (everything, grouped)

Left section list, right pane, same footer. Each control maps to an **existing** field; controls that need render-pipeline work are **not built here** (the task must not touch the pipeline) and stay hidden until a pipeline task adds them — never a fake control.

| Section | Existing controls (moved here from today's dialog) | Not built yet (hidden; dashed in board) |
|---|---|---|
| Format and encoder | container + codec (`format`), encoder (Auto / graphics card / CPU via perf setting + `cpuForSize`), quality (CQ/CRF per encoder), bit depth (follows HDR) | rate control CQ/VBR/CBR, bitrate, keyframe interval, profile/level, chroma |
| Video | orientation, size / custom size, fps, fit | scaling filter, pixel aspect |
| Audio | `AudioQualityPicker` (codec, rate, bitrate, channels); Music: export as mix/stems, WAV/AIFF/FLAC/MP3, bit depth, dither, also save master | loudness normalise to target, true peak |
| Colour and HDR | HDR (HLG/PQ), reference white, HDR sample (5 s) | — |
| Range and parts | whole / range / parts, split into equal parts, per-panel files | — |
| Captions and chapters | — | burn-in, sidecar, chapters from song sections (whole section hidden until built) |
| Metadata | Music title tag | artist, copyright for video (section hidden in Video until built) |
| Several videos | `BatchFields` | — |
| After export | `AfterExportPicker`, Save to / Library, name collision | — |
| Presets | preset select, Save as preset…, Delete preset | import / export preset file |

Music shows only Audio, Range, Metadata, After export, Presets. **Show technical summary** (collapsed) lists the resolved settings read-only (container, codec + encoder + CQ, audio, colour, which test encode passed); no command-line editing.

## 4. Accessibility, layout, strings, themes

- Goal cards are toggle buttons in a labelled group (arrow keys move, Space/Enter picks); the view switch and Quality are `aria-pressed` segmented groups; the Advanced section list is a nav with `aria-current`; the summary is `aria-live="polite"`; Why this? is a popover with focus return. Full keyboard path: switch → cards → Where → Size → Quality → Why this? → Save to → What → checks → Add to queue → Export.
- Logical CSS only (`inline-size`, `margin-inline`, `inset-inline-start`); shared tokens and components (`docs/design-system/`), no raw colours. Strings through the existing string catalogue (PQ-3).
- Every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast, System) — the boards switch all of them; selected card = accent border + 12 % accent tint, which stays visible in HC (yellow border on black).
- Taskbar-safe: the dialog is sized to the window's work area (1040 px at 1280, 1240 px at 1920), body scrolls, footer always visible.

## 5. Protected vs flexible (design philosophy)

Protected: entry points, shortcuts, ExportChecks behaviour, export defaults (MP4 H.264, current quality mapping), presets, ExportRequest/RenderRequest shape, render pipeline. Flexible (decided here): grouping into goals, the Advanced section order, wording, Custom chip, Same-as-last-time quick pick.

## 6. Decisions taken (Codex decisions)

1. **Depends 3514d not met** (superseded, not queued): capabilities come from the existing per-PC format tests + build profile now; the registry later plugs into `GoalCapabilities`. Safest: uses only verified data, no licensing assumptions.
2. Advanced controls with no pipeline support are hidden, not shown disabled ("never fake a feature").
3. "Audio only" in a video-only project is a reason line, not a card (the audio service must not start for video-only projects).
4. View memory is an optional app-settings key, not a project field (no G4 format change).
5. Mockups are HTML boards switchable over all themes / sizes / studios; PNG capture was refused in this session and moves to the build task's harness shots.
