## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (CA-text-edit)
Done: cp1 audit, cp2 panel + cut ops + filler review, cp3 typecheck + tests + harness
Next action: none; UIREVIEW queued as planning/queue/2000a11b-UIREVIEW-CA-text-edit.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: CA-text-edit
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: CA-contract
Owns: src/renderer/src/components/TranscriptPanel.tsx (new); src/renderer/src/store/transcriptEdit.ts (new); App.tsx / menu / commands wiring for transcript panel only; src/shared/commands.ts transcript.* only; src/shared/montage/ (text-cut / filler helpers, additive); src/main/ library transcript read hooks as needed; test/transcript*.test.ts; planning/reports/CA-text-edit.md; planning/app/checks/ one harness; planning/app/shots/ca-text-edit-*
Must-not-touch: whisper rewrite; CA-caption-polish style files in parallel; podcast workspace; take-stack UI; board editors; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; music Labs stripSilence as the only filler product; protected plaintext STT
Tests: npm run typecheck; targeted transcript/text-cut/filler tests (seek sync, cut/ripple undo, filler review apply/reject, protected refuse); harness via planning/hw.ps1; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **text-based editing**: virtualized transcript panel synced to timeline, word/range selection, **text-cut** operations through the montage undo path, and **filler/silence review** for video transcripts. Fold old 4937â€“4939. Reuse analysis transcripts + TextSpec â€” never a second clock or op registry. Script-to-caption is already possible via Add captions; deepen panel UX only (forced alignment stays deferred).

# Acceptance
- Seek word â†” playhead both ways; speaker labels/search; long-transcript budgets; keyboard accessible.
- Cut/delete/ripple from selection preview/apply/undo; sources unchanged; protected fail-closed.
- Filler/silence candidates reviewable (accept/reject); not silent auto-delete; music stripSilence remains separate Labs path.
- Harness screenshots Quick/Standard/Pro + â‰¤1280Ã—800; menu row present.

# Done when
Targeted tests + harness quote real output; typecheck green; NF-2 ledger gap closed.

# Checkpoints
1. Audit CA-contract + mediaIndex transcript + store texts; narrow Owns. Done when plan written.
2. Implement panel + cut ops + filler review. Done when acceptance fixtures pass.
3. Typecheck + targeted tests + harness; commit.

# Manager rules (1.8.3 Captions / text / podcast / takes)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- User opt-in before network/model/font download; keys only in secure storage; no paid/GPL/AGPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.3.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4937/4938/4939; forced alignment 4934 â†’ 90-DEFERRED.
- UIREVIEW-CA-text-edit required (new screen).
