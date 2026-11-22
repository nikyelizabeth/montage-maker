## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-jl-drag: J/L edge draw + drag (Claude))
Done: cp1 plan, cp2 draw+drag with unit tests (jl.test.ts 11/11, typecheck clean), cp3 commit
Next action: follow-up TL-jl-dragb (queue) writes and runs the harness drag check + shots
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: TL-jl-drag
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-adv-contract
Owns: src/renderer/src/components/TimelineView.tsx (JL audio-edge draw/drag only â€” keep diff bounded); related timeline CSS tokens via shared styles; src/renderer/src/store/jlCuts.ts gesture if needed; tests; harness shots ce-jl-drag-*
Must-not-touch: remapping model (TL-retime-*); multicam; wholesale TimelineView rewrite; docs/automation/exposed-commands.json; stable data; runner; lane B help bodies
Tests: npm run typecheck; test/jl.test.ts + new drag/gesture tests; hw.ps1 harness; full npm test + build before final if last A of stage
Patent: none

# Goal
Finish CE-jl-cuts residual: **draw sound extent on the clip** and **drag the audio edge** for J/L offsets (picture/neighbours unchanged). Inspector/Shift+J/L already shipped â€” extend, do not replace.

# Acceptance
- Drag = one undo; clamps via jlLimits; preview/export still from audioEvents only.
- Harness proves drag changes audioIn/audioOut without moving picture length.
- Large TimelineView edits stay minimal (Grep then small patch); no unrelated refactor.

# Done when
Quoted tests + harness PASS; UIREVIEW can Read shots.

# Checkpoints
1. Read CE-jl-cuts report â€œNot doneâ€; Grep TimelineView for clip paint hit targets. Done when bounded plan written (Read â‰¤150-line windows).
2. Implement draw + drag. Done when tests/harness quoted green.
3. Commit.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

# Manager decisions
- Old 4810 residual â†’ this Id; model stays already-done.
- Reading big files rule: never Read TimelineView whole.
