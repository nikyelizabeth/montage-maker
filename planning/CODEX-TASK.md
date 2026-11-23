## STATE (updated 2026-11-22 by claude)
Last commit: 496a5dc96 UIREVIEW-CA-text-edit-fix (CA-podcast commit follows this STATE; see git log)
Done: 1 audit, 2 preset + levels + chapters dialog, 3 typecheck + targeted tests + harness (ALL PASS 13)
Next action: none for this task; UIREVIEW-CA-podcast is queued (planning/queue/CA-podcast1-UIREVIEW-CA-podcast.md)
Failing: none
Files in progress (uncommitted): none from this task (other dirty planning files pre-existed and were not committed)

# Task

Status: done
Id: CA-podcast
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: CA-text-edit
Owns: src/shared/podcast/ (new: preset/types/chapters helpers); src/renderer/src/components/podcast/ (new workspace/dialog); src/renderer/src/store/podcast.ts (new); App.tsx / commands podcast.* only; reuse existing recording/track/loudness presets (loudnessPresets podcast id); test/podcast*.test.ts; planning/reports/CA-podcast.md; planning/app/checks/ one harness; planning/app/shots/ca-podcast-*
Must-not-touch: new capture engine/protocol; CA-text-edit TranscriptPanel parallel edits; take-stack UI; board editors; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; hosting/publish services; camera multicam export (deferred)
Tests: npm run typecheck; targeted podcast preset/levels/chapters tests (two-speaker fixture, missing device truthful, chapter markers undo); harness via planning/hw.ps1; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **podcast interview mode**: two-speaker workspace/preset using existing recording/track guards and shared layouts, plus levels/loudness targets and chapter markers. Fold old 4940â€“4941. No new capture engine. Camera export + publish â†’ 90-DEFERRED.

# Acceptance
- Two-speaker fixture creates editable tracks + speaker mapping; missing device/camera truthful without interrupting recording.
- Levels/chapters preview/apply/undo; reopen preserves markers; video-only projects never start audio service spuriously.
- Harness screenshots; menu row present; Quick/Standard/Pro honest.

# Done when
Targeted tests + harness quote real output; typecheck green; NF-8 ledger gap closed for preset+levels (camera/publish explicitly deferred).

# Checkpoints
1. Audit CA-contract + recording/loudness/layout; confirm Depends text-edit only for transcript reuse. Done when plan written.
2. Implement preset + levels/chapters UI. Done when acceptance fixtures pass.
3. Typecheck + targeted tests + harness; commit.

# Manager rules (1.8.3 Captions / text / podcast / takes)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- User opt-in before network/model/font download; keys only in secure storage; no paid/GPL/AGPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.3.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4940/4941; 4942/4942b â†’ 90-DEFERRED.
- UIREVIEW-CA-podcast required (new screen).
- If overrun: split podcast to 1.8.3b per INDEX.
