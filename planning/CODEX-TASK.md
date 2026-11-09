## STATE (updated 2026-11-09 by claude-opus)
Last commit: b046447c FIX-UX-DAW-D16b-review: real-time bounce controls fixed (Claude)
Done: 1, 2, 3, 4, 5, 6, 7
Next action: none; re-review planning/queue/3452b1b-UIREVIEW-DAW-D16b-fix.md runs next.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/* files from other sessions left uncommitted)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-DAW-D16b-review
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-DAW-D16b
Owns: src/renderer (bounce controls: src/renderer/src/components/music/InstrumentFreeze.tsx and its styles), src/shared/commands.ts (+ src/shared/commandOrganisation.ts entries for the new commands), src/shared/music/realtimeBounce.ts (labels only), docs/help, test/, planning/app/checks/rt-bounce.mjs, planning/reports/FIX-UX-DAW-D16b-review.md
Must-not-touch: native/, src/main (job/capture logic), audio protocol, encryption/protected-media paths, planning/reports/fidelity/SIGNOFF.md, baselines not changed by this task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/realtimeBounce.test.ts test/uiReachability.test.ts (+ any new test); harness rt-bounce.mjs via planning/hw.ps1 check

# Goal
Fix the findings of planning/reports/UIREVIEW-DAW-D16b.md (verdict FAIL) for the real-time bounce controls in the Music Studio piano roll â€º More section. Never remove the Real-time mode or the forced-real-time behaviour; reorganize them.

## Platform fit
- Reuses: shared `Select`/`Button` (src/renderer/src/ui), command registry (src/shared/commands.ts), Jobs for progress.
- Registers: music.track.freeze, music.track.bounce, music.track.bounceCancel (names may follow the registry's existing music.* naming).
- Specialised: none. New shared pattern: none.

## Checkpoints
1. V1 + V2 (medium): short option labels "Offline" / "Real-time"; the explanation goes into the control's tooltip/title and the help page. Lower the tier: a compact Bounce mode control on the same row as Freeze track / Bounce to audio (no full-width row), forced state still disabled with the short hint naming the processor. Done when: re-shot recording + done shots at 1280x800 and 1366x768 are Read and the list is no wider than the two action buttons together, no sentence in the control.
2. V3 (medium): find the element showing "â€¦\Local\Temp\mm-rtb-ui-â€¦\rtb.montage." over the piano-roll grid in rt-bounce shots (hover card from the harness mouse, or an overflowing path label); fix the overflow if it is product UI, or move the harness mouse away if it is a hover card; re-shoot docs/help/music/images/instrument-bounce-realtime.png without it (`npm run help:shot`). Done when: the re-shot images show no overlay and no temp path, and the cause is stated in the report.
3. U1 (medium): register Freeze track, Bounce to audio and Cancel real-time bounce as registry commands (Ctrl K findable, organisation table/inventory updated, `npm run ui:inventory` if that is how the map is regenerated); buttons dispatch the commands; Cancel is available only while a real-time bounce runs; studio gating stays behind `musicStudio`. Done when: uiReachability (or a new test) proves the three ids exist with labels and availability, and Ctrl K in the harness finds "Cancel real-time bounce" while one runs.
4. U2 (medium): when a real-time bounce starts, focus moves to Cancel; when it ends, focus returns to the button that started it; Esc while Cancel has focus cancels. Done when: a harness keyboard step (Tab to Bounce to audio, Enter, check document.activeElement is Cancel, Enter cancels, no track added) passes.
5. V4/V5 (low): Freeze/Bounce use the shared `Button`; status text uses the standard gap/size of the row (tokens only). Optional U3: elapsed/total in the status text if cheap. Done when: shots Read, no raw `<button>` left in InstrumentFreeze.tsx.
6. Evidence (V8/U5): extend rt-bounce.mjs to shoot Mirage, light and high-contrast at 1366x768 (and one at 125 % if the harness supports it); a DOM/unit test for the forced hint text ("Real-time required by â€¦") since no real-time-only insert exists yet (do not add a fake insert to the product). Done when: every shot is Read and listed in the report with a difference table (element | review finding | app | fixed/MISSING-with-reason).
7. typecheck + the listed tests + full `npm test` and `npm run build` before the last commit; update the help page text for the new labels; report planning/reports/FIX-UX-DAW-D16b-review.md, CODEX-LOG line, Status done.

A new review `planning/queue/3452b1b-UIREVIEW-DAW-D16b-fix.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md) must follow this task: write it before setting Status done.

## Manager decisions (already made)
- Offline stays the default; Real-time is forced (control disabled, short hint naming the processor) only for real-time-only or hardware inserts (from DAW-D16b).
- Looping on refuses a real-time bounce with a message; user state is never changed silently (from DAW-D16b).
- Progress stays in Jobs; the pane shows only status + Cancel (from DAW-D16b).
- Reviewer: the Real-time mode is kept and visible, only made compact/lower tier (never hidden or removed for looks).
- Reviewer: pre-existing Freeze/Bounce registry gap is fixed here together with the new Cancel (same component).
