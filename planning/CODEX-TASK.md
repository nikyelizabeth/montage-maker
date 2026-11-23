## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (AU-montage-UI)
Done: cp1 wire UI to core, cp2 command registered + tests, cp3 typecheck; harness paused
Next action: none; UIREVIEW-AU-montage-UI is in queue-hold for the manager
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: AU-montage-UI
Release: 1.8.5
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-montage-core
Owns: src/renderer/src/components/musicVideo/AutoMontage*.tsx (new); wire commands in src/shared/commands.ts + organisation only for Auto Montage; Music Video assists host integration as needed; planning/app/checks/*auto-montage*.mjs (new); planning/app/shots for this feature; planning/reports/AU-montage-UI.md; docs/MAP.md if regenerated
Must-not-touch: docs/help (lane B AU-help); mix-tools/quantize/creative/ai-music UI; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second page selector; removing menu row
Tests: npm run typecheck; harness via planning/hw.ps1 check for the new check script; relevant unit tests if any; full npm test + build before final if CSS/tokens touched
Patent: none

# Goal
Ship **Auto Montage UI** in Music Video: drop footage + optional song, run plan, show EDL reasons, regenerate/keep/exclude controls, progress/cancel/protected/error states. Register commands once (Ctrl K). Fold old NF1 timeline UI parts of 5024 + K7 edit UX leftovers. Follow ux-guidelines + shared components; no fake â€œdoneâ€ without editable timeline.

# Acceptance
- Primary controls discoverable from Music Video; Advanced details not required for first success.
- All themes readable; scales 100/125/150; taskbar-safe; menu row present.
- Protected/decoy refuse honestly; one undo per applied plan.
- Harness shots prove open â†’ run â†’ editable timeline â†’ undo (1â€“2 checks).
- Nothing advertised that core cannot do (no fake AI music / smart reframe).

# Done when
Harness PASS quoted; report + shots committed; UIREVIEW unblocked.

# Checkpoints
1. Wire UI to AU-montage-core ops; empty/error/protected. Done when manual/harness path works.
2. Themes/a11y pass; commands registered. Done when checklist in report.
3. Harness + typecheck; commit.

# Manager rules (1.8.5 Audio + Auto Montage)
- Additive only; protected plaintext forbidden; AI opt-in; no GPL/paid; RT never waits; nothing in exposed-commands.json.
- PREP version = next after 1.8.4b (ask manager if unclear); R Depends PREP + R-release-1.8.4b.

# Manager decisions
- New screen â‡’ UIREVIEW-AU-montage-UI required.
- Lane B must not edit these renderer files in parallel.
