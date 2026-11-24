# Task

Status: done
Kind: review
Id: REVIEW-project-notes
Release: project-notes
Lane: A
Model: sonnet
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: NOTES-contract, NOTES-panel, NOTES-lyrics-follow, NOTES-track-v2, NOTES-timeline, NOTES-all-view, NOTES-suite-docs, NOTES-help, UIREVIEW-NOTES-panel, UIREVIEW-NOTES-lyrics-follow, UIREVIEW-NOTES-track-v2, UIREVIEW-NOTES-timeline, UIREVIEW-NOTES-all-view, UIREVIEW-NOTES-suite-docs, FIX-NOTES-panel-review, UIREVIEW-NOTES-panel-b, FIX-NOTES-lyrics-follow-review, UIREVIEW-NOTES-lyrics-follow-b, FIX-NOTES-timeline-review, UIREVIEW-NOTES-timeline-b, OWNER-ui-fixes-mixer-studio, OWNER-ui-fixes-music-lower-panel, UIREVIEW-NOTES-suite-docs-b, UIREVIEW-OWNER-ui-fixes-mixer-studio, UIREVIEW-OWNER-ui-fixes-music-lower-panel, FIX-laneb-inventory-shortcut-fixture
Owns: planning/reports/REVIEW-project-notes.md; small FIX commits only inside project-notes Owns; FIX-REVIEW-project-notes-ml queue-hold file if needed
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK)

Tests: npm run typecheck; notes contract + UI tests; security review of sealed notes / no log leakage

# Goal
Review project-notes commits: security first (notes never in logs/errors/automation; sealed; decoy), then UI vs ProjectNotes boards. Fix small; follow-up the rest.

# Acceptance
- 0 critical/high open or FIX-REVIEW-ml queued.
- Legacy note preserved; no destructive migration.
- UIREVIEW cap respected.

# Done when
REVIEW report committed.

## Manager rule (FIX-REVIEW file)
- If medium+: write planning/queue-hold/2170z1a-FIX-REVIEW-project-notes-ml.md (Status: queued, Lane: A, Depends: REVIEW-project-notes). Else edit 2170z2-QA-project-notes.md and remove FIX-REVIEW-project-notes-ml from Depends. Do one or the other before finish.
