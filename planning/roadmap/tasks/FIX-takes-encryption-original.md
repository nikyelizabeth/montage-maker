# Task

Status: queued
Model: sonnet
Id: FIX-takes-encryption

## Goal
Blockers 3 and 4. Planner policy decision: recorded takes are project media and follow exactly the same rule as other media when protection is turned on or the profile is protected: new takes in a protected project/profile are written encrypted through the DAW-C5 sink; when protection is enabled on an existing project, existing plaintext takes are converted with the existing protect/migration path for project media (no plaintext copy left; reuse its secure-delete behaviour). Also fix the journal rebuild (recordingStore.ts:480) so it preserves the protected flag. Tests incl. a plaintext temp/disk scan.

QA-1.6.6 failed the release gate (planning/reports/QA-1.6.6.md). Fix exactly this blocker with tests; commit on develop ("1.6.6 fix: <Id> ..."); run typecheck + relevant tests; report honestly.
