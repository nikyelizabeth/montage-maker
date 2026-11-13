# Task

Status: proposed
Model: sonnet
Id: CE-slowmo-conform
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: src/shared/montage (speed.ts, conform.ts new), src/main/render.ts (retime only), src/renderer/src/components/ClipInspector.tsx, test/, docs/help
Must-not-touch: export defaults, native/
Tests: npm run typecheck; test/speed.test.ts; test/conform.test.ts (new); preview vs export compare; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Slow-motion conform: a 60/120/240 fps clip placed in a lower-fps project can be "conformed" so every source frame is shown (plays at fps_project/fps_source speed, e.g. 24 in 120 = 20 % slow motion) instead of dropping frames; one click "Conform to project rate" + "Use real-time speed". Audio muted or pitch-preserved per existing speed rules.

## Checkpoints
1. Audit speed.ts clamp (0.25..4): conform for 240->24 = 0.1 is outside it. Decision to record: extend SPEED_MIN only through this explicit conform flag (optional field), existing speed range unchanged. Done when design and tests state it.
2. Implement detection (source fps from probe), conform op, badge on clip, preview == export. Done when tests cover 23.976/24/25/29.97/30/59.94/60/120/240 and variable-frame-rate sources (refused with a message).
3. Help + screenshots.
