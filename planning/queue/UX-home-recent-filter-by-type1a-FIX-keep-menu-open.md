# Task
Status: queued
Model: sonnet
Id: UX-home-recent-filter-by-type1a-FIX-keep-menu-open
Release: next private build
Lane: A
Size: small
Depends: UIREVIEW-UX-home-recent-filter-by-type
Owns: src/renderer/src/components/HubView.tsx, src/renderer/src/styles.css, planning/app/checks/ux-home-recent-filter-by-type.mjs, planning/reports/UX-home-recent-filter-by-type1a-FIX-keep-menu-open.md
Must-not-touch: card previews, card menu, hidden-profile rules, native/, baselines

# Goal
Fix the findings from planning/reports/UIREVIEW-UX-home-recent-filter-by-type.md.

## Checkpoints
1. Keep the Home Recent Type menu open while toggling Video / Music / Music Video. It closes on Esc, outside click, or choosing "All types". Done when the harness check toggles two types with one open and the label reads "Type: Video + Music" (or the existing label rule).
2. Show a check (or checkbox) on every selected row, not only "All types". Make the row icons smaller and the same contrast as the label. Done when the new dropdown shot shows the state of each row, in mirage and light.
3. Empty state: the title says a type filter is active, for example "No Music Video projects yet (Type filter on)". Done when the harness asserts the text.
4. Run `npm run typecheck` and the harness check. Re-shoot dropdown + empty in mirage and light, and Read them.
5. Queue ONE follow-up UIREVIEW. The review-loop cap allows one fix round only, so anything left goes to queue-hold.

## Manager decisions
- No concept board exists. Review against the owner request and the first UIREVIEW report.
- Per-profile persistence and the Recent/Name sorts stay unchanged.
