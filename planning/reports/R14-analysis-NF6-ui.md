# R14-analysis-NF6-ui — "Detect tempo" and "Key & chords" UI, sealed protected corrections, help
Agent: claude-opus
Result: done

## What and why
- **cp2: sealed protected records.** Before this, a protected item's detection and corrections were kept in memory only, so they were lost on lock or restart. Now, for an item in a protected Library area, the record is also written to disk.
  - `src/main/library/musicAnalysisSealed.ts` writes one record per item: MMENC2 chunked encryption with the area key (the same pattern as `encryptedPeakStore`).
  - File: `<Library>/cache/<area>/music/music-<sha256(item id)>.json.mmenc`. The name comes from the item id, not the content, so it does not reveal the content.
  - `musicAnalysis.ts` gains an optional `sealed` dependency. It unseals the record on first use and after unlock, and checks again after the read that the area is still unlocked, so a lock during the read does not put the record back.
  - It writes after each detection and each correction. It never touches the shared cache, the shared snapshot or the profile app file.
  - Pure helpers in `musicAnalysisStore.ts`: `privateRecord` and `loadPrivateRecord` (validated; records of other content are ignored).
- **cp1: UI.** `MusicAnalysisPanel.tsx` (its IPC goes through `store/musicAnalysis.ts`) sits under the picked sample in the Sample library (the same place as "Find loop": MIDI Editor → More ▾ → Sampler).
  - **Analyse** button, plus Ctrl K command `library.analyseMusic` ("Detect tempo and Key & chords"). The command is registered only while a sample is picked.
  - Shows bpm, key and the first 16 chords ("N" = no chord), each with a confidence chip. Below 0.5 the chip is a muted "uncertain" `Badge`; corrected values show a "corrected" chip.
  - Corrections: Halve, Double, typed bpm with Set tempo (20..400), key picker including "No key", chord over a picked segment, and Reset to detected (sends `null`).
  - Each change sends the whole correction (`correctionOf` / `withChord`), so editing one part keeps the others. The picked chord segment is tracked by its start sample, so it survives splits.
  - Uses shared components only (Button, Badge, Select, TextField); no new CSS.
  - The sample row's "BPM: not analysed / Key: not analysed" now shows the panel's result through `onResult`.
- **cp3: help.**
  - New page `docs/help/music/detect-tempo-key-chords.md`, with 2 harness shots.
  - Stub `music-video/beat-tempo-analysis.md` now links to the new page and says the timeline does not use the result yet.
  - COVERAGE: updated R14-analysis row and added a new row.
  - helpTopics entry added; `help:offline:gen` regenerated (136 pages).
  - Spec doc updated: UI section; the protected-storage limit removed.
- Registry: `commands.ts` and `commandOrganisation.ts` (tier and surface), command map doc row, `shortcut-snapshot.json` (hand-added row), `npm run ui:inventory` (this also added `music.clipAnchor`, which was missing from the fixture before this task), `docs:map` regenerated.

## Commits
- 26854b89b cp2 sealed protected records
- (this commit) cp1 UI + cp3 help

## Tests (actual output)
- `test/musicAnalysisSealed.test.ts` 3/3:
  - no plaintext on disk (MMENC2 header; no content hash, "bpm", 194, "minor" or item id in the bytes)
  - zero shared-snapshot writes
  - lock → stored null, correct refused; unlock → bpm 48.5 is back, without a second detection
  - a fresh analyser (restart) reads it too; reset is sealed again
  - damaged file or wrong key → ignored
- Together with `musicAnalysisFinder` and `musicAnalysisStore`: 14/14.
- `test/musicAnalysisPanel.test.tsx` 3/3 (jsdom; the fake api uses the real store logic):
  - Ctrl K runs the detection; chip shows "uncertain 31 %"; Halve → 90 bpm corrected; typed 91.5; 5 refused before sending
  - No key keeps the tempo; chord C → Am `*` keeps the key and stays picked; Reset sends null and restores
  - remount shows the stored result with no new detection; command unbound with no panel
