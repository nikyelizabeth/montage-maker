## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-IN-offload-review)
Done: M2 decoy gate + test, M1 setup/progress/protected shots, harness 19 PASS
Next action: none; manager places UIREVIEW 1900b20b
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-IN-offload-review
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-IN-offload
Owns: src/renderer/src/App.tsx (ingest offload dialog mount only); IngestOffloadDialog files from IN-offload; its harness check + shots
Must-not-touch: lane B help files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; hardware settings

## Goal
Fix the two medium findings (M1-M2) in planning/reports/UIREVIEW-IN-offload.md:
1. M2 (safety, required): the decoy profile must not reach card offload. Gate the IngestOffloadDialog mount and setShowIngestOffload with !decoy (like the other protected dialogs) AND keep ingest:* channels off the decoy allowlist; add a test/harness assertion that the decoy cannot open the dialog or complete pick/run. Record real output.
2. M1: harness shots of (a) progress mid-copy with ProgressBar + Cancel, (b) empty/setup state before start, (c) protected-project refusal text in the dialog. Read the crops.
3. Never delete or modify source media in any test; use temp fixture copies.
On-screen checks in the background or on desktop 2-4 only. Relevant tests mid-task; typecheck at the end.
