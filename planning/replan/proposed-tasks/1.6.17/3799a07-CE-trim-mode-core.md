# Task

Status: proposed
Model: sonnet
Id: CE-trim-core
Release: 1.6.17
Lane: A
Size: large
Depends: CE-sync-lock
Owns: src/shared/montage (trim.ts new, edit.ts), src/shared/oplayer, test/
Must-not-touch: src/renderer components, native/
Tests: npm run typecheck; test/trim.test.ts (new); test/edit.test.ts; test/ripple.test.ts; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Pure logic for ripple trim, roll (move an edit between two clips), slip (exists: slipClip) and slide, in frames at rational fps, honouring source handles, locked lanes and sync lock. Sources never change.

## Checkpoints
1. Audit slipClip/trimClipStart/setClipDuration: what is shared. Done when handle-bounds and gap rules are recorded.
2. Ops `trim.ripple`, `trim.roll`, `trim.slide` (slip reuses slipClip) with clamping and a result report (applied delta, limiting reason). Done when tests cover handles, adjacent clips, scene boundaries, locked/sync-locked lanes, one undo step per gesture, Esc-snapshot restore.
3. Verify; MAP regenerated.
