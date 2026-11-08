## STATE (updated 2026-11-08 by Claude)
Last commit: 63acfb3 (cp0); cp1-2 commit follows
Done: 0, 1, 2 (task complete)
Next action: none; report at planning/reports/UX-browser-fidelity.md.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-browser-fidelity
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444f0-UX-old-shell-pages
Owns: Browser page UI (BrowserView.tsx + CSS)
Must-not-touch: browser security/session code in src/main, native/, project format

## Why
3444f only added the Private Browsing badge to the Browser; there is no side-by-side yet. Target: planning/designs/concept/BrowserV3.png.

## Checkpoints
0. FIRST: harness shot of the Browser at 1440x900, compose planning/reports/fidelity/browser.png (app left, BrowserV3.png right), commit.
1. Match the regions of BrowserV3 (address bar row with back/forward/reload, Private Browsing badge, tabs; page area; side panel) with shared components and tokens. Downloads / Captures / Save to Library: only if the feature exists, else MISSING + task id.
2. Help text out of the way (CURRENT-RULES). Recompose browser.png, gate checklist (Browser), typecheck, full npm test, build, git add -f planning files. No follow-up file.
