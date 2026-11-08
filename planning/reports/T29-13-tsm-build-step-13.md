Task: T29-13-tsm-build-step-13 · Result: done

Changes:
- `src/renderer/src/components/TransportBar.tsx` (new): Play/Pause, Stop, Prev/Next frame, Slower / Normal (1x) / Faster, speed readout; under 560 px of toolbar width the speed buttons become one speed list. Takes any target with `toggle/stop/step/setRate`, so the detached Timeline (remote engine, commands) uses the same component. No Reverse control (C2 decision).
- `src/shared/transport.ts`: pure `rateLabel`, `rateButtons`.
- `PreviewPlayer.tsx`: its three transport buttons replaced by `TransportBar`; keyboard shortcuts unchanged.
- `TimelineView.tsx`: `TransportBar` at the start of the Timeline toolbar (docked and detached).
- `styles.css`: `.transport-bar` styles.
- `test/transport.test.ts`: test for labels/button states/stepping to the ends.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build").

Commits: 568ad5e TSM: plan task 13: TransportBar in Preview and Timeline toolbars (C3)

Checks: `npm run typecheck` clean. `test/transport.test.ts`: 8 pass, 0 fail. Full `npm test`/`npm run build` not run (task 13 is not the last task of its stage; C7 is).

Deviations / open questions:
- Plan numbering: "task 13" = C3 in section 5 (matches the commit log and CHECKLIST).
- Narrow variant triggers on the parent toolbar width (560 px), a guess to be tuned in C7.
- Space/comma/full-stop shortcuts live in `PreviewPlayer`, so they work only where the preview is mounted (unchanged behaviour).

In-app checks: none run (not attempted in this unattended run; visual behaviour is not claimed).

Manual checks needed: docked and detached Timeline toolbars show the bar and drive the same clock; Slower/Faster/1x and the readout update; narrow detached window shows the speed list and stays usable; Stop returns to 0 at 1x; toolbar wrapping looks right in the dark theme.
