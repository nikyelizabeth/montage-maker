# Task

Status: done
Model: sonnet
Id: IMM-HRTF-licences
Release: 1.8.8
Slice: B (headphones)
Lane: A
Size: small
Owns: docs/DEPENDENCIES.md, docs/spec/binaural-hrtf.md (new), planning/roadmap/DEFERRED-FEATURES.md, planning/reports/
Must-not-touch: stable checkout/data, runner scripts, src/ and native/ (research + decision only), package installs
Tests: none beyond docs links check (npm run docs:map:check if docs map lists new spec)
Depends: IMM-foundation-audit
Output: docs/spec/binaural-hrtf.md, planning/reports/IMM-HRTF-licences.md

## Goal
Choose a generic HRTF source whose CODE and DATA licences allow proprietary distribution, with dated official evidence. Candidates to check from official terms (no downloads executed, no accounts, no purchases): SOFA-format public datasets (e.g. MIT KEMAR/CIPIC/ARI/SADIE II/ITA), libmysofa (BSD-3), own synthesised spherical-head model (ITD/ILD + shelf filters, no external data). Journey: J1/J4 headphone monitoring.

## Checkpoints
1. Table: candidate | code licence | data licence | attribution/notice duty | redistribution allowed | verified from (URL + date) | verdict (usable / needs review / no). Done when every row cites the official text; unclear = "needs owner/legal", never a legal conclusion.
2. Decision: ship the safest option (own synthesised model is the fallback that needs no third-party data); record the adapter slot so a licensed dataset can be added later. Done when docs/spec/binaural-hrtf.md names the chosen source, DEPENDENCIES.md has the rows, and unusable candidates are in DEFERRED-FEATURES.md with unblock + owner decision.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-HRTF-licences ... (Claude)`.
