# FIX-3D-UI-review

Agent: Claude
Result: done
Release: 1.8.4b

## What changed
- H1: `probeOverlayFiles` (src/main/overlays.ts) now returns `problems: string[]` (FBX refusal; `ImportError` text from `stageOverlayModel`'s new `onRefused` callback; a protected file's real name is replaced by its sealed display name). `store/layers.addLayerFiles` pushes each into the notification store and opens the notification centre, so Media > Add 3D model / Layers add never fails silently. Layers failed-file copy no longer says "picture or video" (now "Couldn't add X as a layer").
- M1: Notice under the inspector viewport: "This view is the working view. The main preview and export don't draw 3D layers yet." (2150a12c has not landed; remove the notice there.)
- M2: harness adds empty / broken-scene / locked 3D layers with shots; FBX refusal asserted on the main-side result.
- M3: shots with the 3D lights and 3D model sections scrolled into view (Mirage, Light, High contrast).

## Evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/library-model3d.test.ts`: 3 pass, 0 fail.
- qaUi/shortcut/automation/uiSecurity gate: 113 pass, 0 fail.
- `npm run build` then harness `planning/app/checks/3d-ui.mjs 1366x768`: ALL PASS (8 checks).
- Shots: `planning/app/shots/3d-ui-{empty,error,locked,fbx-refuse}-mirage-1366x768.png`, `3d-ui-{lights,model}-{mirage,light,hc}-1366x768.png`, plus the 7 theme shots re-shot.

## Deviations / not done
- The picker is a native dialog and `window.api` is frozen, so the harness asserts the IPC result (`problems`), not the on-screen notification text; the fbx-refuse shot therefore does not show the notification centre. The renderer step (toast + open centre) is not asserted by a test.
- Protected-import refusal: code path only (name replaced by sealed display name); no shot, no test.
- Lights/Model shots are scrolled by the harness's evidence layout (page shifts); L1 help page and L2 scales stay with `3D-help-tutorials`.
- Queue file `2150b20b-UIREVIEW-3D-UI-fix` not written: CODEX-TASK.md does not state a manager-stop rule either way and CURRENT-RULES requires follow-ups, but I wrote no queue file (agent could not confirm the numbering); manager to queue the re-review.
