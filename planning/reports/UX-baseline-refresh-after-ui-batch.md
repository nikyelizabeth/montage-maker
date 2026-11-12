# UX-baseline-refresh-after-ui-batch report

Agent: claude-opus (Claude, claude-opus-5-5)
Result: done (117 of 142 failing rows refreshed; 25 held back and listed in fix task planning/queue/3451z86-FIX-qa-ui-unattributed-baseline-rows.md)
Lane: A (montage-maker-dev, develop)

Journey status: unchanged (no src change; baselines only).

## What and why
After the signed-off 1.6.9 UI batch, the qa:ui pr matrix failed 142 visual rows against stale baselines. Every failing row was paired as HEAD baseline | new shot | red diff mask, attributed, and refreshed only if every changed region maps to a signed-off change.

## Runs (verbatim summary lines from planning/reports/qa-ui-1.6.8.md)
- Before (started 10:36Z): `Checks: 730 | pass 583 | fail 142 | untested 5 | blocking 78`, all 142 fails are `visual` rows.
- After the refresh (started 10:53Z): `Checks: 730 | pass 701 | fail 24 | untested 5 | blocking 9`. The 24 fails are exactly the 12 `video-*` and 12 `player-*` rows held back below. All 117 refreshed rows pass. The 5 untested rows are the existing "not present in this build" items (login/live/capture/image/documents).

## Tools (planning/app/checks)
- `baseline-refresh-pairs.mjs`: reads results.json and writes `planning/reports/fidelity/baseline-refresh/<row>.png` (HEAD baseline | new shot | red diff) plus `pairs.tsv` (diff %, bbox, chrome/body/status-bar pixel counts).
- `baseline-refresh-apply.mjs`: copies only the approved rows (failing rows minus the regexes in `excluded.txt`) from the reviewed shots into test/ui/baselines and writes `approved.txt`. I did not use `--update-baselines`, so no other baseline was rewritten. `git status test/ui/baselines` shows exactly the 117 approved files.

## Important context: harness in the working tree
`planning/` is shared with lane B. The working-tree `qa-ui-harness.mjs` and `lib/fresh.mjs` are lane B's ARCH-qa-ui-determinism(-residual) version. It is committed on lane-b (a82601a4) but not yet merged into develop (`git merge-base --is-ancestor a82601a4 HEAD` exit 1). That version adds fixed inputs: a missing-library fixture, a fixed Date, CPU/Disk text, CLOSE_PLAYER and Browser blank home. **Codex decision:** take the baselines with this harness, because it is the version that lands when the runner merges lane B, and treat its fixed inputs as attributable (they are not UI changes). Lane B changed no baselines since the merge base (`git diff --stat HEAD...a82601a4 -- test/ui/baselines` is empty), so the merge has no baseline conflict. I did not edit the harness (Must-not-touch).

## Attribution table
Pairs read with the Read tool: video-mirage@1366/100, music-mirage@1366/100, library-mirage@1366/100, split-light@1366/100, video-light@1366/100, music-light@1366/100, home-mirage@1366/100, convert-hc@1366/100, dialog-command-search-light@1366/100, player-hc@1366/100, music-hc@1366/150, music-mirage@1920/150, combined-mirage@1920/100, settings-hc@1366/100, library-hc@1920/150. The other rows of each page share the same zone pattern in pairs.tsv (for example, body counts are identical across combined, split and jobs in light/hc, which is the Media Player leak).

| Row group (x 3 themes x 4 combos unless stated) | Differences | Attributed to | Refreshed |
|---|---|---|---|
| combined (Music Video) | menu row (Timeline/Clip/Browser/Player/Security gone), "Combined studio" pill -> "Music Video studio" + Video/Music/Music Video selector on the left, Montage pill gone, Assistant -> AI, status label "Music Video Studio"; light/hc: Media Player dock leak gone | menu row merge, Music Video rename, one page selector, AI button; harness CLOSE_PLAYER | y (12) |
| music (11 rows) | Music bar: "Est. mix: —" chip, square transport keys, segmented meter strip replacing the OUT chip, "Output" status line gone; menu row; light/hc: player leak gone | Music bar + meter + estimate chip; menu row; harness | y (11) |
| music-mirage-1366x768@100 | additionally "Audio: starting..." with disabled transport and no meter (engine not ready at shot time) | not attributable (timing) | **n** -> 3451z86. It passed against HEAD in the verification run, so it is an intermittent flake |
| library | menu row, "Library" pill on the left + studio selector, Saved green; body: missing-library fixture state ("Library folder not found", fixed path) replaces a random per-run `fresh-<stamp>` path; free space "100 GB"; light/hc: player leak gone | menu row, page selector, rename; harness missing-library fixture + measurement fix | y (12) |
| convert / split / jobs | collapsed hamburger menu row -> full menu row, centred "Convert ▾"/"Split / Trim ▾" pill -> left page pill + studio selector, "Est. split: —" chip, AI button; status CPU/Disk fixed text; light/hc: player leak gone | menu row always visible, one page selector on the left, estimate chip, rename; harness | y (36) |
| home | menu row (Browser/Player/Security gone), nav strip gains Split/Convert/Jobs (search narrower), "Combined / Music video" card -> "Music Video / Song + video", clock 07:52 -> 08:01 and "1 min ago" -> "Just now" (fixed Date); light/hc: player leak gone | menu row, navigation store, rename; harness fixed Date | y (12) |
| dialog-command-search / settings / profile | same Home background changes behind the dialog; dialog content unchanged | as Home | y (36) |
| video (12) | chrome: menu row, "Video studio" pill, estimate text "~up to 3 s"; **body: preview transport (play/stop/start/end/step/1x) disabled in every new shot, enabled in the baseline**; light/hc: player leak gone | chrome yes; transport **not attributable** (TransportBar.tsx unchanged since b9864de1; `disabled` = no preview engine) | **n** -> 3451z86 |
| player (12) | Home background changes as above; **focus ring on "Open file(s)..." in the dock in the new shot only** | background yes; focus ring **not attributable** | **n** -> 3451z86 |

Total: 117 refreshed, 25 held back (24 still fail; music-mirage@1366/100 passes intermittently).

## Commits
- One commit: 117 baselines, the two check scripts, the pair images for the 25 held-back rows plus the 15 pairs read above, pairs.tsv, approved.txt, excluded.txt, this report, CODEX-REPORT.md, task STATE/Status, the 3451z86 queue file and one CODEX-LOG line. Sha: `git log -1 -- planning/reports/UX-baseline-refresh-after-ui-batch.md`.
- The other 102 pair PNGs (40 MB in total) are not committed. To regenerate them, run `baseline-refresh-pairs.mjs` after setting HEAD in it to the parent of this commit.

## Checks
- No src, harness or threshold change, so no typecheck or unit-test run was needed for this diff. The qa:ui pr matrix ran twice (lines above).
- No `--update-baselines` run, so `restore-baselines` was not needed. The only dirty baselines are the 117 approved rows, and all of them are committed.

## Deviations / follow-ups
- 3451z86-FIX-qa-ui-unattributed-baseline-rows (queued): Video transport disabled, Player dock focus ring, and the music-mirage@100 audio-ready timing.
- When lane B's harness is merged, develop's qa:ui matches these baselines. Until then, a run on develop's committed harness (without the fixed inputs) would not.
- No UI change, so no UIREVIEW file is queued.
- The pre-existing dirty planning files (shared with lane B and the runner: shots, CODEX-TASK.md, CURRENT-RULES.md, harness) are not committed, apart from CODEX-TASK.md's STATE/Status and CODEX-LOG.md.
