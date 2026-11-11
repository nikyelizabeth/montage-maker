# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UX-export-several-versions
Release: 1.6.11
Lane: A
Size: medium
Depends: PERF-export-shared-compose-deliverables
Owns: src/shared/exportFormats.ts (ExportRequest.versions + target names), src/shared/jobs.ts (RenderBatch.versions), src/main/estimate.ts (SnapshotBatch.versions), src/main/jobs.ts (renderSnapshot, outputs/doneFiles/wipe index, onVersion, resume), src/shared/estimate.ts (per-version estimate rows), src/renderer/src/components/ExportSetup.tsx + ExportEstimate.tsx (versions picker in the goal list), docs/help (export page), test/exportVersions*.test.ts(x) (new), planning/app/checks/ (new check), planning/reports
Must-not-touch: export defaults, project format, encoder args, src/main/sharedOutputs.ts and render.ts shared-compose logic (3514nb, only call it), preview/export parity tests, protected-media rules

# Goal
3514nb built the engine: `renderBatch(..., { versions: [{ out, variant }], onVersion, onShared, freeMemMB })` makes extra versions of the same
single-scene picture (`DeliverableVariant`: main | scale {height} | vertical 9:16 crop) in ONE compose when the encoder is the CPU and the
memory guard allows (`shareFits`, 60 % of free memory), else one after another; each version file is `.part` -> validated (frame-exact)
-> renamed after the main file. Planner helpers: `groupDeliverables`, `sharedStrategy` (reason "N versions are made from one pass over the
panels." / low-memory one-after-another reason), `ExportStrategy` 'shared' labelled "Made together". Nothing can request versions yet.
This task lets the user ask for them from the Export window and runs them through the job system.

# Platform fit
- Reuses: Export window Normal/Advanced views, shared form controls/tokens, ExportEstimate strategy row + InfoTip.
- Registers: nothing new in the command registry (export options, not commands).
- Specialised: none. New shared pattern: no.
- Tests: unit tests for request -> batches -> outputs, estimate rows; in-app check for the picker + a real export.

# Checkpoints
1. Request + job plumbing: `ExportRequest.versions?: DeliverableVariant[]` (scope full, one batch, single-scene montage, no equal parts;
   otherwise hidden and refused with a plain reason); target names = main name + suffix (" (720p)", " (vertical)"), collision rules as
   today; `RenderBatch.versions: { out, variant, status }[]`; outputs/doneFiles/summary/wipe index (`updateWipeIndex addOutputs` per version
   in `onVersion`, like `onPart`) include versions; resume makes only unfinished versions (main done + versions pending: pass only the
   pending ones and skip the main file — add the smallest renderBatch option needed, keep its fallback path). Protected projects: versions
   live in the same protected output rules as the main file. Done when: test/exportVersions.test.ts covers snapshot targets, outputs,
   resume, refusal for multi-scene / parts.
2. Estimate: one row per version with `sharedStrategy` (free memory from the machine info), sizes from `variantSize`. Done when: estimate
   test shows shared vs low-memory reason.
3. UI: in the Export window goal list, a "Also make" group (checkboxes: Smaller 720p copy, Vertical 9:16 crop) shown only when allowed;
   follows docs/spec/ux-guidelines.md, no explanation paragraph (InfoTip only). Done when: in-app check (copy a fixture to %TEMP%, export
   main + 720p + vertical, all three files exist, play, sizes right, estimate shows "Made together"), shots at 1366x768 and 1440x900, all
   7 themes for the changed area, UI inventory line, help page section with harness images.
4. Full npm test + build before the last commit, MAP regenerated, report; then write the review file
   `3514nbb1-UIREVIEW-UX-export-several-versions.md` (template planning/templates/UIREVIEW-TEMPLATE.md) if not present.

# Manager decisions (made in 3514nb)
- Hardware encoders: versions run one after another (no NVENC session negotiation yet); CPU outputs share.
- Multi-scene montages and equal parts: no versions (refused with a plain reason, option hidden). A multi-scene version path (split after
  the joined scenes) is a later task only if users ask.
- Captioned version: not built (needs a captions source); keep the variant union open for it.
- Chapters are written into every version like the main file.
- Safest fallback stays one after another.
