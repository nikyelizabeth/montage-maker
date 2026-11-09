## STATE (updated 2026-11-09 by claude)
Last commit: (this commit) PQ-6b send-feedback in-app evidence
Done: PQ-6b checkpoints 1-4
Next action: none for PQ-6b; runner promotes the next queue file
Failing: none
Files in progress (uncommitted): none of mine (other dirty planning files pre-existed)

# Task

Status: done
Model: sonnet
Id: PQ-6b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: PQ-6
Owns: planning/app/checks/, docs/help/send-feedback.md, docs/help/images/, planning/reports/PQ-6b.md
Must-not-touch: src/main/diagnosticsBundle.ts redaction rules, encryption/vault code

## Goal
In-app evidence for PQ-6 "Send feedback" (code, unit tests, help page, command, menu, shortcut are committed in PQ-6).

## Checkpoints
1. Harness check (isolated MONTAGE_USER_DATA under %TEMP%, via planning/hw.ps1 check): open Help > Send feedbackâ€¦ and Ctrl+Alt+F; type a note; confirm the screenshot checkbox is unticked by default; Review shows feedback.txt and NO screenshot.png. Done when the check passes and a screenshot of the dialog and of the review list is saved.
2. Tick the screenshot, Review: screenshot.png (size) is listed, README says it is included. Save to a TEMP path through the test hook and re-open the zip: entries equal the preview. Done when the zip entry names match.
3. Encrypted/protected profile: the checkbox is absent and a forced `screenshot: true` IPC call yields no screenshot.png. Done when asserted in the check.
4. Network zero: no requests during the flow (existing harness network log). Copy the shot into docs/help/images/send-feedback.png with `npm run help:shot` and link it from send-feedback.md.

## Manager decisions already made
- The note is a single-line shared TextField (max 1000 chars); multi-line is not needed for this release.
- Screenshot only for ordinary unencrypted data folders (same rule as crash dumps).
- Shortcut Ctrl+Alt+F; tier "rare".
