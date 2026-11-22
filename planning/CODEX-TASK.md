## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (CF-conform-b CP2: ConformDialog + library.conform command)
Done: CP1 audit; CP2a src/shared/ingest/conform.ts + test/ingest-conform.test.ts 11/11; CF-conform-b CP1 src/main/ingest/conform.ts + test/ingest-conform-main.test.ts 2/2; service conformPreview/conformApply/conformUndo in src/main/library/service.ts, IPC library:conformPreview/Apply/Undo (folder via native dialog), preload library.conform*; typecheck green
CP2 UI done: src/renderer/src/components/ConformDialog.tsx; Library bar buttons "Conform to originals…" / "Undo conform" + command library.conform (held from automation, in command map doc, shortcut snapshot + ui inventory fixtures updated); commands/commandSearch/shortcutSnapshot/uiReachability/automation tests green
Harness cf-conform-ui.mjs ALL PASS (Quick + Advanced), MM_TEST_PICK_FOLDER hook, store/libraryConform.ts, shared Button, docs:map regenerated, PF2-3 ledger row marked shipped, report CF-conform.md done
Next action: none (task done); follow-up queued: planning/queue/1800c-CF-conform-help.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: CF-conform
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: IN-proxies
Owns: src/shared/ingest/conform.ts (new â€” NOT montage/conform.ts); src/main/ingest/conform*.ts; renderer Media â€º Conform to originals dialog (new â€” named in IX-contract); commands conform.*; test/ingest-conform*.test.ts (do not quarantine or rewrite slow-mo test/conform.test.ts); planning/reports/CF-conform.md; planning/app/checks/ one harness; planning/app/shots/cf-conform-*
Must-not-touch: slow-mo `src/shared/montage/conform.ts` behaviour; CE interchange rewrite; AAF; docs/help (lane B); docs/automation/exposed-commands.json; stable data; runner; deleting source media
Tests: npm run typecheck; targeted ingest-conform tests; harness matchâ†’applyâ†’mismatch report; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **offline-to-online conform**: candidate match by source TC / reel / clip name / content hash over existing relink + asset graph, then apply to originals with an explicit mismatch report. Fold old 4900+4901. Never pick first same-name file; refuse ambiguous/missing/mismatched sources.

# Acceptance
- Fixtures: renamed files, duplicate names, different reels/rates, partial ranges, hash conflicts, missing originals, profile boundaries.
- Apply is one undoable project transaction; protected projects stay encrypted.
- Harness: Media â€º Conform / Ctrl K; report lists reasons; Quick/Standard/Pro screenshots.

# Done when
Targeted tests + harness quote real output; typecheck green; ledger gap for PF2-3 closed.

# Checkpoints
1. Audit IX-contract + relink (`media:relink` / library relink) + slow-mo conform boundary. Done when Owns confirmed.
2. Implement match + apply + UI + fixtures. Done when acceptance passes.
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
- Merge 4900+4901 into this Id.
- New ingest conform path â€” do not overload slow-mo montage/conform.ts.


## Runner automatic check FAILED (2026-11-22T14:06:12)
After commit(s) c872e1b..4767632: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261122-140541.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

## Manager notes (14:27)
- Lane B integration fails on develop: src/renderer/src/components/ConformDialog.tsx has 2 raw controls (allowed 0) and the UI layer allowlist ratchet fails. Replace them with shared ui components and run test/ui/qaUi.test.ts before finishing. Also clear the lint:boundaries failure from 14:06.
