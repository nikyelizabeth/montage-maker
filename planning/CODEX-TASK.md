## STATE (updated 2026-11-20 by claude-opus)
Last commit: 432c32167 1.6.11 FIX-ST6c-review timecode sync: Follow and Send LTC as two shared Cards (Claude)
Done: cp1-cp4 (2026-11-13, 432c32167); review 3587cb1b = UIREVIEW-ST6c-fix 41ce6d84a PASS; re-promotion checked 2026-11-20 (is-ancestor exit 0, timecodeSyncSettings 10/10)
Next action: none (task done; leftover polish is queue-hold/3587cb1c)
Failing: none
Files in progress (uncommitted): none (entry tree dirty: planning/app, docs/HEALTH.md, journeys results; not mine, not committed)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-ST6c-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui
Owns: src/renderer/src/components/music/TimecodeSyncSetup.tsx, src/renderer/src/styles.css (only .mu-sync rules), src/renderer/src/components/music/AudioDeviceSetup.tsx (only the NOT BUILT YET "Clock-source selection" wording), test/timecodeSyncSettings.test.ts, planning/app/checks/st6c-timecode-sync.mjs, planning/app/shots (st6c-*), docs/help/music (timecode-sync images only), planning/reports, planning/queue (one review file only)
Must-not-touch: native/, src/main/, src/shared/, src/renderer/src/ui/ (reuse only), any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the two medium differences from planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md (read its "Board vs app" table and "Recommended fix") on Settings > Audio & MIDI > Timecode sync. Board: planning/designs/concept/SettingsV2.png (latency-test card pattern). Behaviour must not change: same settings, same testIds, same disabled rules, MTC leader stays hidden, varispeed stays "video player only".

## Differences to fix
1. MEDIUM grouping: reader (Follow) and leader (Send LTC) controls share one grid. Split into two shared `Card` groups (ui/Display.tsx): "Follow" (Follow, LTC input / MTC input, frame rate, start offset, source offset, freewheel, jump threshold, resolve) and "Send LTC" (the Send toggle in the card header, output channel, level, user bits, main-mix Notice). Status line + Test loopback go in one footer row (status left, button right, like the board's "Run again").
2. MEDIUM ragged grid: no rows with 2 empty cells. Number fields fill their column (or use a 4-column row). Each (i) InfoTip sits next to its own label/field, not at the column edge. Send toggle aligned with its card header, not on a label line.
3. LOW (same change): 12-16 px space under the "TIMECODE SYNC" heading. NOT BUILT YET item "Clock-source selection" -> "Audio clock source (word clock)". Optional: status as a small chip with a state dot (idle / locked / freewheel) using existing tokens.

## Checkpoints
1. Implement 1-3 with shared components/tokens only (no raw colours/sizes). Done when: `npm run typecheck` passes and `node --import ./test/ts-hooks.mjs --test test/timecodeSyncSettings.test.ts` passes (update only structural assertions if the DOM grouping changed). Run the FULL `npm test` before the commit, because CSS changed (manager rule 2026-11-10 00:50).
2. Re-shoot with the existing check (`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/st6c-timecode-sync.mjs` at 1366x768 and with --shots at 1440x900; MM_TEST_WINDOW_MODE=desktop): all 7 themes x 2 sizes. Add the missing shots: Follow=Off, Follow=MTC, locked status during loopback, and keyboard focus on a field in the section (mirage + hc). Done when the check passes and the shots exist.
3. Read SettingsV2.png AND the new mirage/hc/light shots yourself. Write a difference table (element | board | app | fixed/MISSING-with-reason) in planning/reports/FIX-ST6c-review.md. Done when both medium rows read "fixed" in that table.
4. Commit (subject ends `(Claude)`), report, CODEX-LOG line. Status: done.

Review `planning/queue/3587cb1b-UIREVIEW-ST6c-fix.md` follows this task: write it (Opus, independent, template planning/templates/UIREVIEW-TEMPLATE.md, Depends: FIX-ST6c-review). Review-loop cap: this is the one fix round. Any differences left after that review go to queue-hold (visual polish), not another fix.

## Manager decisions (reviewer)
- Grouping uses the shared Card, not a new component. Keep the Checkbox for "Send LTC" unless a Switch fits in the card header with no new control (both are shared library controls; the Audio pane already uses a Checkbox).
- Keep the uppercase section heading (matches the other Audio pane headings).
- No behaviour change; ST6a MIDI clock follow will later join the "Follow" card. Do not add a second Sync section.
- MTC leader stays hidden until 3587cc.
