# MX-4b report
Agent: claude
Result: done

## What
Project pan law UI and proof. `PanLawControl` (shared `Select`) on the Mixer master strip; `setPanLaw` per change; command `music.panLaw` (Ctrl K, focuses the control); command map, UI-FEATURE-INVENTORY and `test/fixtures/ui-feature-inventory.json` updated; help section "Pan law" in docs/help/music/basics.md with real screenshot; docs/MAP.md regenerated.

## Commits
- cp1 f5265ed7 UI + command
- final commit: cp2/cp3 (journey check, help, map, HANDOFF)

## Evidence
- typecheck clean; studioNav/commands/uiReachability 34/34.
- Harness mx4b-pan-law-ui: 5/5 (default -3, four choices, set -6, undo -3, redo -6).
- Harness mx4b-pan-law-journey: 9/9. Hashes: A (default) 13f77e6799a7982e, B (-6) a1085edda7060000, C (undo) = A, D (reopened) = B. Sealed on disk, no plain panLawDb, unlock dialog seen, protected reopen keeps -6, protected export only `.mmenc`.
- Full `npm test`: tests 2759, pass 2758, fail 0, skipped 1. `npm run build` ok.

## Deviations / decisions
- Audio-file clips (mono WAV too) ignore the law (hashes equal in a first run), consistent with "stereo audio keeps balance"; the journey therefore uses an instrument (MIDI) track.
- "Export equals live render checksum" is not asserted in the harness (no live capture hook); covered at service level by native test `clip: project pan law (MX-4)`, live and export share the mixer.
- "Project saved before MX-4" is proven by Undo-to-default export being byte-identical to the never-changed export (field absent).
- Pre-existing dirty paths not committed: planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, deleted queue files, Testing/.
- Select hint removed because the narrow master strip clipped it; the help page carries the "mono sources" text.

## Follow-ups
none
