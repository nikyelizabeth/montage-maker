## STATE (updated 2026-11-08T21:40Z by claude)
Last commit: see git log (QA-1.6.8f)
Done: cp1-cp4 (pr matrix 730 checks, 0 fail, baselines clean)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: QA-1.6.8f-deterministic-shots
Release: 1.6.8
Lane: A
Size: small
Depends: QA-1.6.8e-cursor-hover
Owns: planning/app/checks/qa-ui-harness.mjs (shot preparation only), planning/reports
Must-not-touch: src/ (unless step 4 proves a real app difference), test/ui/baselines (no --update-baselines in this task until step 3), thresholds, runner scripts

# Goal
Manager 12:42 PT. The full pr run at 12:20 (730 checks, 707 pass, 18 fail, 5 blocking) still fails the Profile dialog at 2-3% even right after its baselines were refreshed, and Player (Media Player panel "Open file(s)" button) / Browser mirage rows flip between runs. A diff that comes back after a refresh is NON-DETERMINISM, not a stale baseline. Stop refreshing; make shots deterministic.

## Checkpoints
1. In the harness, before EVERY screenshot: (a) disable animations and transitions (inject `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}` or set the app's reduce-motion setting on), (b) wait two animation frames + document.fonts.ready, (c) park focus on document.body (`document.activeElement?.blur()`), (d) keep the cursor parking from 3446eb. Only these; never hide or mask app UI.
2. Run the pr matrix TWICE in a row with NO --update-baselines (background `npm run qa:ui` + `node planning/app/wait-qa-ui.mjs <ISO>`). Record both runs' failing rows in planning/reports/QA-1.6.8f.md.
3. Rows that fail identically in both runs = stable differences: compare actual vs baseline; refresh only rows whose cause is the signed-off Profile/Dialog restyle (state it per row), commit those rows, then `node planning/app/restore-baselines.mjs`. Rows that differ between the two runs = still non-deterministic: find what moves and fix it in the harness preparation.
4. Final: one more full pr run. Done when Checks ~730, 0 critical/high, restore-baselines clean. If a Profile row still fails after 1-3, it is a real app difference: describe it and fix in src (ProfileDialog) or queue 3446ed before prep.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.
