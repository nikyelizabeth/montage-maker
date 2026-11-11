# UX-export-normal-and-advanced-build (3511c) — report

Agent: claude-opus
Result: done (checkpoints 1-5). UI review follows: planning/queue/3511c1-UIREVIEW-UX-export-normal-and-advanced-build.md (already queued). Manager SIGNOFF of the build pending.

## Journey status
Export journeys (Video export, Music "Mix as audio file", Music Video export) keep working end to end: same entry points (File › Export…, studio-bar Export, toolbar estimate chip, `music.exportWav`), same ExportRequest / audio RenderRequest, same presets, same defaults. No journey stage regressed; the four Music harness journeys that drive the mix controls now click the Advanced switch first.

## What / why
Export window redesign per planning/design/EXPORT-DIALOG.md and the signed boards (SIGNOFF PASS-with-notes, 2026-11-11 00:45): one window, `Normal | Advanced` over the same settings.

| Checkpoint | Commit | What |
|---|---|---|
| 1 | 7ecd1d9c | Advanced view: today's controls grouped into sections (Format and encoder, Video, Audio, Colour and HDR, Range and parts, Several videos, After export, Presets) with a nav (`aria-current`), "!" marker on sections that block the export, read-only "Show technical summary". Not-built sections (Captions and chapters; video Metadata) are not listed. Shared `Dialog` got `headExtra` + `className`. |
| 2 | 737c1f72 | Normal view (`ExportNormal`, `ExportSummary`, new shared `ui/ChoiceCards`): goal cards, Where / Size / Quality, live summary + "Why this?" popover, "● Custom settings" + Reset to recommended, "Not offered here" line with one-line reasons and "Run the test again", Same as last time, My presets. View remembered in app setting `exportView` (Quick opens Normal). A goal pick is ONE undo step "Export settings" (`editRender(patch, label)`). Music Video sound goals hand over to the Music mix window. |
| 3 | e2606aea | Music route: "Mix as audio file" is the export window's Music view (Normal: Audio only / Stems / Mix, Where, Length, Quality; Advanced: Audio / Range / Metadata, same controls). `mixRenderRequest()` = exactly the old dialog's request; footer and summary both from `mixSummary()` (SIGNOFF note b). |
| 4 | (this commit) | Harness check `planning/app/checks/ux-export-normal-advanced.mjs` (Video, Music, Music Video × 7 themes × Normal/Advanced × 1366x768 + 1920x1080 = 84 shots); board renderer `ux-export-boards-shot.mjs`; fixes from the comparison: Video cards one row of 6 (board), header "?" popover in both windows, Music window narrowed to 900 px, ExportChecks' duplicate "Quick choice" hidden in Normal (kept in Advanced). |

| 5 | (last commit) | Help page docs/help/video/export-normal-advanced.md with real harness shots (docs/help/video/images/export-normal.png, export-advanced.png, docs/help/music/images/export-mix-normal.png); docs/help/music/export-wav.md points to the two views; UI-FEATURE-INVENTORY regenerated with the export window entry; raw selects/buttons in the new views replaced by shared Select / Button / SegmentedControl / ListRow (raw-control ratchet). |

## Final checks (before the last commit)
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-timeout=60000 --test-concurrency=8 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, same as `npm test`): **tests 3726, pass 3723, fail 0, cancelled 0, skipped 3**. The first full run had 1 failure (`test/ui/qaUi.test.ts` "controls: … ExportNormal.tsx: 4 raw controls, allowed 0", then ExportSetup.tsx 40 > 34); fixed by using the shared controls, not by growing the allowlist.
- `npm run build`: ok (electron-vite, main/preload/renderer built).
- `npm run typecheck`: clean. `npm run lint:boundaries`: ratchet ok. `npm run docs:map`: regenerated.
- Harness after the last UI change: 1366x768 all themes 22/22 PASS (42 shots); 1920x1080 all themes 22/22 PASS (42 shots).

## Queue
- UI review re-queued as planning/queue/3511c1-UIREVIEW-UX-export-normal-and-advanced-build.md (the earlier copy waited twice before the build existed).
- Manager: delete planning/queue-hold/UIREVIEW-UX-export-normal-and-advanced-build-waiting.md (superseded by the re-queued file).

## Not done / follow-ups (for the UIREVIEW / visual polish)
- One-line estimate in the footer (board) — today the full ExportEstimatePanel sits in the body.
- Advanced "Format and encoder" as three selects (board) instead of today's format radio list.
- Window title "Export · <project>" (kept existing titles).
- Music Normal "Same as last time" / presets / checks — need a Music implementation first (no fake).

## SIGNOFF notes
- (a) Unverified/unavailable goal removed with one-line reason in every studio: Video ("Audio only: Sound-only files come from the Music engine…", plus any unverified format goal with re-test link), Music Video (same model), Music (when nothing can be rendered every goal is listed under "Not offered here" with the refusal reason). Tested: test/exportNormalView (unverified goals), harness `video/normal: Audio only is a reason line`.
- (b) Music footer and summary come from the same `mixSummary(c)`: test/exportMusicRoute "footer and summary come from the same choices".
- (c) 1280/1366 with 8 Music Video cards: dialog keeps 32 px top/bottom inside the window, body scrolls, footer always visible (`.export-window`): harness "window keeps a margin… footer visible" PASS for every studio/view at both sizes.
- (d) Not-built controls never rendered: harness "no not-built control rendered" PASS (0) everywhere; `ADVANCED_SECTIONS.built=false` sections are not listed.

