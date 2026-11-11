## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) L1/L2/L3 + harness + report; before it 7861294d U1+U2
Done: U1, U2, L1, L2, L3, checks (typecheck, 45/45, full npm test 3600 pass/0 fail/5 skip, build, 3 harness checks), report
Next action: none; task done. 3490z2 re-review follows.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/* files from entry are not mine)

# Task

Status: done
Output: 7861294d + the L1/L2/L3 commit after it
Model: opus
Agents: claude-opus
Id: FIX-ux-audit-fix-batch (3490a-3490g)-review
Release: 1.6.10
Lane: A
Size: small
Depends: UIREVIEW-ux-audit-fix-batch (3490a-3490g)
Owns: src/shared/headerLayout.ts, src/renderer/src/components/Header.tsx, src/renderer/src/components/HeaderStudioBars.tsx, src/shared/menuModel.ts, src/shared/commands.ts (labels/shortLabel only), src/renderer/src/components/MediaLibrary* (Library first-run layout only), src/renderer/src/styles.css (studio-bar / library empty-state rules only), test/headerLayout.test.ts, test/uiReachability.test.ts, test/commands.test.ts, test/fixtures/ui-feature-inventory.json, planning/app/checks/ux-combined-bar-fit.mjs, planning/app/checks/ux-audit-shots.mjs, planning/design/DESIGN-DECISIONS.md, planning/reports
Must-not-touch: native/, any baseline in test/ui/baselines, planning/reports/fidelity/SIGNOFF.md, command ids, keyboard shortcuts (F1/OP-1 is a separate task)

# Goal
Fix the differences found by planning/reports/UIREVIEW-ux-audit-fix-batch (3490a-3490g).md (read its Table 2). Bounded: studio-bar order, one Music File-menu label, Library first-run alignment, two harness corrections. No new controls, no feature removed (owner rule: reorganise, never hide).

## Platform fit
Reuses: headerLayout give-way (`studioBarLayout`, `RIGHT_HIDE_ORDER`), command registry labels (`shortLabel`), menuModel contexts. Registers: nothing new. Specialised: none. Tests: headerLayout, uiReachability, commands. New shared pattern: no.

## Checkpoints
1. **U1 (medium) Quick/Advanced switch in ONE place.** Today: Video Quick puts it left of the estimate chip (after the tool icons); Video Advanced and Music Video (1920) put it after "Export video", before AI; Music Video 1366 puts it in More. Make the order identical in Quick and Advanced on every studio bar that has the switch: `â€¦ tools | Quick|Advanced | estimate | Export video | (More) | AI` (Export stays the last primary action before More/AI). Give-way at small widths may still move it into More, but it must never change sides. Done when: `test/headerLayout.test.ts` has a case asserting the same relative order (mode before estimate before export) for montage Quick, montage Advanced and combined at 1366 and 1920; harness `ux-combined-bar-fit.mjs` and `arch-b2-slice.mjs` ALL PASS; re-shoot `ux-audit-shots.mjs 1366x768` and Read video-quick.png and video-advanced.png side by side: the switch is in the same x-region in both.
2. **U2 (medium) Music Studio File menu: one clear export per output.** In Music context, the `file.export` row reads "Export videoâ€¦" (use its existing `shortLabel`/a context label; no new command), so it no longer looks like the "Export â–¸" submenu (Mix as audio fileâ€¦, Export MIDIâ€¦). Video context keeps "Exportâ€¦". Safest decision if both labels cannot be context-specific: label it "Export videoâ€¦" everywhere (Video bar button already says "Export video"). Done when: `test/uiReachability.test.ts` (or commands.test.ts) asserts no two top-level rows of the Music File menu share the visible word "Export" without a qualifier; re-shoot Music File menu and Read it.
3. **L3 (low) Library first run:** the "Libraries â–¾" button sits alone at the top-left of the empty area; align it with the create card (same column, above the card) or the page header. Done when: re-shot `ux-audit-1366x768-library.png` read and aligned.
4. **L1 (low) harness truth:** `ux-combined-bar-fit.mjs` loads a Music Video project WITH a music track (as arch-b2-slice does) before asserting `transport`, or asserts `transport` only if the transport is visible (non-zero rect). Done when: the musicvideo shot shows the transport the JSON claims.
5. **L2 (low) harness label:** `ux-audit-shots.mjs` Split stop uses the current pill item name (Media Tools / Split / Trim) so it reaches the page (`"r": "ok"`).
6. typecheck + the three test files; full `npm test` + `npm run build` before the last commit (CSS rule); report with a difference table (element | review | app | fixed) after Reading both the review's shots and your new ones in Mirage, Light and High contrast (all-themes gate: also glance Studio, Hardware, Gray, Pink for the bar). Commit with `git add -f` for planning files.

A new review `3490z2-UIREVIEW-ux-audit-fix-batch (3490a-3490g)-2.md` follows this task (already queued). Review-loop cap: that is the last round; anything left goes to queue-hold for visual polish v5.

## Manager decisions (made by the reviewer, claude-opus)
- Quick/Advanced position: before the estimate chip in every mode (Quick's current place), because Export must remain the last primary action and the estimate chip must sit right before Export (owner rule 2026-11-08 14:53).
- Music File menu: relabel, do not remove or move `file.export` (owner: never remove a feature for looks).
- F1/OP-1 (Ctrl K) is NOT part of this task; it was reported to the manager separately.
