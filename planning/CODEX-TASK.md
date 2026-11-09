## STATE (updated 2026-11-09T00:20 by claude-opus)
Last commit: da458516 CP1 (CP2 commit pending: shots + harness 124/124 + report table)
Done: CP1, CP2
Next action: CP3 refresh qa:ui baseline rows whose diff is in the studio bar (combined-*, page bars), restore-baselines; then CP4 full npm test + review queue file.
Failing: none
Files in progress (uncommitted): none of mine (tree had unrelated dirty/staged files on entry; not committed)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-one-page-selector-review
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-UX-one-page-selector-left
Owns: src/renderer/src/components/Header.tsx (page/studio selector only), src/renderer/src/components/HomeTopBar.tsx (only if needed for shared page list), shared page list module if extracted, tests, planning/app/checks shot script, planning/design/DESIGN-DECISIONS.md
Must-not-touch: Browser panels/security, native/, project format, menu row contents

# Goal
Fix the medium differences from the independent review (planning/reports/UIREVIEW-UX-one-page-selector-left.md). Both concern the Video | Music | Music Video studio tabs next to the left pill. Keep the pill, the shared page list and the removal of the centred menu exactly as they are.

## Differences to fix
- D1 (medium): on page bars (Library, Browser, Split, Convert, Jobs, Player if it shows tabs), the studio tabs show **Video active** (pressed look, `aria-checked=true`, roving tab stop) while the user is on a page. The pill and the tabs give different answers to "where am I".
  Fix (decided): when `currentPage(...)` is a page, the tabs show **no** active tab. No `active` class and `aria-checked=false` on every tab; the roving tabindex=0 goes to the project's studio tab, but it has no pressed look. Optionally give the studio of the open project a subtle "project studio" hint (for example the project-studio dot), using existing tokens only. Clicking a tab still opens that studio.
- D2 (medium): Music Video Studio shows no studio tabs (`studioTabs` returns null for `combined`, Header.tsx:344), while Video and Music Studio show them. The boards MainV3/VideoEditorV3 show all three tabs with the current one active.
  Fix (decided): show the same three tabs in Music Video Studio, with "Music Video" active, under the same width rules as the Video bar (hide them only where a bar element would be clipped, measured, and record the threshold). Update the DESIGN-DECISIONS entry ("Music Video Studio keeps no tabs" â†’ shows tabs, why).
- D4 (low, do it if cheap): the pill dot uses the studio colour as on the boards (Video blue, Music pink, Music Video purple, pages neutral/green for Browser), from existing studio tokens only. No new raw colours.

Not in scope (manager items in the review): the extra Video Studio top-level menus (M-1), and "Â·Â·Â·" next to AI in Video Advanced (M-2).

## Platform fit
- Reuses: existing `studioTabs` radiogroup, `pagePill`, studio colour tokens
- Registers: none
- Specialised: none
- Tests: extend test/pageDestinations.test.ts (or a Header test) so that on a page no studio tab is checked, and Music Video Studio renders the three tabs
- New shared pattern?: no

## Checkpoints
1. Implement D1 + D2 (+ D4 if cheap) in Header.tsx. `npm run typecheck` + the covering test file pass.
   Done when: test shows 0 checked studio tabs on a page bar and 3 tabs (Music Video checked) in Music Video Studio.
2. Re-shoot with `node planning/app/checks/ux-one-page-selector-shots.mjs` (after `npm run build`). Add Music Video Studio shots (`ops-musicvideo-<mirage|light>-<1366x768|1440x900>.png`) and a harness check "no clipped bar element" for it. Read the board PNGs (MainV3, VideoEditorV3, BrowserV3) AND the new app shots yourself. Write the element | board | app | fixed table in planning/reports/FIX-UX-one-page-selector-review.md.
   Done when: the table lists D1, D2 (and D4) as fixed, with shot paths read.
3. Refresh only the qa:ui baseline rows whose diff lies in the studio bar because of this change (Music Video rows, page-bar rows), giving the cause. Then run `node planning/app/restore-baselines.mjs`.
   Done when: only the stated rows are committed and no baseline is left dirty.
4. Full `npm test` + `npm run build` once before the last commit. Then queue the new review `planning/queue/3451yi1x1b-UIREVIEW-FIX-UX-one-page-selector-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md). **A new review 3451yi1x1b-UIREVIEW-... must follow this fix.**
   Done when: the review file exists, Status done, and the report + CODEX-LOG line are written.

Commit subjects end with (<Agent>).

## Manager decisions (made by the reviewer, do not re-ask)
- On a page, no studio tab is shown as active (the pill names the page). The tabs stay as a studio shortcut.
- Music Video Studio gets the same three tabs as the other two studios.
- The pill, the shared page list, the 10-item pill menu, aria-label "Page: <name>", and Video Quick <1440 px hiding the tabs all stay unchanged.
- The Browser breadcrumb from BrowserV3 stays omitted (it would be a second page selector).
