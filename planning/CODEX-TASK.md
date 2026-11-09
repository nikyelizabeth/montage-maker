## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) REVIEW-browser-lock report
Done: CP1, CP2, CP3, CP4, CP5
Next action: none (task done; PASS 0 critical/high/medium, 5 low, no fix task)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: REVIEW-browser-lock
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-browser-bar-panels-lock-previews
Owns: planning/reports/REVIEW-browser-lock.md, planning/queue (one fix task file only)
Must-not-touch: src/ (review only; a fix goes into a queued task), crypto, password verification, saved password store format, Private Browsing wipe rules, baselines

# Goal
Security review of the Browser lock and the settings move done in FIX-browser-bar-panels-lock-previews (commits 5d641e4f, e86a9820, 274dd1f7 and the CP4 commit; report planning/reports/FIX-browser-bar-panels-lock-previews.md). Use the `senior-engineer` agent (Sonnet) with a tight brief; you decide what to act on.

Files: src/main/browser.ts (lock wiring, `locked`, the action switch, thumbnail fill), src/renderer/src/components/BrowserView.tsx (`BrowserUnlock`, toolbar Lock button), src/renderer/src/components/SecretPad.tsx, src/renderer/src/components/BrowserSecurity.tsx, src/renderer/src/components/SecurityDialog.tsx (Browser tab), tests test/*browser*.test.ts(x), test/qaFixes162.test.ts.

## Checkpoints
1. Nothing readable before unlock: while the Browser is locked the main process sends no tabs, URLs, titles, bookmarks, history, media lists or thumbnails to any renderer (main window, pop-out Browser windows, Settings > Security > Browser). Done when: each send path in browser.ts is listed with its locked guard (file:line) in the report, or a gap is written as a finding.
2. No new IPC callable while locked except unlock: every Browser action reachable through the IPC handler is checked; while locked only the unlock (and harmless state/`canProtect` reads that reveal nothing) are accepted. The Security > Browser tab actions are refused while locked. Done when: a table action | allowed while locked? | guard file:line.
3. Unlock path: one try = one call to the existing app verify with the attempt counter (no second password store, no bypass, no retry loop in the renderer); a wrong PIN counts once. Done when: call chain written with file:line and the existing jsdom test named.
4. Settings move did not weaken any default: compare the defaults of protect, stay signed in (persist), keep history, history retention, offer to save passwords, clear-on-close before (git show 5d641e4f^) and after; the "history saved as plain text" warning is still shown (restored in the CP4 commit). Done when: before/after table in the report.
5. Report planning/reports/REVIEW-browser-lock.md (verdict, findings ranked critical/high/medium/low with file:line). Any critical/high: write ONE fix task planning/queue/3451yic-FIX-browser-lock-review.md (Status: ready, Model: opus, Agents: claude-opus, full headers, numbered checkpoints with done-when tests) before the 1.6.9 QA. Commit (git add -f), CODEX-LOG line, Status: done.

## Manager decisions (already made by the builder)
- The Browser lock reuses the app lock (no separate Browser password); without an app PIN/password the Lock button is disabled with a hint to set one up.
- PIN length is not stored, so the Browser unlock card (like the lock screen) does not auto-submit; Enter/tick submits.
- Browser privacy/lock settings live in Settings > Security > Browser; Browser settings keeps browsing preferences plus "Delete all bookmarks" and a "Security settingsâ€¦" link.
- The unlock card is the shared SecretPad (same component as the lock screen); no Private Browsing before unlock (owner rule 2026-11-08 14:15).
