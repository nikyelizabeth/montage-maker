## STATE (updated 2026-11-09 by claude-opus)
Last commit: 9e489a79 FIX-UX-DAW-D16b-review2: piano-roll More popover placed with the shared usePopoverPlace … (Claude)
Output: 9e489a79
Done: N1, N2, N3, N4 (decision: no change), N6, checkpoint 5 (tests, build, harness 51/51, report, re-review 3452b1d queued)
Next action: none; task done, re-review 3452b1d-UIREVIEW-DAW-D16b-review2 queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-DAW-D16b-review2
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-DAW-D16b-fix
Owns: src/renderer (bounce controls: src/renderer/src/components/music/InstrumentFreeze.tsx and its styles; piano-roll More popover: src/renderer/src/components/music/PianoRoll.tsx `.piano-more` and pianoRoll.css), src/shared/commands.ts (+ src/shared/commandOrganisation.ts entries for the new commands), src/shared/music/realtimeBounce.ts (labels only), docs/help, test/, planning/app/checks/rt-bounce.mjs, planning/reports/FIX-UX-DAW-D16b-review2.md
Must-not-touch: native/, src/main (job/capture logic), audio protocol, encryption/protected-media paths, planning/reports/fidelity/SIGNOFF.md, baselines not changed by this task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/instrumentFreezeUi.test.ts test/realtimeBounce.test.ts test/uiReachability.test.ts (+ any new test); harness rt-bounce.mjs via planning/hw.ps1 check

# Goal
Fix the findings of planning/reports/UIREVIEW-DAW-D16b-fix.md (verdict FAIL, 1 medium, 6 low) in the Music Studio piano roll â€º More popover. The bounce controls themselves passed; do not rework them beyond N3/N6.

## Platform fit
- Reuses: the shared popover/menu placement used by other toolbar "More" popovers (find it in src/renderer/src/ui or the design-system docs; do not add a one-off), shared `Button`/`Select`, `instrumentBounce` store.
- Registers: nothing new.
- Specialised: none. New shared pattern: none (if no shared top-layer popover exists, stop and write a follow-up for the library instead of a one-off).

## Checkpoints
1. N1 (medium): the More popover (`<details class="piano-more">`, PianoRoll.tsx:155) is fully visible at 1366x768 and 125 %: render its body above the lower panel's scroll area (top layer / shared popover placement), kept inside the work area (taskbar-safe rule), flipping up or limiting its height with its own scroll only when the window is too small. Done when: rt-bounce.mjs shoots idle + recording at 1366x768 (Mirage, light, HC) and 125 % with the popover opened WITHOUT scrolling the lower panel, a harness check asserts the popover's bounding box is inside the window, and you Read every image: no clipped row (Find instrument/Instrument, Freeze/Bounce/Mode, Sampler, Transform/Scale/Delete MIDI clip all visible).
2. N2 (low): the Sampler disclosure starts its own row (not on the Freeze/Bounce/Mode row), so starting a bounce causes no row jump for it. Done when: idle and recording shots are Read and Sampler is on its own row in both.
3. N3 (low): the "Mode" label uses the disabled text colour while its list is disabled (tokens only). N4 (low): check the high-contrast disabled text token for buttons; raise it only if the HC theme's own contrast rule requires it (record the decision). Done when: recording shots in all three themes are Read.
4. N6 (low): the status + Cancel row survives a remount of InstrumentFreeze during a real-time bounce (read busy/realtime from the `instrumentBounce` store instead of only local state). Done when: a test or harness step switches clip/track and back during a real-time bounce and Cancel is shown and works; no track added after cancel.
5. typecheck + the listed tests; full `npm test` and `npm run build` before the last commit; update the help image if it changes (`npm run help:shot`); report planning/reports/FIX-UX-DAW-D16b-review2.md with a difference table (element | review finding | app | fixed/MISSING-with-reason), CODEX-LOG line, Status done.

A new review `planning/queue/3452b1d-UIREVIEW-DAW-D16b-review2.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md) must follow this task: write it before setting Status done.

## Manager decisions (already made)
- Offline stays the default; Real-time is forced (list disabled, short hint "Real-time required by <processor>") only for real-time-only or hardware inserts (DAW-D16b).
- Progress stays in Jobs; the pane shows status (with elapsed time) + Cancel only (DAW-D16b).
- Real-time mode stays visible, only compact/lower tier; never hidden or removed for looks.
- Command ids stay `music.freezeTrack` / `music.bounceTrack` / `music.cancelBounce`; Cancel stays listed in Ctrl K, disabled unless a real-time bounce runs (FIX-UX-DAW-D16b-review).
- Reviewer (UIREVIEW-DAW-D16b-fix): the More popover clipping is pre-existing but rated medium because it hides the reviewed controls at 1366x768; fix it with the shared popover placement, not by shrinking the bounce row. Esc cancelling only while Cancel is focused is accepted (N5). The "Edit" category of the commands is consistent with `piano.*` (N7, no change).
