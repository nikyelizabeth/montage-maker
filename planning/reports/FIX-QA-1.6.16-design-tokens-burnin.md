# FIX-QA-1.6.16-design-tokens-burnin

Agent: cursor  
Result: done  
Release: 1.6.16  
Date: 2026-11-19

## Journey status
No creator journey change. Clears the QA-1.6.16 blocking high design-tokens lint so QA-1.6.16-rerun / PREP can proceed for private drafts.

## What / why
Preview burn-in (`drawBurnIn` in `src/renderer/src/preview/engine.ts`) draws canvas 2d stroke/fill with `rgba(0,0,0,…)` / `rgba(255,255,255,…)` to match export burn-in text. Those two raw colour lines exceeded the design-tokens allowlist (2 raw colour, allowed 0). Added `// design-check-allow:` on each line with reason that they match export burn-in. No allowlist JSON bump needed (comment form is ignored by `scripts/design-check.mjs`).

Touched module: `src/renderer` preview engine (contract: docs/MAP.md → ui / src/renderer/README.md). Bounded comment-only change; no product behaviour change.

## Commits
- `67a0eaaa8` — 1.6.16 ui: FIX-QA-1.6.16-design-tokens-burnin allow canvas burn-in rgba (cursor)

## Checks (verbatim)

### design:check
```
design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)
```

### typecheck
```
> montage-maker@1.6.15 typecheck
> tsc --noEmit
```
(exit 0)

### npm run qa:ui (pr)
From terminal + `planning/reports/qa-ui-1.6.15.md` header:
```
Result: PASS (no critical/high failure)
Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 0
Mode: full (pr matrix)
```
design-tokens row:
```
| lint | design-tokens: raw colours / font sizes within allowlist | pass |
```
Fail 2 are medium gallery visual diffs (existing hold `3801z2c` / `3716a6`, not this task). Browser real OS clicks: pass this run.

### npm test (full, before last commit)
```
ℹ tests 6145
ℹ pass 6135
ℹ fail 0
ℹ skipped 10
```
(exit 0)

## Codex decision
Prefer line comments over bumping `scripts/design-check-allowlist.json` (task preference; checker already skips lines containing `design-check-allow`).

## Entry dirty (not committed)
Large pre-existing dirty tree on entry (planning/app/shots, planning/queue deletes, planning/reports fidelity, Testing/, vendor/, etc.). Listed and left uncommitted per CURRENT-RULES. Only Owns paths in this commit.

## Follow-ups
None from this task. QA-1.6.16-rerun (`0200z2z`) / PREP proceed when manager promotes.
