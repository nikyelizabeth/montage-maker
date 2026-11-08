# Task

Status: waiting
Model: sonnet
Id: FIX-takes-protection-copy-switch

## Goal
Final design for protecting recordings (replaces 3391/3391b/3391c; read planning/CODEX-REPORT.md for why). Planner decision 2026-11-05 20:35 PT: because the app cannot prove which projects use a file (projects can be anywhere, Save As copies, locked projects), protection NEVER deletes plaintext automatically. It copies, switches, and lets the user remove originals explicitly.

## Design
1. New recordings: unchanged rule - in a protected project/profile they are written encrypted from the start (DAW-C5 sink); the journal now records project id and domain. Fix the journal rebuild (recordingStore.ts ~480) so it keeps protected/domain.
2. Turning protection on (project or profile), for each take and each music source file (exported WAVs, C12 derived audio) the protected project(s) reference: encrypt a COPY into the protected store (same state machine: pending -> encrypted -> verified by SHA-256 -> switched; resumable after a crash; background job; never during recording), then switch the protected project's references to the encrypted copy (protected reference streamed in memory via the existing B7c reader). Plaintext originals are left where they are. Plaintext peak caches for switched sources are removed and regenerated in the encrypted peak store.
3. Locked or unreadable projects are not touched; profile protection records them in a small pending list and migrates each when it is next opened with its key.
4. The user is told plainly, right after protection is enabled: "N unencrypted original recordings are still on disk because other projects may use them" with two actions: "Show files" and "Remove unencrypted originals...". Removal is an explicit, confirmed action that warns that any other project still using them will show missing media (relink possible); it deletes only originals whose encrypted copy is verified, and logs what it removed. Nothing is removed without that confirmation.
5. Playback, render and crash recovery keep working after the switch (tests).
6. Tests: copy+switch for take blocks, exported WAVs and derived audio; crash after each state; verify-failure keeps everything; locked project pending path; explicit removal deletes only verified originals; after removal the plaintext disk/temp scan of the protected project's data finds no plaintext audio; journal rebuild keeps the protected flag.
7. Document the policy in docs/SECURITY.md (protected projects: new audio always encrypted; existing audio copied and switched; originals removed only by explicit user action; SSD deletion is not a secure wipe).
QA treats "plaintext originals remain until the user removes them, with a clear notice and removal action" as the accepted policy for the QA-1.6.6 blocker 3.
Commit on develop ("1.6.6 fix: FIX-takes-protection-copy-switch ... (Codex)" when Codex runs it).
