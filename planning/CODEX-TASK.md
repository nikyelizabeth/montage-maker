## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (CA-caption-polish-proof)
Done: cp1 (real-export fixture, 3 aspects), cp2 (harness + shots)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: CA-caption-polish-proof
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: CA-caption-polish
Owns: test/captionPolish*.test.ts; planning/app/checks/ one harness (ca-caption-polish); planning/app/shots/ca-caption-*; planning/reports/CA-caption-polish-proof.md
Must-not-touch: src/shared/montage/burnIn*.ts; whisper host; TranscriptPanel; docs/help (lane B); stable checkout/data; runner scripts
Tests: npm run typecheck; targeted captionPolish test; harness via planning/hw.ps1
Patent: none

# Goal
Close the two proof gaps left by CA-caption-polish: real-export evidence and in-app screenshots.

# Checkpoints
1. Real-FFmpeg fixture: a styled caption (preset `caption-social`) exported at 1920x1080, 1080x1920, 1080x1080; assert caption pixels appear only in the cue's frames and inside the frame/safe area. Done when the test passes with real output quoted (skip with explicit reason if vendor ffmpeg missing).
2. Harness: preset "Apply" menu and VTT import (isolated MONTAGE_USER_DATA under %TEMP%); shots `ca-caption-presets.png`, `ca-caption-vtt-import.png`. Done when both shots exist and are read.

# Manager decisions
- Styled burn-in stays the existing TextSpec/placeTexts pipeline; no second caption renderer in burnIn.ts.
