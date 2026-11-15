# Task
Status: queued
Model: sonnet
Agents: claude,cursor
Id: FIX-REACH-11-hd-3-offline-help-viewer-review
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-11-hd-3-offline-help-viewer
Owns: the offline Help viewer renderer files from REACH-11 (commit 68bf60816), their tests, planning/app/checks/reach-11-offline-help-viewer.mjs, planning/reports
Must-not-touch: native/, main/preload IPC, security paths

# Goal
Fix the medium differences from planning/reports/UIREVIEW-REACH-11-hd-3-offline-help-viewer.md.

## Checkpoints
1. Duplicate title: the page shows "IN-APP HELP" twice; show the page heading once (drop the duplicate label or the leading h1). Done when a unit test on the rendered page finds one heading with that text.
2. Markdown lists: render nested and indented "- " list items as real lists, not run-on text with literal dashes (see settings/in-app-help.md "For this screen / Guides / Shortcuts"). Done when a renderer test covers nested lists and the new shot shows no literal "- " in running text.
3. Ctrl K evidence: make the harness open Ctrl K, type a page word, show help.page.* rows in the palette, and shoot that. Done when reach-11-offline-help-ctrlk shot shows the palette.
4. Low items: replace the raw file path in the meta line with the page title/section; give "← All topics" a visible focus style. Shoot Gray, Pink and High contrast, and a Tab/Esc keyboard walk.
Run npm run help:offline:gen if help Markdown changes. Then a follow-up review 3614b111b-UIREVIEW-REACH-11-hd-3-offline-help-viewer must follow this fix (single round, per the review-loop cap).