- `commands`, `uiReachability` and `shortcutSnapshot` with the panel test: 41/41 (fixtures updated).
- `offlineHelp` and `attributionCredits` with the panel test: 12/12.
- `npm run typecheck`: clean.
- Full `npm test`, first run: **1 failure**. `architectureScaffolding.test.ts` "repository UI layer allowlist is current" reported `MusicAnalysisPanel.tsx` count 3, rule "view calls IPC (window.api) directly; move it into model/services".
  - Fix: the IPC calls moved into the new model module `src/renderer/src/store/musicAnalysis.ts`. The allowlist was not grown.
  - Re-run of that file plus the panel test: 9/9.
- Final full `npm test`: **tests 5956, pass 5946, fail 0, skipped 10** (exit 0).
- `npm run build`: OK.

## App harness (`planning/app/checks/claude-music-analysis-panel.mjs`, via hw.ps1): 9/9
- Real worker detection on an 8 s synthetic file (clicks at 120 bpm over C, Am, F, G pads): **120.03 bpm, C major, chords C Am F G N**.
- Row shows "120 BPM Key: C major". Halve → 60.02 bpm "corrected"; Reset → 120.03 bpm.
- Shots: `planning/app/shots/music-analysis-detected-mirage.png`, `music-analysis-corrected-mirage.png`, `music-analysis-corrected-light.png`.

## UI self-review (shots vs ux-guidelines / design standard)
| Area | Expectation | Shot | Verdict |
| --- | --- | --- | --- |
| Components | shared Button/Badge/Select/TextField, tokens only | yes, no raw controls or new colours | ok |
| Low confidence | muted chip, no paragraph | "uncertain NN %" neutral Badge; low-confidence chords as ghost buttons | ok |
| Explanations | none in the working UI | none; only tooltips on chips and chords | ok |
| Row consistency | row text matches the panel | first shot showed "not analysed" beside a result: **fixed** (onResult) | fixed |
| Fit in 560 px popover | no horizontal clipping of controls | bpm field + Set tempo were clipped: **fixed** (own row) | fixed |
| Light theme | readable chips and buttons | ok (accent "corrected", ok-tone %) | ok |
| Popover height | whole panel visible | the chord row needs scrolling inside the existing More ▾ popover (its max height); this already applied to Find loop and tags | accepted (existing container) |

Not shot: HC, Gray, Pink, Studio, Hardware themes and 150–200 % scale. The panel uses only shared components and existing tokens, so no theme-specific risk is expected.

## Security notes
- Automation: `library.analyseMusic` is **not** added to docs/automation/exposed-commands.json.
- No new IPC (it uses the existing `library:music*`).
- Protected data is written only through the area-key sealed file, which is unreadable while locked.

## Decisions
- Command id prefix is `library.`: `music.*` ids have a strict "no DAW command before it works" allow-list test, and this command acts on a Library item.
- The button is always labelled "Analyse". A stored result is returned without re-detection, so "Analyse again" would be misleading.
- The sealed folder is `cache/<area>/music`, computed beside `cacheDir(...,'waves')`. `access.ts` was not changed because it is outside Owns.
- Protected audio refs outside a Library area (no area key) stay memory-only (written in the spec as a known limit).

## Not mine (left untouched)
These were already uncommitted in the worktree when I started: App.tsx, MusicInspector.tsx, focusFields.ts, musicEdits.ts, test/studioNav.test.ts, docs/help/music/images/note-repeat.png, and the untracked test/j2kProbe.scratch.test.ts and test/tmpMeasureFrameDrift.test.ts. There was also a pre-existing change to the R14-anchor line in docs/help/COVERAGE.md: it was left out of my commit (only my 2 rows were staged).

## Re-promotion (2026-11-18, Agent: claude-opus)
Task was promoted again although done (cp2 26854b89b, cp1+cp3 dfdc7ac74). Nothing redone. The required UI review was missing, so it was queued: planning/queue/4001h1b1-UIREVIEW-R14-analysis-NF6-ui.md (includes the unshot themes / 150 % scale).

## Follow-ups
- planning/queue/4001h1b1-UIREVIEW-R14-analysis-NF6-ui.md (UI review). Possible polish for queue-hold: a "?" InfoTip on the panel heading linking the help page.
