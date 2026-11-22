# Task

Status: queued
Id: IN-sync-b
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IN-sync
Owns: src/main/ingest/ (sync worker + IPC); src/renderer/src/components/ingest/IngestSyncPanel.tsx (new); src/renderer/src/store/ingestSync.ts (new); src/shared/commands.ts media.ingestSync only; test/ingest-sync*.test.ts; planning/reports/IN-sync-b.md; planning/app/checks/in-sync-ui.mjs; planning/app/shots/in-sync-*
Must-not-touch: Music timecodeSync.*; IngestOffloadDialog chrome; ConformToOriginalsDialog; AAF; docs/help; docs/automation/exposed-commands.json; stable data; runner
Tests: npm run typecheck; test/ingest-sync*.test.ts; full suite before last commit
Patent: none

# Goal
Wire the pure core in `src/shared/ingest/sync.ts` (done in IN-sync: matchByStartTime, correlateWaveforms, judgeWaveform, summariseSync) to the app.

# Checkpoints
1. Main worker: read start TC / BWF bext+iXML via ffprobe/WAV header; decode mono audio off the RT thread; protected media decrypted in memory only, analysis artefacts encrypted, no shared cache. Done when a test with synthetic WAV fixtures returns matched/ambiguous/missing through the IPC handler.
2. Command `media.ingestSync` + IngestSyncPanel (shared components/tokens, registry, inventory entry, shortcut snapshot). Done when harness shows results table incl. ambiguous refusal; 1-2 screenshots; UI self-check vs ux-guidelines.
3. Typecheck, targeted tests, full suite + MAP check, commit.

# Manager decisions
- Ambiguous / mismatch results are shown and never applied; applying an offset is an explicit user action with undo.
- Applying writes only an additive optional clip field (no destructive migration).
