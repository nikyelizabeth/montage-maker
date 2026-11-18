# R13-CM-wave1 — Music Video assists CM-1/2/7 (+ CM-8 drawer check)
Agent: claude-opus
Result: done (stray `src/renderer/src/musicVideo/` folder removed by the manager; lint:boundaries exit 0; full npm test fail 0 — see "Final run")
Release: 1.6.15 · Lane A · Patent: none known (rule-based: section starts + energy rise on the beat grid; user-initiated accept only)

## What and why
Roadmap ADDENDUM-COMBINED-MUSIC-VIDEO wave 1, on the shared Combined axis of the Music Video timeline (Advanced view):
- **CM-1 Song energy curve**: area curve along the bottom of the video track area, computed from the waveform peaks the song lanes already load (`peaksOf` cache, exported from `ArrangementLanes.tsx`; no new IPC, no analysis job, nothing written to disk). Audible audio tracks only (muted/inactive excluded), track + clip gain applied, normalised 0..1, 0.25 s bins, 3-bin smoothing.
- **CM-2 Suggested cuts**: ✂ ghost markers at section changes (always) and strong hits (energy rise over the previous 0.5 s ≥ threshold) on the tempo-map beat grid; density Few/Some/Many (rise 0.30/0.18/0.10, spacing 8/4/1 beats); never near an existing cut (½ beat) or a dismissed one. Click → card: **Preview** (playhead 1 s before), **Accept (Tab)** = the ordinary `splitAt(t,'all')` (one undo step), **Dismiss (Esc)**; Tab/Esc are handled only inside the card (Tab keeps normal focus order elsewhere). Accept over black filler/no footage is refused with a note (cutting filler changes no shot).
- **CM-7 Shot coverage**: per-section strip with % covered (sections = project named range markers → named music markers → whole song), hatched **Needs footage** spans for uncovered parts (fillers, hidden/transparent panels and mirrors don't count; gaps < 0.25 s ignored), summary `N suggested cuts · Coverage X% · N gaps` in the Combined mixer summary bar.
- **CM-8 Stem mixer drawer**: already shipped (`MixerDrawer combined`: Song mix + song audio/bus tracks + Video audio + Master). Verified in the shots; not redone. Its stale comment ("Suggested cuts and Coverage have no backing feature") updated.
- Toggles Energy / Cuts (+ density) / Coverage and "Show dismissed (n)" portal into `[data-testid=combined-bar-slot]` (same mechanism as the Arrangement Height/Zoom). Session-only view state (`store/musicVideo/assistState.ts`); never touches the project or undo.

## Files
- new `src/renderer/src/store/musicVideo/cmWave1.ts` (pure: energyCurve, footageSpans, mergeSpans, existingCuts, sectionCoverage, totalCoverage, suggestCuts, beatTimes, nextSuggestion)
- new `src/renderer/src/store/musicVideo/assistState.ts`
- new `src/renderer/src/components/musicVideo/MusicVideoAssists.tsx` + `musicVideoAssists.css` (tokens only)
- `src/renderer/src/App.tsx` (+import, `<MusicVideoAssists />` inside `.combined-timeline` — the single mount point; outside narrow Owns, 2 lines)
- `src/renderer/src/components/music/ArrangementLanes.tsx` (`peaksOf` exported — shares the peak cache; outside narrow Owns, 1 word)
- `src/renderer/src/components/MixerDrawer.tsx` (comment only)
- `test/cmWave1.test.ts`; help `docs/help/music-video/music-video-assists.md` + 2 images, README row, COVERAGE row, OFFLINE-INDEX row, `src/shared/offlineHelpPages.generated.ts` regenerated
- harness `planning/app/checks/r13-cm-wave1.mjs`

## Commits
- 06c259c05 cp1a logic + overlay + unit test
- (final, "cp1b") harness fixes (overlay anchored to the track area, filler-aware Accept, readable gap chip, `data-t`), help, COVERAGE, offline help, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/cmWave1.test.ts`: tests 6, pass 6, fail 0.
- design/a11y/ui targeted: `designCheck designTokens uiLibrary accessibility typographyScale cmWave1`: tests 45, pass 45, fail 0. `npm run design:check`: OK.
- `npm run typecheck`: clean. `npm run build`: ok.
- Harness `node planning/app/checks/r13-cm-wave1.mjs`: **13/13 ALL PASS** (coverage strip 2 sections, `2 suggested cuts · Coverage 80% · 2 gaps`; energy path from peaks; ghost 0:12 bar 7; card focus on Accept; Tab in gap → "No footage at 0:12…", nothing cut; density Many 4 ≥ Few 2; Tab on 19.5 s → clips 3→4, suggestion gone; Ctrl+Z → 3; Esc dismiss 4→3 + "Show dismissed (1)" → restore 4; toggles hide all; Light shot).
- `test/help.test.ts test/offlineHelp.test.ts test/cmWave1.test.ts`: tests 15, pass 15, fail 0.

### Full suite
Three attempts, all exit 1, none produced the runner summary: (1) `npm test` in the background: output stops after the mmenc tests (2871 ✔ lines, one ✖); (2) same command with `--test-reporter=tap --test-reporter-destination=<temp>`: only 103 results written, no `not ok`, no summary; (3) `npm test` in the foreground (10 min limit): output cut mid-run. So **no full-suite count is claimed**. The one failure seen (run 1) re-run alone:
`node --import ./test/ts-hooks.mjs --test --test-name-pattern=ratchet test/architectureScaffolding.test.ts` → tests 2, pass 1, fail 1: "repository UI layer allowlist is current" with `added:` exactly the 3 stray untracked files `src/renderer/src/musicVideo/{assistState.ts,cmWave1.ts,MusicVideoAssists.tsx}` (not committed; see Manager: delete). Next: after that folder is deleted, run the full `npm test` once (the runner's merge check also does).
- **Run 4 (2026-11-18, after the runner autocheck failure)**: `npm test` in the background to completion: `ℹ tests 5901 · ℹ pass 5890 · ℹ fail 1 · ℹ cancelled 0 · ℹ skipped 10 · duration_ms 255995`. The single failure: `✖ repository UI layer allowlist is current (ratchet passes on the real tree)` (test\architectureScaffolding.test.ts:115) with `added: … file: 'src/renderer/src/musicVideo/assistState.ts'` — the stray untracked folder again. No committed file fails.
- Runner autocheck 2026-11-18T00:03:39 (`lint:boundaries` exit 1, log planning/logs/autocheck-A-20261118-000313.log): the 3 FAILs are exactly the stray untracked files. No code fix is possible without deleting/moving them (forbidden for agents); the committed tree is clean. Status stays `ready` until the manager deletes the folder.
- `npm run docs:map` re-run: "Generated docs/MAP.md (2543 inventoried files)"; the stray folder is not listed.
- **Final run (2026-11-18, after the manager moved the stray folder to planning/_to_delete/stray-musicVideo-0218)**: `npm run lint:boundaries` → exit 0, "Boundaries WARN: 2445 files … UI layers: 404 allowlisted-or-new hits in 84 file/rule entries; ratchet ok." Full `npm test`: `ℹ tests 5956 · ℹ pass 5945 · ℹ fail 0 · ℹ cancelled 1 · ℹ skipped 10 · duration_ms 370712`. The cancelled one: `test\renderAudioSealedLossy.test.ts:47` "test timed out after 60000ms" (load under --test-concurrency=8; unrelated to this task). Re-run alone (`--test-timeout=180000`): tests 1, pass 1, fail 0, 6255 ms. Note: that test prints `parity AAC mkv: DIFFERENT (240640 vs 240000 samples)` yet passes — pre-existing, outside this task's Owns; flagged for the owner of that test.
- (earlier) `npm run lint:boundaries`: the only FAILs were 3 stray UNTRACKED first-draft files in `src/renderer/src/musicVideo/` (agents cannot delete files) — see Manager: delete. The committed files classify cleanly.

## UI self-review (shots vs planning/designs/concept/CombinedV5.png)
Shots: `planning/app/shots/r13-cmwave1-mirage-1366x768.png`, `r13-cmwave1-card-mirage-1366x768.png`, `r13-cmwave1-light-1366x768.png`.
Fixed during review: overlay first covered the timeline toolbar/overview rows → anchored to `.tl-scroll`; "Needs footage" text unreadable over black filler in Light and overlapped by ✂ → panel-colour chip below the marker; "Suggested cuts" wrapped in the bar → "Cuts".

| Element | Board (CombinedV5) | Ours | Decision |
|---|---|---|---|
| Song energy | pink line between video and beat lanes, "Song energy" chip | accent-2 area curve at the bottom of the video tracks, no inline label | keep (theme token, readable all themes); label → follow-up |
| Ghost cut markers | dashed pink lines through the video lanes | dashed accent-2 lines + ✂ chip (24 px target, accessible name with time/bar) | keep (needs a click target) |
| Suggestion card | "PREVIEW SUGGESTED CUT · B003 → A007 on beat 17 · bar 9", Preview, Accept (Tab) | "SUGGESTED CUT · Section change/Strong hit at m:ss · bar n", Preview, Accept (Tab), Dismiss (Esc), × | Dismiss per spec (Esc); incoming-shot choice (B003→A007) not built — Accept is a split → follow-up |
| Needs footage | hatched block in V1 with label | hatched span over the video tracks + label chip | match in intent |
| Coverage summary | footer "Coverage 94% · 1 gap", status bar repeat | footer bar summary; per-section % strip (spec CM-7) | status-bar repeat not added (outside Owns) → follow-up |
| Suggested count | footer "…ts: 2 · Tab to accept" | "2 suggested cuts" | match |
| Density | not shown | Few/Some/Many select | spec CM-2 |
| Section band colours | coloured section row | existing section row unchanged; coverage strip uses warn/ok tints | keep |
| Stem drawer (CM-8) | Song mix, Vox, Drums, Bass, Video audio, Master with M/S | existing drawer: Song mix + tracks + Video audio + Master with M; no S | pre-existing; solo in drawer → follow-up |

## Decisions
- Accept = `splitAt(t,'all')` (blade across panels at the musical point) — the safest existing undoable op; no new project op/format.
- Overlay state is session-only (not saved, no prefs key) — avoids a new storage key (ARCHITECTURE-UI storage table).
- No Ctrl K commands yet: registering them needs `shared/commands.ts`, the command map, `ui-feature-inventory.json`, the shortcut snapshot and the exposed-commands review — outside this task's Owns. Documented in help ("No Ctrl K commands yet").
- Sections fallback order (range markers → named music markers → whole song) so coverage always has a meaningful unit.

## Manager: delete
- `src/renderer/src/musicVideo/` (untracked first-draft copies: `cmWave1.ts`, `assistState.ts`, `MusicVideoAssists.tsx`, `musicVideoAssists.css`). They break `lint:boundaries` and the `architectureScaffolding` real-tree ratchet test until removed. Not committed.
- Pre-existing stray untracked `test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts` (noted in R13-record-video-monitor too).
- docs/MAP.md regenerated in run 4 (stray folder not listed). After the deletion, the runner's autocheck/merge check should pass; then set Status done.

## Follow-up (could not write a queue file: planning/queue is Must-not-touch) — suggested `3902aa-R13-CM-wave1b.md`, Model opus, Lane A, Size small, Depends R13-CM-wave1
1. Ctrl K commands: `combined.assist.energy|cuts|coverage` (toggles), `combined.assist.next` / `accept` / `dismiss`; command map + inventory + shortcut snapshot; not exposed to automation. Done when commandState tests + Ctrl K harness pass.
2. Suggestion card names the incoming shot (next clip / library pick) as on the board ("B003 → A007"). Done when shots match.
3. "Song energy" inline label; status-bar coverage repeat; S (solo) in the Combined drawer. Done when shots + help updated.
