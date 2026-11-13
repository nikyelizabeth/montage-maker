# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-DAW-G2-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-G2
Owns: src/renderer (music plugin dialog / mixer), planning/app/checks/daw-g2-outputs.mjs, docs/help/music, planning/reports/FIX-DAW-G2-review.md, planning/queue (one review file only)
Must-not-touch: native/, src/main, project format, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the findings of planning/reports/UIREVIEW-DAW-G2.md (verdict FAIL, 2 medium) in the Music Studio "Plugins on <track>" dialog Outputs section and the linked mixer channel. Review-loop cap: this is the ONLY fix round; after it, review `35791b-UIREVIEW-DAW-G2-fix` follows (write that file at the end: Status: queued, Model: opus, Agents: claude-opus, Lane: A, Depends: FIX-DAW-G2-review, Owns: planning/reports/UIREVIEW-DAW-G2-fix.md + planning/reports/fidelity review images; same template as 35791). Remaining differences after that go to queue-hold (visual polish), not another fix round.

## Platform fit
- Reuses: shared Button (link variant), Checkbox, Section, Notice, tokens; existing mixer scroll/selection of a strip.
- Registers: nothing new (no new command unless "Show in mixer" already maps to an existing mixer command; if a command is added, register it in src/shared/commands.ts so it appears in Ctrl K).
- Specialised: none. New shared pattern: no.

## Checkpoints
1. (medium, review #1) Linked channel discoverable: the hint "Mixer channel: Lead Output 2" gets a small "Show in mixer" link (shared Button, link variant) that scrolls the docked mixer to that strip and highlights/selects it (same selection look as clicking a strip); keyboard reachable. Do not auto-open other panels. Done when: harness step clicks it and asserts the "Lead Output 2" strip is inside the mixer viewport; shot `daw-g2-outputs-mixer-<theme>-1366x768.png` (all 7 themes) shows the strip in view; Read the mirage + light shots yourself.
2. (medium, review #2) Instrument name readable in the slot header: move "10.0 ms · 480 samples" onto the stats line (CPU / peak / MB / underruns) or give the name priority (ellipsis only when the name itself is too long; full name in `title`). No new CSS colours/sizes (tokens only). Done when: the 1366x768 dialog shot shows the full "MirageStubMultiOut" next to the badge, Editor/···/Remove still on the row; check the same row in the E3b/E4a dialog states is not broken (re-read one E3b-style shot); Read the image.
3. (low, #5) Suppress the "turned on N outputs; … silent" notice while the slot is restarting / before the host reports its bus count again after a change. Done when: a small renderer unit test (pure helper) shows the notice is hidden for status restarting and shown for a real stale/silent state; existing plugin dialog tests pass.
4. (low, #4) Disabled-checked "Output 1 (this track)" readable in Light: use the shared disabled-checked token so the tick stays visible. Done when: Light + HC shots Read and the tick is visible.
5. (low, #3) If the host reports output bus names, show "Output 2 · <name>"; otherwise unchanged. Skip with a report note if the protocol has no bus names (do not change native/ or the protocol in this task).
6. Evidence: extend planning/app/checks/daw-g2-outputs.mjs with a focus shot (Tab to the Output 2 checkbox, focus ring visible) and a 1440x900 shot; run `npm run harness:outputs` (all 7 themes); update docs/help/music/multi-output-instruments.md (+ image via `npm run help:shot`) if the dialog looks different. Done when: harness all pass with real output quoted; difference table (element | review | app | fixed/MISSING-with-reason) in planning/reports/FIX-DAW-G2-review.md after Reading the new images.
7. Checks: `npm run typecheck`, the plugin dialog / instrumentOutputs tests, `npm run ui:inventory`, docs:map; full `npm test` + `npm run build` before the last commit (CSS/token rule). Commit, write 35791b review file, set Status: done.

## Manager decisions (already made by the reviewer)
- Outputs section stays in the Instrument group (Secondary tier); one output per row stays.
- "Show in mixer" is a link next to the hint, not auto-scroll on tick (less surprising; the user chooses).
- No change to native/ or the protocol in this task; bus names only if already reported.
- The transient "silent" notice is hidden while restarting rather than delayed by a timer.
