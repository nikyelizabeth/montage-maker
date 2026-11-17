# Task
Status: done
Model: sonnet
Agents: cursor,claude
Id: FIX-QA-1.6.12-nightly-baselines
Release: 1.6.12
Lane: A
Size: medium
Depends: QA-1.6.12-followup
Owns: test/ui/baselines/ (only settings|profile|home|dialog-command-search|browser rows that this task reviews); planning/app/shots/qa-ui/; planning/reports/FIX-QA-1.6.12-nightly-baselines.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: native/; src/ (unless a real bug, not baseline drift); package-lock.json; stable install
Patent: none known
Tests: npm run typecheck; npm run qa:ui -- --matrix=nightly (after refresh); node planning/app/restore-baselines.mjs; full npm test once before last commit
Placed-from: QA-1.6.12-followup (cursor) nightly matrix 2652 pass / 216 fail / 91 blocking
Cursor-suitable: yes

# Goal
Close the nightly qa:ui visual highs left after FIX-QA-1.6.12 only refreshed pr-matrix (mirage/light/hc Ã— 1366/1920) settings/profile/browser baselines. Same deliberate SettingsV1 / hardware-setup + REACH toolbar changes; also review home / dialog-command-search / 3440Ã—1440 drift.

## Checkpoints
1. Read current shots vs baselines for failing high rows (settings/profile first on studio/hardware/gray/pink/hc-light at 1366@100 and 1920@100). Table: surface Ã— theme Ã— size Ã— % Ã— cause Ã— action (refresh vs fix). Done when every high settings/profile row has a cause.
2. Refresh ONLY reviewed deliberate-UI rows under `test/ui/baselines/`. Run `node planning/app/restore-baselines.mjs` so accidental rewrites revert. Do not touch unrelated surfaces.
3. Investigate high home / dialog-command-search rows (Today-state / fixture drift vs real chrome change). Fix harness state if that is the cause; otherwise refresh only with a named cause.
4. Re-run `npm run qa:ui -- --matrix=nightly`. Done when blocking visual highs from settings/profile/home/dialog are gone (browser real-clicks ENVIRONMENT-BLOCKED may remain for private drafts). Quote counts.
5. Report `planning/reports/FIX-QA-1.6.12-nightly-baselines.md`, CODEX-LOG line, Status done. Re-queue or note gated QA if prep still needs a clean nightly.

## Manager decisions
- Browser real-clicks stay ENVIRONMENT-BLOCKED for private drafts (must pass before public).
- Never blind-refresh: every refreshed PNG needs a cause in the report table.
