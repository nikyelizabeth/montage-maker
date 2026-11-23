## STATE (updated 2026-11-22 by claude)
Last commit: see git log (FIX-ui-owner-pass-shell)
Done: items 1-4 implemented; typecheck, UI gate 113/113, npm test 7262 (0 fail)
Next action: take harness shots (queue/1600t9f-FIX-ui-owner-pass-shell-shots.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-ui-owner-pass-shell
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-ui-owner-pass-studios
Owns: Home page renderer files; Library smart-collection counts (Finished exports); Jobs page header layout; Export dialog Advanced format list tooltips; harness checks + shots under planning/app/shots/owner-pass-shell-*
Must-not-touch: native/; docs/automation/exposed-commands.json; project format; stable data; other studios

## Why (owner screenshots 2026-11-22 22:14 at 2560x1387, planning/reports/owner-shots-20261122/{home,library,jobs,help-panel,ai-panel,browser,export-normal,export-advanced}.png â€” Read them first)
Browser, Help panel, AI panel and Export (Normal) look good: leave them. Fix only these:

## Fix
1. Home: every recent-project card and every row in "Today" shows a loud yellow "âš  1 gap in coverage" badge, and the Today list repeats the same text again at the far right. Make coverage gaps a quiet secondary note (one place per item, neutral tone unless it blocks export), and explain what a "gap in coverage" means via the existing "i" pattern. Also: "Editing this week: No activity yet" while the user is editing right now â€” count real activity or hide the tile until it has data; the "Continue where you left off" card shows a plain orange block instead of a project thumbnail â€” use the project's poster frame when available; Storage tile wraps "0 B" alone on a line â€” fix the text layout. Several recent projects share the name "My Montage": show the folder or date to tell them apart.
2. Library: left list says "Finished exports 3" while no export has ever run (Jobs archive 0) and the three items are browser-captured GIFs. Verify the Finished exports smart collection only counts real export outputs; fix the count/filter if wrong (test).
3. Jobs page header: everything is on one long row with tiny text, and "Hide app" / "Hide and lock" are disabled with no reason. Give disabled buttons a tooltip saying why (e.g. "Available while a job is running") and let the header wrap into two tidy rows below ~1600 px.
4. Export dialog > Advanced > Format list: hovering a row shows a tooltip that repeats the visible description and covers the next row (e.g. "HEVC in a Matroska file." over WebM). Remove the redundant tooltip or show it only when the description is truncated.
Shots Mirage + Light at 2560x1440 and 1366x768. Shared ui components only; run test/ui/qaUi.test.ts and the relevant tests; typecheck; full npm test once at the end. On-screen checks in the background or on desktop 2-4 only.
