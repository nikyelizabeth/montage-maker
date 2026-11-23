## STATE (updated 2026-11-23 by claude-opus)
Last commit: b8aff6377 FIX-AU-mix-tools-review (+ lint:boundaries fix commit, see Output)
Done: 1, 2, 3, 4 (harness paused), 5, runner autocheck fix (window.api moved to store/testHooksFlag.ts; lint:boundaries ratchet ok)
Next action: none; review 2200a12e-UIREVIEW-AU-mix-tools-fix queued.
Failing: none
Files in progress (uncommitted): none of this task's (nodeEdit.ts, styles.css dirty from elsewhere, not committed)

# Task

Status: done
Output: see `git log --grep FIX-AU-mix-tools-review`
Model: opus
Agents: claude-opus
Id: FIX-AU-mix-tools-review
Release: 1.8.5
Lane: A
Size: small
Depends: UIREVIEW-AU-mix-tools
Owns: src/renderer/src/components/music/MixAssistant.tsx, src/renderer/src/components/music/MixAssistantData.ts, planning/app/checks/mix-tools-ui.mjs, test/mixAssistant*.test.ts(x), docs/help (Mix assistant page only), planning/reports/FIX-AU-mix-tools-review.md, planning/queue (one review file only)
Must-not-touch: src/shared/music/mixTools.ts and mixToolsMeasure.ts (planner proven), src/main/, native/, MasteringPanel.tsx layout of other boxes, referenceMatchPanel.tsx, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the findings of planning/reports/UIREVIEW-AU-mix-tools.md (verdict FAIL, 2 medium, 4 low) for Music studio â€º Mixer â€º Tools â€º Mix assistant. No board exists: the reference is the Reference match box right above it. Do NOT build the production analysis feed (main-process decode API) here; that is a separate task.

## Manager decisions (already made by the reviewer, safest option)
- M1: while no analysis is held, the box must not show an instruction to an action that does not exist, nor always-disabled buttons. Keep the box and the Ctrl K command (discoverable, held from automation), but in the empty state show only the heading, the Target segment and ONE honest line, e.g. "Suggestions need track level analysis, which this build cannot run yet." (no "analyse the clips first"), and do NOT render Apply / Undo until there is at least one step or the Undo is available. Do not fake analysis.
- M2: after Apply the confirmation and Undo must be visible without scrolling in the docked Tools pane at 1280x800: render the status line and the Apply/Undo row directly under the Target hint (above the step list / "within target" text), and scroll the status into view after Apply.
- L1: the `music.mixAssistant` command scrolls the box heading into view (`block: 'start'`), not the middle of the box.
- L2: status text says `Ctrl+Z`, not `Ctrl Z`.
- L3: step label format "Level Â· Audio 1: 0.0 â†’ âˆ’4.0 dB" (kind Â· track: from â†’ to dB).
- L4: install `window.__mmMixTools` (put/clear/mediaIds) only under the existing test/harness flag used by other renderer harness hooks (grep for how e.g. `MM_TEST_` hooks are gated); the check script must still work.

## Checkpoints
1. M1 + L4: empty state as decided; hooks gated. Done when a small component/unit test (test/mixAssistant.test.tsx or similar, cheap) asserts: no analysis -> no "analyse the clips first" text, no Apply/Undo buttons; with fed analysis -> steps + enabled Apply. `npm run typecheck` clean.
2. M2 + L1 + L2 + L3: order status/buttons above the list, scroll on Apply, heading scroll, label/shortcut text. Done when the test above also checks the status text contains `Ctrl+Z` and the label format, and typecheck is clean.
3. Checks: run `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` plus the new test; fix failures. Update the Mix assistant help text if it quotes the old empty-state line. Update planning/app/checks/mix-tools-ui.mjs expectations (honest empty state, no Apply before analysis).
4. Shots: if planning/NO-APP-HARNESS is gone, re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mix-tools-ui.mjs` in Mirage, Light and High contrast at 1280x800 and MX_SIZE=1366x768, Read every shot and confirm M2 (status + Undo visible after Apply). If the harness is still paused write "harness paused" in the report; that is not a blocker.
5. Write planning/reports/FIX-AU-mix-tools-review.md (finding | fix | evidence table), then queue ONE review `planning/queue/2200a12e-UIREVIEW-AU-mix-tools-fix.md` (copy the structure of the UIREVIEW-AU-mix-tools task: Model opus, Owns report + fidelity images + one queue file, Must-not-touch src/ native/ test/ scripts/ SIGNOFF.md baselines). Review-loop cap: that review may not queue another fix round; remaining differences go to queue-hold.
Commit each validated checkpoint; subject ends with `(Claude)`.


## Runner automatic check FAILED (2026-11-23T02:34:41)
After commit(s) 200375c..b8aff63: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261123-023434.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

