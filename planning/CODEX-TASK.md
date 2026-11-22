## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (IN-offload final: harness, report, snapshots, MAP)
Done: checkpoints 1-3 (core, IPC, command, dialog, harness 13/13 at 1366x768 + 1280x800, report planning/reports/IN-offload.md)
Next action: none for IN-offload (Status: done); next queue task is IN-sync
Failing: test/ui/qaUi.test.ts ClipInspector.tsx raw controls 45 > 43 (from TL-retime-ui/TL-freeze-reverse, not this task)
Files in progress (uncommitted): none

# Task

Status: done
Id: IN-offload
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: IX-contract
Owns: src/shared/ingest/ (new: manifest/types); src/main/ingest/ (new: copy/verify/eject/report); renderer ingest card/dialog surfaces (new components under src/renderer â€” named in IX-contract; not TimelineView); src/shared/commands.ts ingest commands only; test/ingest-*.test.ts; planning/reports/IN-offload.md; planning/app/checks/ one harness if needed; planning/app/shots/in-offload-*
Must-not-touch: CE interchange rewrite; CF-conform apply; AAF adapter; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; lane B UIREVIEW files; deleting source media under any path
Tests: npm run typecheck; targeted ingest-manifest/copy tests; harness dual-dest verify + never-delete; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **verified card offload**: manifest â†’ dual-destination copy with checksum verify â†’ ingest report â†’ safe eject offer **only after verify**. Fold old 4893â€“4895 (+ slim 4896 organise). **Never deletes source media.** Register File â€º Ingest / Ctrl K commands.

# Acceptance
- Fixtures: missing dest, checksum mismatch, partial copy, protected project, cancel mid-copy â€” source untouched; report explains failures.
- Slim organise: reel/camera/day folders from available metadata without inventing a second library graph.
- Harness: offload â†’ verify â†’ report â†’ eject gated; undo/jobs honest; Quick/Standard/Pro + â‰¤1280Ã—800 screenshots.

# Done when
Targeted tests + harness quote real output; typecheck green; ledger gap for offload closed.

# Checkpoints
1. Audit IX-contract + library prepare/proxies; confirm Owns disjoint from help/UIREVIEW. Done when patch plan written.
2. Implement manifest/copy/verify/eject/report + commands + slim organise. Done when acceptance fixtures pass.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.2 Pro ingest / interchange / conform)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs; AAF only where licence allows.
- Offload/eject never deletes source media.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.2.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4893/4894/4895 into this Id; slim 4896 organise here; deep iXML templates â†’ 90-DEFERRED if overrun.
- Extend library/proxies â€” never fork media graph.
