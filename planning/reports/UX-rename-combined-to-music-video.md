# UX-rename-combined-to-music-video (1.6.9)

Agent: Claude
Result: partial

## What
Owner 2026-11-08 15:41 PT: the Combined studio is shown as "Music Video" / "Music Video Studio". Only the user-visible LABEL changed. Internal ids (`'combined'` studio id, settings, project fields, IPC, CSS classes, file names) are unchanged, so saved projects and settings keep working.

## Commits
- `3a7e18ad` 1.6.9 UX: Combined studio shown as Music Video (checkpoint 1: labels, tests, help)
- Checkpoint 2 (shots, check script, this report): committed after this file was written; see the log line.
- `84a202c0` 1.6.9 UX: studio search button accessible name matches its visible text (checkpoint 2, axe high fix). See "Session 3" below.

## Files changed (checkpoint 1, `3a7e18ad`)
- `src/shared/workspaceMode.ts`: MODE_LABEL combined = "Music Video Studio"; switch-warning message says "Music Video Studio shows video and music together."
- `src/shared/commands.ts`: `studio.combined` label "Music Video Studio"; description "Switch this window to Music Video Studio (formerly Combined Studio); the project is unchanged". The description is what makes "combined" still find the command in Ctrl K (the search matches label, category and description; no new keyword field was added, to stay in Owns).
- `src/shared/recentMeta.ts`: Home recent-kind label "Music Video".
- `src/shared/setup.ts`: Quick-setup choice label "Music Video" (help text unchanged).
- `src/shared/startup.ts`: Home tile "New Music Video Project", hint "Start a project in Music Video Studio".
- `src/shared/workspacePreset.ts`: built-in preset name "Music Video Production" (id `builtin-combined-production` unchanged).
- `src/renderer/src/components/Header.tsx`: studio tab "Music Video"; pill "● Music Video studio ▾"; aria-label and tooltips "Music Video Studio".
- `src/renderer/src/components/HubView.tsx`: Home Create card "Music Video", sub-label "Song + video" (was "Combined" / "Music video").
- `src/renderer/src/components/TimelineView.tsx`: Text-group tooltip "shown as Titles / Captions in Music Video".
- `docs/help/music/basics.md`, `docs/help/music/export-wav.md`, `docs/help/timeline/README.md`, `docs/help/video/export-estimate-and-assistant.md`: "Music Video" wording where the studio was named.
- Tests: `test/recentMeta.test.ts` (expects "Music Video · Yesterday"), `test/workspaceMode.test.ts` (new test: id stays `combined`, label "Music Video Studio", command description keeps "formerly Combined Studio"), `test/workspacePreset.test.ts` (test title), `test/fixtures/ui-feature-inventory.json` (label and menu path "View > Music Video Studio").
- Not changed on purpose: code comments and internal names (`combined`, `CombinedPlayhead`, `combined-timeline` test ids, CSS classes), other uses of "combined" (e.g. loudness), `docs/help/COVERAGE.md` (planning matrix), and `docs/roadmap` / `docs/spec` history.
- No release-notes draft file exists under docs/ (Glob for release notes found nothing), so none was updated.

## Checks
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- Targeted tests before the commit, 111 pass / 0 fail: workspaceMode, recentMeta, workspacePreset, commandSearch, commands, studioNav, startup, setupWizardSteps, hubRecentActions, musicStarter, uiReachability, headerLayout, timelineView, homePlayerTile.
- `npm run build`: built (electron-vite, renderer and main), no errors.
- `npm test` (full, after the build): `ℹ tests 2957`, `ℹ pass 2956`, `ℹ fail 0`, `ℹ skipped 1`.

## In-app checks (harness, `planning/hw.ps1 check planning/app/checks/UX-rename-combined-to-music-video-shots.mjs`)
- PASS 1366x768: studio tabs "Video | Music | Music Video" fit (Music Video tab right edge 265 px, not clipped, inside the 1366 px window).
- PASS 1366x768: Music Video studio selected; pill "● Music Video studio ▾"; layout shows the combined timeline and music lanes (`combined-timeline`, `combined-music` present).
- PASS 1440x900: same three checks (tabs fit, selected, layout). The 1440x900 case must run in its own process (`... check <file> 1440x900`); a second app started in the same process failed to open its project (harness issue, not the rename).
- PASS Home Create cards read "Music Video" with sub-label "Song + video"; no bare "Combined" text on Home.
- Screenshots (planning/reports/fidelity/):
  - `UX-rename-1366x768-video-bar.png`
  - `UX-rename-1366x768-music-video-bar.png`
  - `UX-rename-1440x900-video-bar.png`
  - `UX-rename-1440x900-music-video-bar.png`
  - `UX-rename-1440x900-home-create.png`
