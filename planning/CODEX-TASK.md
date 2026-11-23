## STATE (updated 2026-11-23 by claude)
Last commit: see git log (AU-quantize cp1-3)
Done: cp1 pure detect/slice/align + tests; cp2 dialog + command + held automation; cp3 typecheck, full suite, build
Next action: none (task done); harness check + help page when the harness is un-paused / lane B
Failing: none
Files in progress (uncommitted): none of this task

# Task

Status: done
Id: AU-quantize
Release: 1.8.5
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-contract
Owns: src/shared/music/audioQuantize*.ts (new pure transient/slice/align); native analysis only if AU-contract requires (reuse shared analysis cache); Arrangement/UI hooks under src/renderer/src/components/music/ for audio quantize panel only; test/audioQuantize*.test.ts; planning/app/checks/*audio-quantize*.mjs; planning/reports/AU-quantize.md; docs/MAP.md if regenerated
Must-not-touch: MIDI noteTransforms / NoteTransformPanel (already shipped â€” not this feature); Auto Montage / mix-tools / creative / ai-music Owns; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/audioQuantize*.test.ts; npm run test:native if native touched; harness via planning/hw.ps1; full npm test + build before final
Patent: check PATENT-CHECKLIST at activation

# Goal
Ship **audio quantize / beat detective** (MX-14): transient detection via shared analysis cache, slice and align to grid/groove with crossfades, non-destructive, undoable. Fold old 5020. Explicitly **not** MIDI note quantize (DAW-D6b already ships).

# Acceptance
- Transient detect â†’ slice â†’ align to project grid/groove; crossfades at slices; original audio unchanged (non-destructive).
- Preview + one undo; protected analysis sealed; RT never waits on analysis IPC from the audio callback.
- Distinct UI/command labels from â€œTransform notesâ€ MIDI quantize (no user confusion).
- Fixtures: known transient positions within recorded tolerance; kill mid-write leaves project loadable.

# Done when
Targeted (+ native if any) evidence quoted; typecheck green.

# Checkpoints
1. Pure detect/slice/align + tests. Done when fixtures pass.
2. UI + commands + protected paths. Done when harness shows apply/undo.
3. Typecheck + native if touched; commit.

# Manager rules (1.8.5 Audio + Auto Montage)
- Additive only; protected plaintext forbidden; no GPL; RT never waits; nothing in exposed-commands.json; OWNER-PRESENT for real-device.
- PREP version = next after 1.8.4b (ask manager if unclear); R Depends PREP + R-release-1.8.4b.

# Manager decisions
- Keep â†’ single Id from 5020; Model opus (native/analysis).
- UIREVIEW only if AU-contract marks a new primary screen; else help + REVIEW cover consistency (default: no separate UIREVIEW â€” panel in Arrangement).
