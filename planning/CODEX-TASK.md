## STATE (updated 2026-11-19 by claude-opus)
Last commit: 5d3eb17c7 UIREVIEW-DAW-E9b: stale re-promotion closed, already done 2026-11-12 (7cc9b9a48; fix 87533459; re-review PASS 0466fceee); STATE and Status done (claude-opus)
Done: stale re-promotion closed. FIX-DAW-E9b-review was finished 2026-11-12 in 875334594 (Result: done; check daw-e9-stretch pass:true, clipStretch 7/7, typecheck + build ok; review 3580b1b queued) and its review 0466fceee (UIREVIEW-DAW-E9b-fix verdict PASS, last round; low N1-N3 held in queue-hold/3580b1c). Checkpoints 1-4 below are covered by those commits. Verified today: ClipStretchControls.tsx:55-56 has aria-label `Remove marker ${n}` and the "Remove marker" label.
Next action: none; runner picks the next queue file.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths left uncommitted (planning/CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, planning/reports/*, deleted planning/ALERT-A-stray-renderer-music-folder.md).

# Task

Status: done
Output: already done 2026-11-12 (875334594; review PASS 0466fceee)
Model: opus
Agents: claude-opus
Id: FIX-DAW-E9b-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E9b
Owns: src/renderer/src/components/music/ClipStretchControls.tsx, planning/app/checks/daw-e9-stretch.mjs, docs/help/music/time-stretch.md, docs/help/music/images/, planning/reports/FIX-DAW-E9b-review.md, planning/queue (one review file only)
Must-not-touch: src/shared/music/clipStretch.ts behaviour, native/, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/clipStretch.test.ts; in-app check daw-e9-stretch

# Goal
Fix the medium and low differences from planning/reports/UIREVIEW-DAW-E9b.md in the Music Studio Clip tab "Stretch & pitch" warp-marker rows. UI only; marker behaviour unchanged.

## Platform fit
- Reuses: shared TextField, Button, `ui-inspector-row`, tokens. No new control.
- Registers: nothing new (`music.clipStretch` already registered).
- Specialised: none. New shared pattern? No.

## Differences to fix (from the review)
1. (medium) Marker row alignment: marker text, "Plays at (s)" field and Remove on three baselines; make the row read like the main Stretch row.
2. (medium) Rename the marker button to "Remove marker".
3. (medium) Unique accessible names ("Marker N plays at (s)", "Remove marker N").
4. (low) Scroll the new marker row into view after Add marker at 1366x768.
5. (low) Same precision for source time and field value.
6. (low) "source X s" -> "Original X s" (help page in sync).
7. (low) Re-take help images; add an edited-but-not-applied check shot.

## Checkpoints
1. Fix 1-6; update daw-e9-stretch.mjs; check pass:true.
2. Re-shoot, read images, compare in planning/reports/FIX-DAW-E9b-review.md.
3. Help page + images; commit, report, CODEX-LOG line.
4. Write planning/queue/3580b1b-UIREVIEW-DAW-E9b-fix.md.

## Manager decisions (do not reopen)
- Warp markers only on a whole stretched clip; markers keep their base sample; total length follows Stretch (DAW-E9b).
- Status lines (summary/problem) stay directly under the main row; marker rows below them.
- Add marker stays on the main row (reviewer: acceptable Secondary tier).
- Theme rendering of this group passed in all 7 themes; no theme work needed.

## Closure note (claude-opus, 2026-11-19)
Stale re-promotion of an already finished task (same pattern as DAW-E6-2 3970fc45d, DAW-E7b d3fd156a1, DAW-E7c2 3c42b9a77, UIREVIEW-DAW-E9b 5d3eb17c7). All checkpoints done in 875334594 (report planning/reports/FIX-DAW-E9b-review.md); its review 0466fceee passed (last round). Not redone (review-loop cap: one fix round already used). No code changed, no follow-up queue file needed. CODEX-LOG.md is dirty from before this session, so the log line is not committed here: `2026-11-19 | FIX-DAW-E9b-review | Agent: claude-opus | (this commit) | done | stale re-promotion closed; already done 2026-11-12 (875334594; review PASS 0466fceee)`.
