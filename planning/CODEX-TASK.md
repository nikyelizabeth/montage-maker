## STATE (updated 2026-11-07 by Claude)
Last commit: (cp1 commit below)
Done: cp1 (sectionToGraph/sectionRefs use compToClips for a track with a comp; test/compGraph.test.ts 3 pass; a comp REPLACES the track's own clips on that track, decision recorded)
Next action: cp2 native test through the service (comped section from WAV sources, offline render hash equals real-time capture), then cp3 harness, cp4 gate (label stays until cp2/cp3 pass; musicAudioLimitations 'Take comping' still refuses render).
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty: planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, planning/queue/3435h5b-UX-ui-qa-gate-b.md deleted, Testing/)

# 3436e DAW-CARRY-3e: comp playback and render wiring in the app, then the gate

Status: ready
Model: sonnet
Id: 3436e
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: 3436d
Owns: src/shared/music/** (comp to graph adapter only), src/shared/audioGraph.ts, the music playback/export graph builder (find by grep for buildGraphDescription callers), the take lanes panel label from 3436c cp5, test/*.test.ts for these, docs/help (take lanes page), planning/reports/3436e.md
Must-not-touch: src/shared/montage/**, stable paths, watcher/release scripts, PAUSE, native audio callback code

## Goal
3436d proved the engine side: `compToClips` maps a comp to overlapping audio clips and the real-time engine, the offline render and an analytic reference agree to the sample (rt_test `testCompCrossfade`, hash stable, no callback allocation). Wire it into the app and decide the gate.

## Manager decisions (already made)
- No new native path: the comp is ordinary clips (see planning/reports/3436d.md design note).
- Protected takes keep using the existing streamed clip handle path only.
- The "comp playback not available" label is removed only if cp3 passes with real output.

## Checkpoints
- cp1: the music playback graph builder and the music export/offline render use `compToClips` for a track that has a comp (takes' sources loaded as handles; a track with no comp is unchanged and byte-equal). Done when: a unit test shows the section graph with a comp contains the compToClips clips and an uncomped section graph JSON is unchanged.
- cp2: engine-level proof through the real service: a native test (`npm run test:native`) plays and renders a comped section from WAV sources via the service and the offline render hash equals the real-time capture. Done when: the test passes with output quoted.
- cp3: real save / reopen / play / render on an unprotected and a protected project (isolated TEMP data via planning/hw.ps1 check). Done when: harness log shows the playhead moving over a comped region and the rendered WAV matches the offline hash; screenshot of the take lanes panel with the label removed.
- cp4: gate: remove the 3436c label, update the help page "Take lanes and comping" with a real screenshot; if cp2/cp3 fail the label stays and the report says so. Done when: report states the decision with output.
- Final: full `npm test` + `npm run build` once; qa-engineer at the end of the DAW-CARRY-3 stage.
