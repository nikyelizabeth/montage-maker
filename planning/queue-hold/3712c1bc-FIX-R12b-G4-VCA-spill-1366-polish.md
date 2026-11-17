# Task
Status: ready
Model: opus
Agents: claude-opus
Id: FIX-R12b-G4-VCA-spill-1366-polish
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-G4-VCA-macros-fix
Owns: src/renderer/src/components/music/mixerVca.tsx, src/renderer/src/components/music/mixer.css, planning/app/checks/mixer-vca.mjs, planning/app/shots/mixer-vca-*, docs/help/music/mixer-vca.md, planning/reports/FIX-R12b-G4-VCA-spill-1366-polish.md
Must-not-touch: stable checkout/data; runner/release scripts; src/renderer/src/styles.css (shared DetailsMenu placement); any baseline
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/vca.test.ts test/vcaMacros.test.ts; harness planning/hw.ps1 check planning/app/checks/mixer-vca.mjs at 1366x768 and 1440x900 (desktop mode)

# Goal
Polish leftovers from planning/reports/UIREVIEW-R12b-G4-VCA-macros-fix.md (review cap reached: no further UIREVIEW; self-review inside this task with shots + difference table).

## Checkpoints
1. (#12, medium) At 1366x768 with Activity open, in Spill state the "Spill: VCA 1 / Show all" banner row pushes the docked board down and clips the VCA strip's Spill button and ⋯ (planning/app/shots/mixer-vca-spill-mirage-1366x768.png). Make the VCA/macro strip fit the visible board in Spill state too (e.g. the banner shares the mixer header row, or the board height accounts for it). Done when: the mixer-vca harness strip-fit probe also runs in Spill state and reports dB/M/S/Spill/⋯ inside the visible board at 1366x768 and 1440x900 (passAll), and the re-shot spill-mirage-1366x768 + spill-hc-1366x768 are Read and show the full Spill button and ⋯.
2. (#10, low) The 36px VCA fader at 1366 has a hard-to-see track. Make the track/cap readable at that height in every theme (tokens only). Done when strip-{mirage,light,hc}-1366x768 are Read and the track is visible.
3. (#9, low, optional) Panel opens upward over the Activity card at 1366; acceptable. Change it only if possible inside mixer.css without touching shared DetailsMenu placement; otherwise record "left as is" in the report.
4. Report with a difference table (element | before | after | fixed/left with reason), test output quoted, one commit.

## Manager decisions
- Reviewer decision: queued in queue-hold per the review cap (2026-11-10 04:20); the manager moves it to queue when there's room.
- Track strips at 1366 keep the scrolling board (builder decision in FIX-R12b-G4-VCA-macros-review, keep data over squeeze); out of scope.
- HC ⋯ border and the full-mixer dB wrap stay with 3712ca cp3; out of scope.