- NOT captured: Onboarding tiles (the label changed in `src/shared/setup.ts` to "Music Video"; no test asserts that label and no screenshot was taken). Follow-up.

## qa:ui (1366x768@100): FAIL, baselines NOT refreshed
Command: `npm run qa:ui -- --matrix=pr --only=1366x768@100`
Result: `qa:ui: FAIL (pass 156, fail 36, untested 7, blocking 9) -> planning/reports/qa-ui-1.6.8.md`
- The last committed qa:ui report (`planning/reports/qa-ui-1.6.8.md`, HEAD~1) said "pr visual matrix 0 visual fail". This run has 36 fails, so the baselines were already stale from the 1.6.9 UX commits (login, studio bar, mix view) before this rename.
- Large diffs that a label change cannot explain: video-light 56.18%, video-hc 60.00%, music-hc 20.40%, music-mirage 5.71%, library-mirage 4.82%, library-light 4.10%, library-hc 4.98%.
- Small diffs on rows that show studio or Home labels (possibly rename-related, not proven): home-mirage 0.98%, home-light 1.03%, home-hc 0.97%, combined-mirage 0.72%, player-* ~1%, dialog-command-search-* ~0.5%.
- Other fails: keyboard, jobs-mirage (menubar buttons without focus ring); the untested rows (login, live, capture, image, documents, combined-light/hc not reachable) are pre-existing.
- **High, a11y (pre-existing, not from this task):** axe `label-content-name-mismatch` on `.studio-search` in music-mirage: visible text "Search Ctrl K" vs aria-label "Search commands, Ctrl K" (`src/renderer/src/components/Header.tsx:550`). Blocks the release gate. **Fixed in `84a202c0`** (see Session 3).
- Baselines were **not** refreshed (`--update-baselines` not used; `restore-baselines.mjs` not needed). Refreshing would bake in unexplained diffs, which the manager rules forbid. The rename-only refresh the task asks for cannot be proven without a before/after run, so it is the remainder.
- `planning/reports/qa-ui-1.6.8.md` was rewritten by the run (tracked file, uncommitted, left out of the commit on purpose: it records a failing run, for QA to read).

## Remainder (partial)
1. qa:ui 1366x768@100: identify which failing rows are rename-caused (text) vs stale from earlier 1.6.9 UX; refresh only the rename rows with stated cause "rename Combined -> Music Video", then `node planning/app/restore-baselines.mjs`; fix the `.studio-search` aria-label (high) — done in `84a202c0`.
2. Onboarding tiles shot at 1366x768 and 1440x900 (not captured here).
3. Queue file: this task has no recorded queue prefix in the planning files, so the follow-up was not written to planning/queue (a wrong sort position would run it at the wrong time). The manager should name it after this task's queue file.
4. Release notes: none exist yet for 1.6.9; add "Combined studio is now Music Video" when the notes are drafted.

## Decisions
- Search keeps "combined" by putting "formerly Combined Studio" in the command description, not by adding a new keyword field (keeps the change inside Owns).
- Home card sub-label "Song + video" (task allowed it; the old "Music video" would repeat the label).
- Preset name renamed "Music Video Production" but its id kept (saved presets reference ids).

Follow-ups are as listed in "Remainder".

