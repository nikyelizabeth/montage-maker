# CHORE-commit-stray-worktree-changes

Agent: Claude
Result: done
Lane: A (montage-maker-dev, develop)

## What / why
Manager reported that lane-b integration failed `npm test` with
`controls: ... BrowserSecurity.tsx: 4 raw controls, allowed 0`, while this worktree's
`scripts/qa-ui/control-allowlist.json` already had `BrowserSecurity.tsx: 4` uncommitted.

## Uncommitted non-planning files found (before this task)
- `scripts/qa-ui/control-allowlist.json` (modified): 4 insertions, 2 deletions
  - `+ BrowserSecurity.tsx: 4` (new entry)
  - `BrowserView.tsx: 69 -> 63`, `LockScreen.tsx: 18 -> 12` (raw controls moved to the shared SecretPad / Settings)
  - `+ SecretPad.tsx: 2` (new entry)
- `Testing/` (untracked): CTest output only (`Testing/Temporary/CTestCostData.txt`, `Testing/Temporary/LastTest.log`). Generated artifact, NOT committed; left for the manager to delete or ignore.

No other non-planning files were dirty.

## Verification of the BrowserSecurity entry
`git log -3 -- src/renderer/src/components/BrowserSecurity.tsx` shows the Browser security
work in 274dd1f7 (CP3: Browser lock/settings moved to Settings > Security > Browser) and
0563c08a (CP4+CP5: full "history saved as plain text" warning restored in BrowserSecurity.tsx).

Raw controls in BrowserSecurity.tsx (Grep `<(button|input|select|textarea)\b`):
- L65 `<input type="checkbox">` (browser starts locked)
- L75 `<input type="checkbox">` (stay signed in)
- L78 `<input type="checkbox">` (keep history)
- L82 `<select data-testid="browser-history-days">`

That is 4, matching the allowlist entry. These are the intended controls of the Browser task.

## Tests
Command: `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`

```
✔ png: decodes none/sub/up filtered rows to the same pixels (2.5451ms)
✔ png: rejects non-PNG data (0.3364ms)
✔ diff: identical = 0, within tolerance = 0, over tolerance counts, size mismatch = 1 (1.0491ms)
✔ report: critical/high fail or untested block; medium/low do not; untested is never a pass (0.5277ms)
✔ controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded (60.1377ms)
✔ click count stage: pass at >= 25% fewer clicks, fail high below it, untested when results are missing (8.3346ms)
ℹ tests 6
ℹ pass 6
ℹ fail 0
```

## Commits
- `00c7a4c5` chore: commit Browser security control allowlist entry (Claude)
  (only `scripts/qa-ui/control-allowlist.json`)

## Deviations / follow-ups
- No edits to any other file. `Testing/` left untracked on purpose (step 3: do not commit blindly).
- The task file had no `## STATE` block; none was created (task is a one-shot CHORE).
- Full `npm test` was not run: the task asked only for the qaUi test file, and the
  manager's integration failure is the same control check that now passes.
