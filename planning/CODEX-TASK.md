## STATE (updated 2026-11-13 by Claude)
Last commit: see Output below (MAINT-babel-parser-8.1.2-b)
Done: 1, 2, 3
Next action: none (task done)
Failing: none (health:check had 18 pre-existing baseline failures, identical on 7.29.14)
Files in progress (uncommitted): none

# Task

Status: done
Output: see git log subject "MAINT-babel-parser-8.1.2-b"
Model: sonnet
Agents: claude
Id: MAINT-babel-parser-8.1.2-b
Release: next
Lane: A
Size: small
Depends: none
Owns: package.json, package-lock.json, docs/DEPENDENCIES.md, scripts/check-boundaries.mjs, the .tsx file(s) containing bare `>` in JSX text (find via check)
Must-not-touch: stable 1.2.0 paths, release scripts

## Goal
Upgrade @babel/parser 7.29.14 -> 8.1.2 (dev dependency used only by scripts/check-boundaries.mjs, scripts/health/metrics.mjs).

## Context (from MAINT-babel-parser-8.1.2, 2026-11-13)
- engines `^22.18.0 || >=24.11.0` OK (Node 24.17.0); typecheck passed after the bump.
- `npm run lint:boundaries` crashed: `SyntaxError: Unexpected token '>'. Did you mean '&gt;' or '{'>'}'? (2409:45)` in plugin jsx. Babel 8 rejects a bare `>` in JSX text; some .tsx file has it at line 2409, col 45 (the script prints no file name).

## Checkpoints
1. Make check-boundaries.mjs (and health/metrics.mjs) print the file name on parse errors. Done when a deliberate parse error names the file.
2. Bump to 8.1.2, find every failing .tsx, replace bare `>` in JSX text with `{'>'}` (no behaviour change). Done when `npm run lint:boundaries` and health metrics run clean.
3. Checks: typecheck, npm test, build, audit:release. Record licence (MIT) in docs/DEPENDENCIES.md.

## Manager decisions
- Source JSX fix is in scope (text-only, no visual change); revert package files on failure.
