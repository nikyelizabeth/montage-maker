# Task

Status: ready
Model: sonnet
Id: FIX-takes-copy-switch-integration

## Goal
Finish 3391d (design: planning/roadmap/tasks/FIX-takes-protection-copy-switch-original.md; done so far: 0682d33 journal recovery keeps protected flag/domain). Remaining, exactly as designed there: (1) copy-and-switch migration for takes, exported WAVs and derived audio when protection is turned on (pending -> encrypted -> verified -> switched, resumable, background job, never during recording, peaks regenerated encrypted); (2) deferred handling of locked projects (pending list, migrate on next unlock); (3) the post-protection notice with "Show files" and the confirmed "Remove unencrypted originals..." action (removes only verified originals, logs it); (4) tests listed in the design; (5) docs/SECURITY.md policy text. If this is too large for one pass, commit each part separately and continue; follow AUTONOMY RULES in planning/CODEX-HANDOFF.md.

Codex checkpoint bfda694 already excludes active recording, finalization and recovery export from project/profile protection changes. Reuse withIdleRecording for migration jobs. Add project/profile key resolution with explicit domain-kind checks. Library area lookup is insufficient for those domains. Release remains gated on completing the original task.