## Tests (verbatim counts)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/exportNormalView.test.tsx test/exportGoals.test.ts test/exportRequest.test.ts test/inspector.test.ts test/uiLibrary.test.ts test/a11yKeyboard.test.tsx`: tests 73, pass 73, fail 0.
- `... test/uiReachability.test.ts test/exportMusicRoute.test.ts test/exportNormalView.test.tsx test/inspector.test.ts`: tests 34, pass 34, fail 0.
- `npm run lint:boundaries`: ratchet ok (404 allowlisted hits; the new view calls no IPC: re-test goes through `store/exportRequest.retestExportFormats`).
- Harness `ux-export-normal-advanced.mjs 1366x768 all`: 22/22 PASS, 42 shots. `1920x1080 all`: 22/22 PASS, 42 shots.

## In-app shots
planning/app/shots/ux-export-{video,music,combined}-{normal,advanced}-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1920x1080}.png; boards rendered as planning/app/shots/board-export-*.png. Side-by-sides (board left, app right): planning/reports/fidelity/export-normal-video-1920.png, export-advanced-video-1920.png, export-normal-music-1920.png, export-advanced-music-1920.png, export-normal-combined-1920.png.

## Board vs app (Read both images for every row)
| Element | Board | App | Status |
|---|---|---|---|
| Header switch Normal/Advanced, same place both views | yes | yes (x/y identical in both views, every studio) | fixed |
| Header "?" | yes | yes (popover, both windows) | fixed (cp4) |
| Title | "Export · Summer Trip" | "Export video" / "Mix as audio file" | MISSING: kept the existing titles (entry wording and harness/tests look for them); low |
| Video cards | 5 in one row (6 columns) | 5 in one row of 6 | fixed (cp4) |
| Music Video cards | 8 in 2×4 | 8 in 2×4 | match |
| Audio only reason line (Video) | yes | yes | match |
| Same as last time / My presets | yes | yes (Video, Music Video) | match; Music: MISSING — the mix window keeps no last-export settings and has no mix presets (no data to show; never a fake) |
| Where / Size (Length) / Quality | yes | yes | match |
| Summary line with ≈ size · time | format · size · fps · ≈ MB · time · encoder | format · size · fps · encoder; size/time in the estimate panel below | MISSING: estimate stays in the existing ExportEstimatePanel (not duplicated); follow-up |
| Why this? | link | shared Popover button | match (shared component) |
| Save to | file path field | folder + Change… (existing OutputDestination folder) | match in behaviour |
| What to export | Whole / Range / Parts | Whole / Part / Each panel (+ "Choose From/To or parts…" → Advanced › Range) | match (existing scopes) |
| Before you export | boxed list | existing ExportChecks list | match (reused) |
| Footer | estimate line + Add to queue + Export | Cancel + Export (Export already adds to the Jobs queue) | MISSING by decision: "Add to queue" would duplicate Export (one command = one control); footer estimate line = follow-up |
| Music Normal: Save to / What to export / checks | yes | Length select carries whole/loop; the file is chosen in the save dialog on render (as before); no Music export checks exist | MISSING with reason (no existing Music implementation; never fake) |
| Advanced nav (Video) | 10 sections | 8 (Captions, Metadata hidden: not built); Colour and HDR hidden in Quick UI mode as before | match per spec |
| Advanced not-built dashed controls | dashed | not rendered | match (note d) |
| Advanced grid3 fields (Container / Encoder / Quality selects) | selects | today's format radio list + quality select | low: controls moved, not re-skinned; follow-up |
| Music Advanced | nav with 5 sections | Audio / Range and parts / Metadata as headed groups in one pane | decision: only 3 groups exist for Music; one pane keeps every mix control one view away (and the Music journeys working) |
| Footer (Music) | "WAV 24-bit · …" vs summary "32-bit float" mismatch (note b) | both from mixSummary | fixed |
| Themes (7) | all | all 7 shot at both sizes; selected card = accent border + 12 % tint, readable in Light and High contrast | match |

## Codex decisions
1. Advanced controls stay inside ExportSetup.tsx (not a new ExportAdvanced.tsx) so the UI-8 preservation test (test/inspector.test.ts, outside Owns) passes unchanged.
2. "Same as project" = the size/fps when the window opened; Normal's Size changes the size for project-sized destinations without turning the settings "Custom".
3. Music Video sound goals open the Music mix window (the music engine renders sound-only files); the video window never starts the audio service.
4. MP3 goal keeps the old dialog's MP3 entry (bitDepth 24, ignored by MP3) so the request is identical to picking MP3 by hand.
5. Recognition tries each destination's recommended quality first (WAV 24-bit = Release master, not "For mastering" at Balanced).

## Deviations (files outside Owns, minimal)
src/renderer/src/App.tsx (props for studio/exportView/audioRender/onAudioGoal and the mix window), src/renderer/src/store/renderEdits.ts (optional undo label), src/renderer/src/components/ExportChecks.tsx (optional `quickChoice`), src/renderer/src/ui/{Dialog.tsx,ChoiceCards.tsx,index.ts,ui.css} (shared component library additions, spec "add it to the library first"), 5 existing harness checks (click Advanced before driving mix/format controls), docs/MAP.md (regenerated).
