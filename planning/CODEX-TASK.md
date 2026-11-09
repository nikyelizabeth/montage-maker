## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) CP4-5 evidence, report, re-review queued; before it bb4e20fe (CP1-3), 85b2a8a1 (browser-* baselines)
Done: CP1, CP2, CP3, CP4, CP5
Next action: none (task done; re-review 3451yi1b1b queued)
Failing: none from this task. qa:ui compare at 1366x768@100 shows 32 non-browser visual rows failing vs HEAD baselines (pre-existing, see report)
Files in progress (uncommitted): none of mine (pre-existing dirty/staged files left alone; qa-ui-1.6.8.md and shots/qa-ui/* overwritten by my run, not committed)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-browser-boxes-review3
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review
Owns: src/renderer/src/components/BrowserView.tsx, src/renderer/src/components/PageMedia.tsx, src/renderer/src/components/BookmarksBar.tsx, src/renderer/src/components/SecretPad.tsx (Browser unlock card layout only), src/renderer/src/styles.css (browser selectors only), src/renderer/src/ui/ (only if a shared control is missing: add it to the library), src/renderer/src/components/icons.tsx, src/shared/commands.ts (browser commands), src/shared/menuModel.ts, src/renderer/src/store/menuItems.ts, src/shared/helpTopics.ts, docs/help/browser/, docs/spec/2026-11-03-ui-command-map.md, planning/app/checks/fix-browser-boxes-shot.mjs, test/*browser*.test.ts(x), test/ui/baselines/browser-* (only rows this change touches, with cause), planning/reports/FIX-browser-boxes-review3.md, planning/reports/fidelity/browser*.png, planning/design/DESIGN-DECISIONS.md, planning/queue (the re-review file only)
Must-not-touch: src/main/browser.ts lock/unlock and IPC guards, crypto, password verification, saved password store format, Private Browsing wipe rules, BrowserSecurity.tsx wording of the plain-text history warning (test R5), planning/reports/fidelity/SIGNOFF.md, any non-browser baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test on the browser tests you touch; full npm test + npm run build before the last commit

# Goal
Fix the 2 medium findings and the cheap lows from planning/reports/UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review.md (read it first). Target board: planning/designs/concept/BrowserV3.png (right panel: the active tab is marked; consistent bordered card buttons). The owner Browser rules in planning/CURRENT-RULES.md (2026-11-08 15:55) still apply. Don't remove any feature. Reorganise it instead (Flexible tier) and record each decision in planning/design/DESIGN-DECISIONS.md.

## Platform fit
- Reuses: shared Button (one variant per group), IconButton with pressed/aria-pressed state, Menu/Popover, tokens.
- Registers: nothing new (browser.* commands already exist).
- Specialised: Browser toolbar box toggles + side boxes.
- Tests: jsdom test that the open box's toolbar button has aria-pressed=true (and the others false).
- New shared pattern?: no. If IconButton has no pressed style, add it to src/renderer/src/ui first.

## Checkpoints
1. M1, Settings homepage actions: use one button style in the group. Recommended: field + "Save" (secondary), plus one "Presets â–¾" or "Useâ€¦" menu button holding Use current page / Use Google / Use blank page. Done when the settings shots in mirage and hc show no borderless button next to a bordered one, and all homepage actions still work (existing test or a new one).
2. M2, toolbar box state: the Media, Bookmarks and History toolbar buttons and the â‹¯ (Settings) button show a selected/pressed state (token background + aria-pressed) while their box is open. The tooltip says "Close â€¦" when the box is open, or the shared toggle wording is used. Done when the jsdom test passes and the bookmarks/history/settings shots show the pressed button.
3. Lows: L1, tab close Ã— at the board's small size. L2, media thumbnails fill their frame (object-fit cover, no black letterbox). L3, Media "Select all"/"Clear" use the shared ghost style that has a visible hc affordance. L4, the first Settings card gets a heading ("Homepage"). L5, "Delete all bookmarks" uses danger styling and keeps or adds a confirm step. L7, all box headers have the same height. L6/L8 are optional: record a decision either way.
4. Evidence: re-shoot with `node planning/app/checks/fix-browser-boxes-shot.mjs` and `... 1366x768` after `npm run build`. Read BrowserV3.png and your shots yourself (media, bookmarks, history, settings mirage + settings hc, 1440 and 1366). Write the element | board | app | fixed/MISSING table in planning/reports/FIX-browser-boxes-review3.md. Recompose planning/reports/fidelity/browser.png with `npm run fidelity:compose`. Refresh only the browser-* baselines this change touches (state the cause), then run `node planning/app/restore-baselines.mjs`. Update docs/help/browser/workspace.md images if they change.
5. Queue the re-review `planning/queue/3451yi1b1b-UIREVIEW-FIX-browser-boxes-review3.md`. Copy the structure of planning/CODEX-TASK.md at Id UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review (Status: ready, Model: opus, Agents: claude-opus, Id: UIREVIEW-FIX-browser-boxes-review3, Depends: FIX-browser-boxes-review3; its fix file would be 3451yi1b1b1a). A new review `3451yi1b1b-UIREVIEW-...` must follow this task.

Commit rule: one commit per checkpoint group (1-2, 3, 4-5). Run typecheck and the touched tests before each commit, and the full npm test + build before the last one. Subjects end with `(Claude)`. Commit with explicit pathspecs: 19 unrelated files may still be staged in the index (see the review's Follow-ups).

## Manager decisions (made by the reviewer, 2026-11-08)
- All earlier decisions stay: board MISSING items stay MISSING; "Clear history" keeps its 4 ranges in one menu; "Show bookmarks bar" lives in Settings, the â‹¯ menu, Tools > Browser and Ctrl+Shift+B; Lock Browser is icon-only below 1400 px.
- The homepage presets may move into a menu (Flexible tier); none of them may be removed.
- The status-bar "Video Studio" label on the Browser page (U-c) is app chrome, outside this task: don't change it here.
