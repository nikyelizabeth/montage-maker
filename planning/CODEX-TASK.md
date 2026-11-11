## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this task's commit) FIX-seamless-handoff-review
Done: 1, 2, 3, 4, 5 (report planning/reports/FIX-seamless-handoff-review.md), review 3495a21b queued
Next action: none in this task; independent review 3495a21b-UIREVIEW-FIX-seamless-handoff-review runs next.
Failing: none (full npm test 3615/3610 pass/0 fail/5 skip; harness after --paths 15/15, 1440x900/light/hc 12/12)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-seamless-handoff-review
Release: next private build (owner bug report 2026-11-10 19:20, dev-5)
Lane: A
Overlap-ok: yes
Size: medium
Depends: UIREVIEW-FIX-seamless-picker-to-keypad-handoff
Owns: src/main/pickerRole.ts, src/main (profile-process window creation/show ordering + splash hand-off only), src/main/ipcGuard.ts (window helpers only), src/main/pickerPage.ts, LockScreen.tsx + login CSS (pad entrance animation + shared login look only), src/main/splashHtml.ts, picker renderer components/CSS (shared login look), planning/app/checks/ (harness checks), tests, planning/reports
Must-not-touch: process-per-profile isolation (picker and each profile stay separate processes), unlock/PIN/key logic, encryption, profile storage, hidden-profile rules, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix every high/medium difference from planning/reports/UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md (verdict FAIL) so the picker -> "Openingâ€¦" -> keypad swap reads as ONE screen: at the swap only the keypad fades in; brand, avatar, name, fonts, footer and background stay put.

Differences to fix (measured on 1100x700 shots seamless-handoff-after-0b-handover.png vs -1-keypad.png):
1. Brand lockup grows ~45 % at the swap (hand-over mark â‰ˆ30 px, xâ‰ˆ449-653; keypad mark â‰ˆ44 px, xâ‰ˆ430-667). medium
2. Avatar jumps ~17 px (centre yâ‰ˆ138 -> â‰ˆ155). medium
3. Name moves ~13 px (yâ‰ˆ188 -> â‰ˆ201), changes font/weight and gains the lock icon. medium
4. Picker + hand-over pages render in the system font, keypad in the app font (wordmark, captions, footer). medium
5. Background tint shifts: hand-over blue-violet/grey field, keypad magenta/red-tinted field. medium
6. Picker page's stacked wordmark uses a heavy + thin system font with a wide line gap (board: one geometric face, tight). medium (same root as 4)
7. Themes: picker sets themeSource from the theme's light/dark base and its page has only dark + light palettes, so High contrast / Pink / Hardware / Gray / Studio likely show a Mirage-dark picker then a skinned keypad. No non-Mirage evidence exists. medium
8. Error path (profile cannot start -> message on the tile page, picker stays) and the way back (Choose another profile / Switch user -> picker in place) have no harness evidence. medium
Low (fix if cheap): footer 7 px shift + "Theme" item missing on the hand-over page; selected tile border violet vs board pink.

## Checkpoints
1. Shared look: hand-over page uses the keypad's lockup size/position, avatar centre, name position/weight/lock icon, font and footer from the same CSS source as the lock screen (owner addition 2: one shared component/CSS, no duplicate styles). Done when: at 1100x700 and 1440x900 the lockup, avatar centre and name differ by â‰¤ 2 px between hand-over and keypad shots (measure in the harness via element rects, not by eye).
2. Background + font: picker and hand-over page background matches the keypad's within a small colour tolerance; app font everywhere. Done when: fix-seamless-handoff.mjs asserts the background colour tolerance (sample several points) and the computed font-family of the name equals the keypad's; PASS.
3. Themes: picker/hand-over follow the same skin the keypad shows (or both use the same neutral pre-unlock skin; pick the safest, record "Codex decision"). Done when: picker, hand-over and keypad shots exist in Mirage, Light and High contrast and the tolerance check passes in each.
4. Evidence for the error path (forced start failure -> notice on the tiles, picker window stays) and the way back (Choose another profile -> picker window at the profile window's rect, no gap). Done when: the harness has both cases with shots + window samples, PASS.
5. Re-run `node planning/app/checks/fix-seamless-handoff.mjs after` (all checks PASS), Read the board PNG and every new shot, and write the difference table (element | board | app | fixed/MISSING-with-reason) in planning/reports/FIX-seamless-handoff-review.md. typecheck, relevant tests, full npm test + build before the last commit (CSS rule 2026-11-10 00:50).

## Then
Queue the independent review `planning/queue/3495a21b-UIREVIEW-FIX-seamless-handoff-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the ONE fix round â€” any further differences go to queue-hold (visual polish), not another fix task.

## Manager decisions (already made, do not re-open)
- Separate processes stay; placement is numbers only over the one-shot hand-off pipe; the picker hides only after the profile says "shown" (from the parent task).
- Window mechanics already pass (0 gap samples, Â±0 px rect, 66 ms overlap, one AppUserModelId): do not redesign them; this round is about content and evidence.
- Keypad stays hidden until a profile is clicked (owner design); PIN keypad stays; no Private Browsing before unlock; hidden profiles never shown.
- Reviewer decision: the 17 px avatar jump is medium, not low (focal element moves at the swap).
