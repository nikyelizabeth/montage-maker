# Task

Status: queued
Model: opus
Agents: claude,cursor
Id: 3D-assets-export-b
Release: 1.8.4b
Lane: A
Size: medium
Overlap-ok: yes
Depends: 3D-assets-export
Owns: src/main/render.ts (3D pre-render feed hook only); src/main/ import staging hook via existing media/projectFile (no new crypto); src/shared/scene3d/import/ (PNG/JPEG decodeImage adapter only if a permissive decoder is already in node_modules/sharp path in main); test/scene3d-export*.test.ts; docs/MAP.md; planning/reports/3D-assets-export-b.md
Must-not-touch: viewport/inspector UI (3D-UI); docs/automation/exposed-commands.json; FBX; network downloaders; OBS/libobs; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scene3d-import.test.ts test/scene3d-export.test.ts test/scene3d-extrude.test.ts; export parity test for a 3D layer with motion blur; cancel test

# Goal
Finish what 3D-assets-export left: wire the existing pure functions into the main process, nothing else.
1. Import staging: user-chosen .glb/.gltf/.obj goes through `importModel` in main; bytes read only via the existing media-access path (protected projects stay encrypted, never plaintext on disk or in the shared cache); `resolveResource` serves only sibling files the user selected; result stored as project media + `Layer.threeD` scene; notes shown to the user.
2. Export feed: for a layer with `threeD`, the export frame pass calls `renderMotionBlur` (or `renderCpu` when blur off) per output frame and feeds the RGBA frame into the existing FFmpeg compositor path (no second encoder); preview uses the same function. Mid-render cancel returns null and leaves the project untouched.
3. Texture decode: `decodeImage` adapter for PNG/JPEG in main (sharp is already shipped) with the `IMPORT_LIMITS.maxImageBytes` and `maxTextureDim` limits.

# Checkpoints
1. Import staging hook + test with a protected-project fixture (no plaintext written). Done when test passes.
2. Export feed + parity test (preview frame == export frame bytes) + cancel test. Done when green.
3. decodeImage adapter + limits test; typecheck; docs:map; commit.

# Manager decisions
- Pure modules already landed in 3D-assets-export; this task is integration only. No new dependency, no new IPC channel unless an existing import command cannot carry it (then register it held, not exposed).
