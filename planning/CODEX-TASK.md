## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) FIX-R12b-G4-VCA-macros-review cp1-3
Done: cp1, cp2, cp3, whole-task done-when
Next action: none (task done); manager moves queue-hold/3712c1bb UIREVIEW back to queue
Failing: none
Files in progress (uncommitted): none of mine (docs/MAP.md and other planning/ files were dirty on entry)

# Task
Status: done
Overlap-ok: yes (manager 2026-11-15: mixer files are lane A-owned; lane B unmerged diff only overlaps by glob)
Model: opus
Agents: claude-opus
Id: FIX-R12b-G4-VCA-macros-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-G4-VCA-macros
Owns: src/renderer/**/music/**/mixer*, planning/app/checks/mixer-vca*.mjs, planning/app/shots/mixer-vca-*, docs/help/music/mixer-vca.md, planning/reports/FIX-R12b-G4-VCA-macros-review.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/**; src/renderer/src/styles.css (put the fix in components/music/mixer.css)
Patent: none known
Tests: npm run typecheck; test/vca*.test.ts; full npm test + npm run build before the last commit (CSS change, manager rule 2026-11-10 00:50); harness planning/app/checks/mixer-vca.mjs (desktop mode)

# Goal
Fix the high/medium findings of planning/reports/UIREVIEW-R12b-G4-VCA-macros.md (read its difference table first). Board: planning/designs/concept/MixerV2.png; house style for strip â‹¯ panels = the existing `.mm-details-menu-panel > .mx-tools` popover (styles.css:883-884).

## Checkpoints
1. VCA settings panel gets a real popover surface (review #1, #3). Root cause: mixerVca.tsx DetailsMenu body is `.mx-vca-tools`, but the panel surface rules (background `--surface-mixer`, 1px `--border`, radius 6px, fixed pixel width) only target `.mx-tools`. Give `.mm-details-menu-panel > .mx-vca-tools` (and the in-tree docked case `.mixer.docked .mx-vca-menu[open] .mx-vca-tools`) the same surface, a pixel width (about 220px) and text-align left, inside mixer.css using tokens. The panel must stay inside the work area (taskbar-safe rule) and must not spill past the mixer edge; "Controlled by" select at panel width. Fold to faders and its disabled reason sit on their own row. Done when the menu shots in all 7 themes x 1366x768 + 1440x900 show an opaque panel with no text over strip controls, and you Read mirage, light, hc, pink at both sizes and list them in the report.
2. VCA strip reachable at 1366x768 (review #2). With the Activity panel open, the docked mixer cuts off the VCA dB, M/S, Spill and â‹¯ (and the track strips' dB/Read/M/S). Make the docked strips fit: the fader shrinks to the free height (min about 60px) so the bottom controls stay visible, or the strip area scrolls vertically with the controls kept visible. Keep the 1440x900 layout. Done when strip-*-1366x768 shots (Activity open, as the harness does) show VCA dB, M, S, Spill, â‹¯ fully, read in mirage + hc.
3. Evidence + keyboard (review #4, #5). Make the harness actually open the panel in every theme (light 1366 caught only the tooltip: wait for `[data-testid=mixer-vca-menu][open]` / the portaled panel before the shot). Add a keyboard walk to mixer-vca.mjs: Tab reaches VCA fader, M, S, Spill, â‹¯ in order with a visible focus ring; ArrowUp/Down moves the VCA fader; Enter on â‹¯ opens the panel, Esc closes it and returns focus to â‹¯; Esc ends Spill. Done when the check prints pass for each step (quote the output) at both sizes.

## Done when (whole task)
Re-shoot, Read the board and the new app shots yourself, and put a difference table (element | board | app | fixed/remaining) in the report. Typecheck + test/vca*.test.ts + full npm test + build are green (quote the counts).

## Follow-up review
A new review `planning/queue/3712c1b-UIREVIEW-R12b-G4-VCA-macros-fix.md` is already queued (same structure as the parent UIREVIEW). Per the review cap, it is the last round; leftover polish goes to queue-hold.

## Manager decisions (reviewer)
- The panel fix goes in components/music/mixer.css (Owned), not styles.css.
- The VCA strip stays where it is (dashed control strip before Master): the board's bottom VCA row is a recorded Flexible deviation, not a finding.
- dB readout wrap and the HC â‹¯ border stay in 3712ca cp3 (not this task).
- "Flip" stays "Fold to faders"; Spill is a view filter only.
