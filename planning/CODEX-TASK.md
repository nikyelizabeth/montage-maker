## STATE (updated 2026-11-18T11:45:45-08:00 by cursor)
Last commit: 80b5817dc 1.6.15 QA: pin QA-1.6.15 report SHA 162a06ada in STATE/log (cursor)
Done: cp1 Label-in-Name (aria-label removed; name from visible text); cp2 leave gallery mediums to hold; cp3 report
Next action: none — task complete; QA-1.6.15-rerun may proceed when its Depends are met
Failing: none (qa:ui pr blocking 0; axe video-mirage-1920x1080@100 pass; npm test 0 fail)
Files in progress (uncommitted): none for this task (entry dirty shots/queue deletes/Testing/ffmpeg-public-safe left untouched)

# Task
Status: done
Model: sonnet
Agents: claude-opus,cursor
Id: FIX-QA-1.6.15-estimate-btn-a11y
Release: 1.6.15
Lane: A
Size: small
Depends: QA-1.6.15
Owns: src/renderer/src/components/ToolbarEstimate.tsx; src/renderer/src/components/SplitToolbarEstimate.tsx; src/renderer/src/components/music/MusicToolbarEstimate.tsx; planning/reports/FIX-QA-1.6.15-estimate-btn-a11y.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: native/; encryption/key vault; runner/release scripts; unrelated UI; blind baseline refreshes
Patent: none known
Tests: typecheck; npm run qa:ui (pr) after fix â€” blocking 0 and axe video-mirage-1920x1080@100 pass; full npm test once before last commit
Cursor-suitable: yes
Output: (this commit)


# Goal
Clear the QA-1.6.15 blocking **high** axe failure `label-content-name-mismatch` on `.estimate-btn` (video-mirage-1920x1080@100), so QA-1.6.15-rerun / PREP can proceed for private drafts.

## Evidence (QA-1.6.15)
From `planning/reports/qa-ui-1.6.14.md` (package still 1.6.14):
- high | fail | a11y | axe video-mirage-1920x1080@100 | `label-content-name-mismatch(serious,1) .estimate-btn`
- Checks: 731 | pass 718 | fail 8 | untested 5 | **blocking 1**

Visible button text is `{label}` (e.g. `Est. export: about 2â€“4 min` / `Est. â€”`); `aria-label` is a longer sentence that *starts* with the same `label` then appends estimated time / disk / action. Axe still flags Label-in-Name on the 1920 video bar â€” likely a mismatch when `known` is false (`â€”` in the visible label vs `not known yet` only in the time clause is fine; check short vs long forms, en-dash/`â€”` normalisation, or a mid-estimate busy frame). Fix so accessible name contains the normalised visible text in every state (idle / busy / known / unknown / short).

## Checkpoints
1. **High â€” Label in Name.** Make `.estimate-btn` pass axe `label-content-name-mismatch` on video (and music/combined if they share the control) at 1366 and 1920. Prefer aligning `aria-label` with visible text (include every visible character; avoid a parallel time string that can diverge) or `aria-labelledby` pointing at a visible text node. Keep the longer description on `aria-describedby` / tooltip. Done when: `npm run qa:ui` (pr) has **blocking 0** and the axe video-mirage-1920x1080@100 row is **pass** (quote the report summary).
2. **Medium visual residuals (optional same task).** If still open after cp1: jobs-light (1366/1920 @100/@150), video-hc@150, gallery-mirage/hc@100 (0.20â€“0.58%). Review cause; refresh baseline only with a cause table for intentional chrome; else leave mediums to queue-hold. Done when: plan stated in the report (fixed / refreshed / leave-to-hold).
3. **Report.** `planning/reports/FIX-QA-1.6.15-estimate-btn-a11y.md` with Agent/Result and quoted qa:ui pr summary. Status done.

## Manager decisions
- Series id requested by QA Owns note: 3902z2a+; queue file prefix `0100z2b` so it sorts after `0100z2a-FIX-REVIEW-1.6.15-ml` and before `0100z2z-QA-1.6.15-rerun`.
- Do not start PREP-1.6.15 until this high is cleared (rerun Depends updated).
- No product-code change in the QA task itself (Owns was reports/benchmarks only).

## Binding rules
- Follow planning/CURRENT-RULES.md. Never quarantine security/encryption/recovery/recording-safety tests.
- Commit: `1.6.15 ui: FIX-QA-1.6.15-estimate-btn-a11y ... (<Agent>)`.
