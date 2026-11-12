## STATE (updated 2026-11-12T13:55 by claude-opus)
Last commit: 70371d35 UIREVIEW-DAW-E6b verdict FAIL (this task's commit follows)
Done: cp1, cp2, cp4 (cp3 optional skipped: needs main/native)
Next action: none; task done (report planning/reports/FIX-DAW-E6b-review.md)
Failing: none
Files in progress (uncommitted): none of this task's

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E6b-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E6b
Owns: src/renderer (PluginBrowser hosting controls: src/renderer/src/components/music/PluginBrowser.tsx, the DAW-E6b block in src/renderer/src/styles.css), test/, docs/help (music/plugins.md + its plugins-hosting images), planning/app/checks/daw-e6b-hosting.mjs
Must-not-touch: native/, src/main, src/shared/plugins/hostGroups.ts (semantics unchanged), planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the UIREVIEW-DAW-E6b findings (planning/reports/UIREVIEW-DAW-E6b.md). UI text/layout only; hosting behaviour does not change.

## Checkpoints
1. **Medium â€” Run alone switch contradicts the crash note.** Today the "Hosting" line shows the "Run alone" switch Off next to "Runs alone after 1 crash Â· Forget". Make the two states read as different things: caption the switch "Always run alone" (user choice) and reword the note to "Isolated automatically after 1 crash" (and "... after N crashes / a hang / quarantine" per historyText), keeping Forget with its tooltip. Same wording change for the list note ALONE_TEXT.history ("Isolated after a crash") so list and details agree; update help docs/help/music/plugins.md wording to match.
   Done when: the selected-plugin line and the list note show the new texts (harness check asserts them), and the switch state alone never claims the opposite of what the note says.
2. **Low â€” "Hosting" dt not baseline-aligned.** Align the "Hosting" dt text with "Always run alone" (like Vendor..File rows), using spacing tokens only.
   Done when: in the harness, |dt text centre âˆ’ switch label centre| <= 1 px at 1366x768 and 150 %.
3. Optional (low, only if cheap): slot dialog crash card for a shared-host crash may add the short reason "Will run alone" after "Bypassed after a crash". Skip if it needs main/native changes.
4. Re-shoot with `npm run harness:hosting` (all 7 themes + crash shots) and `node planning/app/checks/uireview-daw-e6b.mjs --size=1366x768 --dpr=1.5`; Read the new shots AND the previous ones (daw-e6b-hosting-mirage, uireview-daw-e6b-alone-1366x768-150) and compare in the report; refresh docs/help/music/images/plugins-hosting*.png via `npm run help:shot`.
   Done when: harness passes, both images Read and compared in planning/reports/FIX-DAW-E6b-review.md, typecheck + the PluginBrowser/pluginHostingPanel tests pass.

Review-loop cap: no second UIREVIEW round; remaining lows go to queue-hold.

## Manager decisions
- Reviewer decision: keep the switch meaning "user's explicit choice" (stored in `alone`), do not bind it to the effective state; disambiguate by wording (safest: no semantics/storage change).
- Low items 3â€“5 of the review are not blockers; item 5 (empty list band) and the pre-existing summary sentence are out of scope.
