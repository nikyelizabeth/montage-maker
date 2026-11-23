## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (3D-assets-export subject)
Done: CP1 licence/FBX refuse, CP2 parsers+extrude+blur+handoff (pure modules), CP3 typecheck+tests+MAP
Next action: none here; main-process wiring is queued as 2150a12b-3D-assets-export-b-render-feed.md
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: 3D-assets-export
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: 3D-scene-render
Owns: src/shared/scene3d/import/ (glTF/GLB + OBJ+MTL parsers, limits, README); src/main/ (import staging hooks via existing media/projectFile only â€” no new crypto); src/shared/scene3d/extrude.ts (+ related); src/shared/scene3d/motionBlur.ts; src/main/render.ts / encoder feed hooks only as needed for 3D pre-render pass; src/shared/scene3d/trackingHandoff.ts (consumer JSON schema); test/scene3d-import*.test.ts test/scene3d-export*.test.ts test/scene3d-extrude*.test.ts; docs/DEPENDENCIES.md if any permissive parser dep; docs/MAP.md if regenerated; planning/reports/3D-assets-export.md
Must-not-touch: viewport/inspector UI (3D-UI); node/expr UI packages; docs/help (lane B); docs/automation/exposed-commands.json; FBX SDK; network downloaders; OBS/libobs; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scene3d-import*.test.ts test/scene3d-export*.test.ts test/scene3d-extrude*.test.ts (+ related); fixtures: sample glTF/OBJ bounded, rejected oversize/URI escape, extrusion/motion-blur frames, preview/export parity tolerances, tracking JSON import, FBX refuse message; full npm test + build before final if stage-end/CSS
Patent: none known â€” re-check at activation

# Goal
Ship **model import + extrusion + motion blur + timeline/export integration + tracking hand-off consumer**. Fold old 4998h/i/j/k/l/q. Own or MIT/BSD/Apache parsers only; FBX stays deferred with honest UI copy; Draco/meshopt only if licence-clean and bounded else â€œcompressed model not supportedâ€.

# Acceptance
- glTF 2.0 / GLB + OBJ+MTL import into project media (protected like any asset); no external URI fetch without user opt-in; no execute-of-file-content.
- Text/shape extrusion for supported layers; motion blur with documented samples/tolerances.
- Offline/preview: same scene evaluation; frames feed existing FFmpeg path (no second encoder).
- Jobs/cancel/lock: mid-render cancel leaves project unchanged; caches cleared.
- Tracking hand-off: versioned JSON camera path (+ optional points) **import** only; no fake tracker UI; note producer stays 1.8.18.
- DEPENDENCIES.md updated if any new permissive dep; GPL/AGPL refused.

# Done when
Targeted tests + typecheck green; import/export/extrude/blur/handoff ledger gaps closed.

# Checkpoints
1. Licence-check parser candidates; confirm FBX refuse path. Done when DEPENDENCIES plan written.
2. Implement parsers + extrude + blur + export feed + hand-off schema. Done when fixtures pass.
3. Typecheck + targeted tests; MAP; commit.

# Manager rules (1.8.4b 3D + node + expressions)
- Additive project fields only; protected plaintext forbidden; no GPL/AGPL; glTF/OBJ permissive only; no OBS/libobs; no network without opt-in.
- RT audio never waits; nothing in exposed-commands.json; decoy unchanged.
- PREP asks manager for runner version; R Depends PREP + R-release-1.8.4.

# Manager decisions
- Merge 4998hâ€“l + 4998q; FBX never silently attempted; tracking is consumer-only.

## Manager notes
- 3D-scene-render-b left CP4 (GPU) gated; build on the CPU/software path and keep GPU-only parts behind the same gate. Shared ui components; run test/ui/qaUi.test.ts before finishing.
