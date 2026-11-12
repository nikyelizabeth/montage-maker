# PLAN-replan-revision-private-development

Agent: cursor  
Lane: C  
Date: 2026-11-10  
Result: done  

## Journey status

N/A (planning/docs only). Music Video reference production remains the private engineering gate for that stream; 3462i still shows PARTIAL on beat-sync cuts, beat-anchored video, and song-in-export (log evidence).

## What / why

Owner REVISED (22:57) + SPEED (23:31/23:37) superseded the public-1.0 rush in replan `00`–`13`. This task wrote **`planning/replan/v2/`** so private development keeps the full roadmap, public release stays INACTIVE until authorised, and request→usable time is the primary metric — without editing RELEASE-MAP or queue files.

## Deliverables (`planning/replan/v2/`)

| File | Covers task item |
|---|---|
| `00-SUMMARY.md` | One-page owner summary |
| `01-private-roadmap.md` | (1) private roadmap + early MV gaps + Scarlett note via hardware sections elsewhere |
| `02-version-milestone-strategy.md` | (2) flexible private versions / milstones |
| `03-architecture-studio-priorities.md` | (3) architecture + studio priorities |
| `04-claude-cursor-system.md` | (4) Claude + Cursor (+ Lane C) |
| `05-github-ci-testing.md` | (5) GitHub/CI/testing staged + Scarlett matrix |
| `06-private-build-release.md` | (6) private build/release |
| `07-public-release-prep-INACTIVE.md` | (7) public prep shelf |
| `08-readiness-separation.md` | (8) three readiness bars |
| `09-proceeds-now-vs-owner.md` | (9) now vs owner + eight 22:50 instructions |
| `10-speed-improvements.md` | SPEED ranked workflow wins |

## Decisions (Codex/cursor)

- Kept Option C / public numbering as **documented-inactive**, not deleted — matches REVISED “don’t spend significant effort now.”  
- Restored Image/Live/Capture/Documents/Foundations to the private schedule behind MV P0 gaps and Combined reliability.  
- Hardware: **no USB interface purchase**; Scarlett 2i2 official matrix only.  
- Did not modify RELEASE-MAP.md or any queue file (Owns / Must-not-touch).

## Tests / checks

Lane C: no builds, npm test, qa:ui, native, or GPU (per prompt).  
Validation: listed v2 files present; read authoritative REVISED + SPEED + 00/03/05/08/10 + SCORECARD + 3514q report before writing.

```
Get-ChildItem planning/replan/v2 | Select-Object Name
# 00-SUMMARY.md … 10-speed-improvements.md (11 files)
```

Runner autocheck after `e2dc68d2`/`319536fb`: scope OK (`paths outside planning/docs=` empty); `docs:map:check` exit 1 (`docs/MAP.md is stale`). Regenerated inventory (audio 33, tests 478; digest `488db969…`) and re-checked:

```
> npm run docs:map:check
docs/MAP.md is current.
EXIT: 0
```

## Commits

- `e2dc68d2` — PLAN-replan-revision-private-development: v2 private-dev replan pack … (cursor)
- `319536fb` — record commit sha in report (cursor)
- `184ca9f7` — refresh stale `docs/MAP.md` so Lane C autocheck passes (cursor)

## Follow-ups (proposals only — manager places)

- Implement MV P0 gaps on lane A/B (product code; not Lane C).  
- Stage 1 runner bottleneck patch validation.  
- Owner: whether to authorise any Stage 5 public prep (default no).

## Deviations

None vs Owns. Worktree `planning/` lacked the shared junction at session start; created junction to `montage-maker-dev\planning` (same as lane B) so CODEX-TASK-C was visible. Pre-existing dirty shared planning paths were **not** committed (listed in LOG-C).

## Agent / Result

Agent: cursor  
Result: done
