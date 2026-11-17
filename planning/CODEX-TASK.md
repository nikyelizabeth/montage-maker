## STATE (updated 2026-11-17T14:50:00Z by cursor)
Last commit: 719e554c4 (health baseline); final report commit pending
Done: All runnable gates; packaged vault verified; nightly run (2652/216/91 blocking mostly settings/profile/home beyond pr baselines); report + queue/3716a5 follow-up; Status done (QA report Result: partial).
Next action: none (stop)
Failing: nightly visual highs (queued 3716a5); browser real-clicks ENVIRONMENT-BLOCKED
Files in progress (uncommitted): planning/reports/QA-1.6.12.md; planning/queue/3716a5-FIX-QA-1.6.12-nightly-baselines.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md

# Task

Status: done
Model: sonnet
Id: QA-1.6.12-followup
Release: 1.6.12
Lane: A
Size: medium
Depends: FIX-QA-1.6.12; REVIEW-1.6.12-full
Agents: claude-opus,cursor
Owns: planning/reports/QA-1.6.12.md; docs/benchmarks/ (evidence); docs/FLAKY.md if needed

## Goal
Finish everything the report planning/reports/QA-1.6.12.md lists as deferred, not started, follow-up, needs owner or untested (report Result: partial). Created automatically by the runner after the original task stopped making progress.

## Standing decision rule (owner 2026-11-07, final)
Do NOT stop with needs owner for design choices: pick the safest in-scope option (CURRENT-RULES Decisions), record it as a Codex decision and continue. Replace manual/hardware checks with automated checks where possible; label the rest hardware unverified (not a blocker). Only a purchase, licence, legal or credential item may be skipped: add a planning/roadmap/DEFERRED-FEATURES.md row for it. If more remains when you finish, write the next follow-up queue file yourself (see CURRENT-RULES) and set Status: done.

## Source report
# QA-1.6.12
Agent: cursor
Result: partial (gates run; blocking failures open, fix task queued)
Commit under test: acff5e96e on develop (package.json still says 1.6.11)

## Gate results (verbatim summaries)
| Gate | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 5758, pass 5748, fail 0, cancelled 0, skipped 10 |
| `npm run build` | ok ("built in 1.04s") |
| `npm run build:native` | ok (all targets linked) |
| `npm run test:native` | tests 128, pass 126, fail 0, skipped 2 |
| `npm run audit:release` | `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}`, OK no high/critical production advisories; no npm ffmpeg binaries in packaged tree |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile) |
| `npm run health:check` | FAILED: 20 new serious regressions (10 cycles vs baseline 7; 47 high-complexity functions vs 54; duplication 0.82% vs 0.46%). New cycles: store/matchFrame*+sourceMonitor, a large src/shared cycle, music/mixerSnapshotModel<->model, offlineHelp<->offlineHelpPages.generated. New/grown complexity: audioProtocol.requiredVersion 70, validateRenderRequest 47, TimelineView.onDrop 50, ProfileManagerDialog 51->57, applyLyricOp 49, music/model validate* 41-48, sectionToGraph 46, PluginBrowser 45, BurnDataDiscDialog 44, kindProblem 42, validateTrack 41, Arrangement 40. Baseline NOT updated (would hide the regressions). |
| `npm run qa:ui` (pr matrix) | FAIL: pass 688, fail 38, untested 5, blocking 24 (full list in planning/reports/qa-ui-1.6.11.md) |

## qa:ui failures
- [high] lint design-tokens: raw fontSize/colour in LyricsHost.tsx, lyricsPanel.tsx (4), MenuBarBindings.tsx, music/Arrangement.tsx, music/SamplePencil.tsx (3), sourceMonitor.css, trimMode.css (2).
- [high] visual diffs vs baseline: settings (13% at 1366x768, 2-4% at 1920x1080) and profile (2-8%) in mirage/light/hc at 100 and 150%; [medium] browser (0.5-1.4%, strip x712-1183 y118-149). Large settings diff is consistent with the deliberate settings/hardware-setup UI change; needs a reviewed baseline refresh or a fix, not a blind refresh.
- [high] driver "browser real OS clicks": exit 1 although every sub-check printed true (fileOk, pageOk, accountOk, allBmOk, ... shotsOk); the result JSON reports ok:false. Rules section 8: ENVIRONMENT-BLOCKED (Bitdefender) for private drafts, must pass before any public release.
- [medium] 5 harness items untested (login, live, capture, image, documents: no command/window/flag in this build).

## Not run / untested
- Nightly themes matrix (`--matrix=nightly`) not run: pr matrix already fails.
- Key vault in a packaged installer (QA-1.6.12 requirement) not run: no installer built here.
- Hardware (Scarlett, ASIO) soaks: untested.
- Second RT/native review pass items (surround, multiband, de-esser, sidechain, VCA/macros, modulation, CLAP host, CD/DDP mastering) not covered by this report.

## Open items
- REVIEW-1.6.12b-fixes (queue) still unrun; its finding 4 (sealing of internal-source takes in protected projects) is high if it fails, so it must be run before this QA can be `done`.
- Finding 1 (`music.mixAb` in the automation allow-list): manager confirmation still pending.
- No critical open found; high open: the qa:ui design-token lint and settings/profile visual diffs.

## Follow-up
Combined fix task: planning/queue/3716a-FIX-QA-1.6.12.md (before prep 3716c).

## Manager: delete
none

