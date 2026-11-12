## STATE (updated 2026-11-11T20:30 by claude-opus)
Last commit: 37470e06 3514gb1: UI review timeline interchange - FAIL (export result names no import menu), fix task 3514gb1a queued (Claude)
Done: 1, 2, 3, 4, 5, 6, 7
Next action: none; task done, manager writes SIGNOFF (no second UI review).
Failing: none
Files in progress (uncommitted): none (committed in the final commit)

# Task

Status: done
Output: see the commit "3514gb1a: …" on develop (final commit of this task)
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-FEATURE-timeline-interchange
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-FEATURE-timeline-interchange
Owns: src/main/interchange/, src/renderer/src/components/SendTimelineDialog.tsx, src/renderer/src/store/timelineInterchange.ts, test/interchange.test.ts, planning/app/checks/ (timeline-interchange.mjs only), docs/help/video/timeline-for-other-editors.md, docs/help/video/images/, planning/reports
Must-not-touch: project format (read-only mapping), export defaults, the FFmpeg build, any baseline, src/renderer/src/ui/ (shared components), menu tooltip behaviour, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange.test.ts; harness check via planning/hw.ps1

# Goal
Fix the differences from planning/reports/UIREVIEW-FEATURE-timeline-interchange.md (verdict FAIL, 1 medium + lows). Review-loop cap: this is the only fix round; no second UI review.

# Manager decisions (already made, keep them)
- Parent decisions of 3514gb stay: formats OTIO / FCP 7 XML / EDL, protected refusal, editors only in Send to, harness never starts programs.
- Result dialog title "Export timeline" stays (it is the command's shortLabel) â€” review item 4 accepted.
- File-menu Home tooltip on open (review item 7) is outside these Owns; not part of this task.
- Use the shared `ListRow` as is (children may include a secondary span styled with existing tokens/classes); do not add a new control or change src/renderer/src/ui/.

# Checkpoints
1. (medium, item 1) Export timeline result: replace "Open it in your editor; â€¦" with a next step that names the import menus, e.g. "Import it in your editor (DaVinci Resolve: File â€º Import â€º Timelineâ€¦; Premiere Pro: File â€º Importâ€¦). The media files are linked where they are now." Keep it short (two lines max in the dialog at 1366x768). Done when the result shot shows the new text and the harness check asserts it.
2. (low, item 2) Send dialog rows: show a short secondary line per editor with the file type and that it starts the editor (e.g. "OTIO file Â· starts DaVinci Resolve"); keep the hover title. `interchange:apps` already returns `format`; extend the renderer `TimelineApp` type to read it. Done when the send shot shows the secondary text in mirage/light/hc and it is readable.
3. (low, item 3) Send dialog: initial focus on the first editor row when the list is shown (Cancel still reachable by Tab, Esc closes). Done when the harness check asserts `document.activeElement` is the first row and the send shot shows its focus ring.
4. (low, item 5) "None found" text: "Use File â€º Export â€º Timeline for other editorsâ€¦ to save a file for any editor." Done when a test (or the check's string assertion) covers the text.
5. (low, item 6) Help page: use "â€º" in menu paths like the app. Re-copy the changed shots with `npm run help:shot`. Done when the page links resolve (Glob) and use the new images.
6. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/timeline-interchange.mjs` at 1366x768 and 1440x900 (mirage/light/hc). Read the result, send and send-result images yourself and compare against the review table; write the comparison (element | review | now | fixed?) in planning/reports/FIX-UIREVIEW-FEATURE-timeline-interchange.md. Done when every item 1â€“6 is fixed or has a written reason.
7. typecheck + test/interchange.test.ts pass; full npm test + build before the last commit (renderer change). Report, STATE, CODEX-LOG line.

Commit rule: one commit per checkpoint (or per small group), subject ends with `(Claude)`; update CODEX-TASK STATE before each commit. No second UIREVIEW round; the manager writes SIGNOFF.
