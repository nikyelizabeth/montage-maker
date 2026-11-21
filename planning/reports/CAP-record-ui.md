# CAP-record-ui report
Agent: Claude
Result: partial (code complete; harness shots and real-device run not done)

## What
cp3: the renderer side of screen recording, dark behind the dev capture flag (`devCaptureFlag`); every `capture:*` call rejects while off and the panel renders nothing.
- `src/preload/index.ts`: `api.capture` bridge (state/start/chunk/pause/resume/stop/recoverable/library/discard); bytes and ids only.
- `src/main/index.ts`: `session.defaultSession.setDisplayMediaRequestHandler` grants a one-shot screen, only the id the person just chose in the main-process dialog and only with the flag on; anything else is refused.
- `src/renderer/src/components/CaptureRecordPanel.tsx` (mounted under the camera preview in Settings): Record screen button, visible indicator with Pause and Stop while recording, Library list of finished captures, recovery notice for interrupted ones, explicit Discard.
- `docs/help/capture/recording-ui.md` (truthful: off by default), `recording-core.md` updated, `docs/MAP.md` regenerated.

## Tests (real output)
- `npm run typecheck`: pass.
- `npm run lint:boundaries`: pass (existing warnings only).
- `npm test`: tests 6518, pass 6506, fail 1: `every planning/app/checks/*.mjs has a // check: registry tag` — `untagged check files: doc-workspace-open-recover.mjs`. That file is untracked in git (another session's); not touched here.
- `npm run build`: pass.
- No new unit test for the panel (React + MediaRecorder); main-side IPC is covered by `test/capture-record-ipc.test.ts` (8/8 at cp2).

## Not done
- Harness screenshots and a real-device recording run: need an owner-attended session (OWNER-PRESENT not dated today). The panel is untested in a real window; MediaRecorder `video/webm` and the display-media grant are unproven on hardware.
- Placement under Settings > Cameras is a pragmatic home while dark; a registry command / studio entry should come with the owner-approved flag-on step.

## Deviations / decisions
- Chose a one-shot grant on the default session over a persistent permission (safest).
- Chose the Settings camera panel as the mount point to avoid new navigation while the feature is dark.
