## STATE (updated 2026-11-08 by Claude)
Last commit: 42abcb44 cp3 (cp4/cp5 + report in the final commit)
Done: cp1, cp2, cp3, cp4, cp5
Next action: none, task done.
Failing: none (health:check still lists other pre-existing complexity growth; record in report)
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-music-o
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-music-n
Owns: src/renderer (Music Studio workspace, Header/HomeTopBar import structure), scripts/health baseline review, scripts/qa-ui/control-allowlist.json
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: health:check regressions and Music Studio control cleanup

## Manager decisions (already made)
- music-n cp1/cp2 done (shots in planning/reports/fidelity, help page docs/help/music/view-modes.md). Do not redo.
- Never run `health:check --update` to hide regressions; reduce them or record each with a reason in the report.
- Do not Read styles.css, Mixer.tsx, Arrangement.tsx or TimelineView.tsx whole.

## Checkpoints
1. Break the new dependency cycle Header.tsx <-> HomeTopBar.tsx (move the shared piece to a third file). Done when: `npm run health:check` no longer lists the cycle.
2. Split the high-growth functions you can do cheaply and safely (parseSfz, commandLabel are new, over 40); list the rest in the report with reasons. Done when: those two are <= 40 and their tests pass.
3. Convert the Arrangement.tsx / PianoRoll.tsx raw buttons counted by the allowlist to the shared Button and lower the allowlist back to 13 / 11. Done when: test/ui/qaUi.test.ts passes with the lower counts.
4. Mixer side column (latency text, "No audio input") fits at 1366 wide and 150%: no letter-per-line wrapping. Done when: rerun `planning/app/checks/ux-music-views-scales.mjs` and the PNGs show it.
5. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music-o.md.

## Manager stop (00:23 PT)
This is the LAST Music follow-up. Do NOT write any planning/queue file. Music fidelity continues in 3444d2..3444d7 (already queued). Finish, report, mark done.
