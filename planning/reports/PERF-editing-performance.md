Task: PERF-editing-performance · Result: partial

Changes:
- `src/shared/montage/edit.ts`: `locate` uses a scene-id index (`sceneIndexOf`, WeakMap per scenes array, hits re-checked). Profile showed `locate` per selected clip scanning all scenes through Immer proxies.
- `test/locate.test.ts` (new): locate stays correct after remove / reverse / append.
- `docs/spec/2026-11-04-editing-performance-targets.md` (new): targets, machine, before/after.
- Not committed (planning/ is gitignored): `planning/app/checks/perf-edit-run.mjs`, `lib/heavy.mjs`, `perf-prof.mjs`, `perf-probe.mjs`, `perf-dbg.mjs`; release note in `planning/queue/3098-prep-1.6.3.md`.

Commits: 2636b5d Performance: editing latency measurements and fixes

Checks: typecheck clean. locate + ripple tests 9/9. Full `npm test`: 1752 tests, 1751 pass, 0 fail, 1 skipped. `npm run build` OK.

Machine: Intel i9-10900K (20 threads), 32 GB, Windows 11, 5120x1440 window; 12 tm test videos declared 1920x1080, Preview proxies 540p.
Numbers (before -> after):
- Scrub-to-frame, Full: p50 96 -> 104 ms, p95 155-208 -> 166 ms (target <= 100: MISSED).
- Playback 10 s Full and Auto: 0 dropped frames both (met).
- Edit step, all 1,200 clips selected (nudge, stand-in for drag-trim): 81 -> 72 ms (12 -> 14 /s; target >= 30 /s: MISSED, worst case).
- Undo / redo: 103 / 101 -> 114 / 101 ms (met).
- Keyframe drag: not measured.

Deviations / open questions:
- Real-pointer drag-trim and keyframe drag not measured (scripted pointer could not be aimed at a canvas clip edge); edit latency measured via keyboard on all clips.
- Scrub miss is video seek/decode wait for 12 elements, not drawing; fix changes preview behaviour, left for its own task. Target not lowered.
- Only one hotspot fixed, ~10% gain.

In-app checks: perf-edit-run.mjs before/after in the real app; planning/app/shots/perf-before.json, perf-after.json (+ .png).

Manual checks needed: drag a clip edge and a keyframe on a big project by hand; scrubbing feel with many panels.
