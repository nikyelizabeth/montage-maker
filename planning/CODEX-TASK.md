## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (CA-boards)
Done: cp1 audit, cp2 board UI + ops, cp3 typecheck/tests/harness/full npm test/build/MAP
Next action: none; CA-boards is done (UIREVIEW-CA-boards is the manager's to queue).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: CA-boards
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: CA-contract
Owns: src/shared/documents/board.ts (extend only); src/shared/documents/ops.ts board/mindMap ops; src/main/boardStorage.ts IPC wiring only as needed; src/renderer board / brainstorm editor surfaces (new or extend MindMapEditor â€” narrow at cp1); src/shared/commands.ts documents.board.* / brainstorm.* only; test/board*.test.ts; planning/reports/CA-boards.md; planning/app/checks/ one harness; planning/app/shots/ca-boards-*
Must-not-touch: src/shared/storyboard.ts and Storyboard.tsx (montage timeline storyboard) unless CA-contract names a concrete gap; podcast/take/transcript UI; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; script-to-rough-cut apply
Tests: npm run typecheck; targeted board model/ops/storage tests (create/link/reorder/undo/reopen; encrypted thumb/index); harness via planning/hw.ps1; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **document storyboard board + brainstorm board** UI on the existing 4944 model + 4944b storage: cards/links, encrypted thumbs/index, undoable ops. Fold old 4945â€“4946. Do **not** rewrite the montage timeline Storyboard. Script-to-rough-cut â†’ 90-DEFERRED.

# Acceptance
- Create/edit/reorder storyboard + brainstorm boards; save/reopen; protected encryption preserved.
- Ops preview/apply/undo; no plaintext board blobs on shared cache.
- Harness screenshots; menu row present; distinct from timeline Storyboard toggle.

# Done when
Targeted tests + harness quote real output; typecheck green; DC-7/DO-8 ledger gaps closed for board UI (rough-cut still deferred).

# Checkpoints
1. Audit CA-contract + board.ts + boardStorage + MindMapEditor; confirm Storyboard.tsx untouched. Done when plan written.
2. Implement board UI + IPC wiring. Done when acceptance fixtures pass.
3. Typecheck + targeted tests + harness; commit.

# Manager rules (1.8.3 Captions / text / podcast / takes)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- User opt-in before network/model/font download; keys only in secure storage; no paid/GPL/AGPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.3.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4945/4946; 4947/4948 â†’ 90-DEFERRED.
- UIREVIEW-CA-boards required (new/expanded screens).
- Montage Storyboard.tsx is a different product surface â€” leave alone.