## Session 3 (2026-11-08, Claude)
- `84a202c0`: removed `aria-label="Search commands, Ctrl K"` from the `.studio-search` button (`src/renderer/src/components/Header.tsx:550`), so its accessible name is the visible text "Search Ctrl K". The `title` tooltip is unchanged.
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts`: `tests 4, pass 4, fail 0`.
- `npm run build`: ok.
- `npm run qa:ui -- --matrix=pr --only=1366x768@100` before the fix (old build): `harness: 195 results, 35 fail, 7 untested`, with the high axe row.
- Same after rebuild with the fix: `qa:ui: FAIL (pass 158, fail 34, untested 7, blocking 8)`. The high axe row is gone.
- New finding on the rerun: `video-light-1366x768@100` (56.19%) captured the Music Video studio ("No music yet") instead of the Video studio. The row inherits studio state from the preceding music rows, so this looks like a harness ordering issue, not a visual change. `video-hc` (60%) is the same pattern. Investigate before any refresh.
- Rename-caused rows (studio-bar text only, 0.37%–1.03%): video-mirage, combined-mirage, convert, split, jobs, browser, home, dialog-command-search, profile, player (mirage/light/hc). Library rows (4–5%) are over the 2% limit and not yet explained.
- Still open: Onboarding tile shots, baseline refresh, `restore-baselines.mjs`, full `npm test`, final commit.
- Uncommitted runner-owned files (`planning/CODEX-TASK.md`, `planning/CODEX-LOG.md`, `planning/app/shots/**`, `planning/reports/qa-ui-1.6.8.md`) were left out of commits on purpose.

## Session 4 (2026-11-08, Claude, Haiku): harness fix for the studio switch
Root cause of the video-light/video-hc/music "carry-over" rows: a harness regex bug caused by the rename, not a visual change.
- The studio menu items are labelled "Video Studio", "Music Studio", "Music Video Studio" (`src/shared/workspaceMode.ts` MODE_LABEL). `planning/app/checks/qa-ui-harness.mjs` picked the item with an unanchored `/Video/` (and `/Music/`) regex and took the LAST match, which is now "Music Video Studio". So the Video and Music surfaces switched the project to the Music Video studio.
- Evidence: `planning/app/shots/qa-ui/video-light-1366x768@100.png` (before the fix) showed the "● Music Video studio" pill and "No music yet", with the Media Player dialog left open from the previous theme.
- Fix (harness file only, in this task's test scope): SURFACES anchored to `^Video Studio$`, `^Music Studio$`, `^Music Video Studio$`.
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `npm run qa:ui -- --matrix=pr --only=1366x768@100` after the fix: `qa:ui: FAIL (pass 168, fail 34, untested 5, blocking 7)` (before: pass 158, fail 34, untested 7, blocking 8). `combined-light`/`combined-hc` and `video-light`/`video-hc` now run and are not in the fail list. Exit code 1 is the expected FAIL.

Rename-caused rows still failing (text plus a header shift from the wider "Music Video" tab):
- Compared `test/ui/baselines/video-mirage-1366x768@100.png` with the current shot: the tab label changed (Combined to Music Video), the header centre shifted about 8 px, but the status bar also differs in run-dependent values (CPU 15% vs 67%, Disk 110 GB vs 115 GB). A refresh would bake those values into the baseline, so NO baseline was refreshed in this session.
- Small rename rows (0.37–1.03%): video-mirage 0.65, combined-mirage 0.71, convert 0.39, split 0.39, jobs 0.37, browser 0.43, home 0.98, profile 0.43, player 0.95, plus light/hc equivalents.
- dialog-command-search-mirage 2.99% (high): not yet proven text-only.

Not rename-caused (do not refresh in this task):
- music-mirage 8.10%, music-light 5.24%, music-hc 8.21% (high). The Music studio shows the transport bar and "Audio: unavailable" line from commit eaa344bd (music studio bar). Verified by viewing `planning/app/shots/qa-ui/music-mirage-1366x768@100.png`.
- library-mirage 4.81%, library-light 4.10%, library-hc 4.98% (high). Cause not proven.

Remaining (moved to the follow-up `planning/queue/3495zb-UX-rename-baselines-and-onboarding.md`): mask the status-bar CPU/Disk values in the harness; prove the rename-only cause per row; refresh only those rows with `--update-baselines` then `restore-baselines.mjs`; Onboarding tile shots (not captured yet); full `npm test` and `npm run build` before the final commit.

Queue name: the task's own queue file is not recorded in the planning files, so the follow-up is named `3495zb` to sort after 3495z and before the 1.6.9 REVIEW (3496). The manager should confirm this position.

Result: partial (checkpoint 2 finished in part; checkpoint 3 blocked on the status-bar mask and per-row proof).

## Session 5 (2026-11-08, Claude, Haiku): status-bar mask, onboarding shots, tests; no baseline refreshed
Commits: `73e870c0` (harness: status-strip CPU and Disk text masked, one line in STABILIZE). Test and onboarding check: committed in the same session (see the commit list at the end of this section).

Checkpoint 1, mask (done): `.strip-cpu` and `.strip-disk` text is replaced with fixed text in STABILIZE (`planning/app/checks/qa-ui-harness.mjs`). Typecheck: `npm run typecheck` (`tsc --noEmit`, no output, clean).
Evidence that the mask works: two consecutive `npm run qa:ui -- --matrix=pr --only=1366x768@100` runs. A byte copy of the shots was refused in this unattended mode, so I compared the per-row diffs against the same baseline instead. Identical rows: video-mirage 0.88%, combined-mirage 0.72%, convert 0.39%, split 0.39%, jobs 0.38%, browser 0.44%, home 0.98%, dialog-command-search 0.49%, profile 0.44%, player 0.96% (and the light/hc rows). Run 1: `FAIL (pass 162, fail 35, untested 6, blocking 9)`. Run 2: `FAIL (pass 166, fail 36, untested 5, blocking 10)`. The only difference is library-mirage: untested in run 1 (not reachable), 4.84% in run 2. That is reachability flakiness, not the mask.

Checkpoint 2, cause per row (done): dialog-command-search-mirage (now 0.49%, medium; was 2.99% in session 4) compared by eye with its baseline (`test/ui/baselines/dialog-command-search-mirage-1366x768@100.png` vs `planning/app/shots/qa-ui/dialog-command-search-mirage-1366x768@100.png`). The diff is NOT only the label:
- Menu row: baseline `File Edit View Media Browser Player AI Tools Security Window Help`; now `File Edit View Media AI Tools Window Help` (owner decision 2026-11-08 15:45 PT).
- Top-bar page selector: baseline `Home Library Player Browser`; now also `Split Convert Jobs` (commit 386377e3).
- Search box: placeholder `Search projects, media, commands…` is now `Search proje…` (narrower).
- Command list: `Import MIDI` added; "Combined" items read "Music Video".
- Status bar: `Combined Studio · qa-ui` is now `Music Video Studio · qa-ui`; CPU and Disk are masked.
The home and player rows share the same menu row and page selector, so they carry the same non-rename causes. The convert, split, jobs, browser and profile rows cover the top bar (y34-764) and so include the page selector too. No row has a text-only cause.

Checkpoint 3, baseline refresh (NOT done, by the task's own rule): no baseline was refreshed and `restore-baselines.mjs` was not needed. Refreshing now would bake the menu row, page selector and command-list changes into the baselines. The follow-up `planning/queue/3495zbb-UX-rename-baseline-signoff.md` asks for a manager sign-off on that chrome first, then a refresh of the explained rows only.

Checkpoint 4, onboarding (done with one gap):
- Test added to `test/setup.test.ts`: "the setup tile for the combined studio is labelled Music Video and keeps the combined id". `node --import ./test/ts-hooks.mjs --test test/setup.test.ts`: `tests 9, pass 9, fail 0`.
- Walk at 1440x900: `planning/hw.ps1 check planning/app/checks/rename-onboarding-1440x900.mjs` (a new wrapper that sets MM_SHOT_SIZE and runs `ux-onboarding-steps-shot.mjs`). All checks PASS, including the chooser and PIN lock. Shot: `planning/app/shots/onboarding-1440x900/onboarding-step2-what-to-make.png` (the tile reads "Music Video").
- The same shared check also wrote 2560x1440 and 3440x1440 (`planning/app/shots/onboarding-2560x1440/`, `onboarding-3440x1440/`) and the 1366x768 set at `planning/app/shots/onboarding-step*.png`. All PASS.
- Gap: the shots are not in `planning/reports/fidelity/`. `help:shot` only writes under `docs/help/`, and no other copy is allowed here. Carried in the follow-up.

Checkpoint 5, build and full tests (done):
- `npm run build`: electron-vite build finished (`✓ built in 508ms` main, `21ms` preload, `860ms` renderer). No errors.
- `npm test` (second run, reporter written to `planning/reports/rename-b-npmtest.txt`): `ℹ tests 2959`, `ℹ pass 2958`, `ℹ fail 0`, `ℹ skipped 1`, `ℹ todo 0`. Exit code 0.
- `npm test` first run: exit code 1, and the console output was cut off before the summary, so the cause is not captured. Treat it as a flake candidate; record in docs/FLAKY.md only if it recurs. Not re-run further in this session.

Other notes:
- `docs/help/video/export-estimate-and-assistant.md` still says the Music Video chip shot is missing (deferred to queue 3495bb). Not changed here.
- The rename-caused label itself is correct everywhere checked (Home card, status bar, command list, onboarding tile).

Result: partial. Checkpoints 1, 2, 4 and 5 done and committed or verified; checkpoint 3 not done (cause is not text-only, so the rule forbids a refresh). Follow-up: `planning/queue/3495zbb-UX-rename-baseline-signoff.md` (blocked on owner/manager sign-off of the 1.6.9 chrome before refreshing).
