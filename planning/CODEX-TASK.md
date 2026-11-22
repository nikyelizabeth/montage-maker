## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (CF-conform checkpoint 1+2a: pure matcher)
Done: CP1 audit (Owns confirmed: relink = src/main/library/service.ts relinkAssets + scan.relink; Asset.reel/tcStart/sha256 exist; slow-mo montage/conform.ts untouched); CP2a src/shared/ingest/conform.ts (matchOffline/planConform/conformReport) + test/ingest-conform.test.ts 11/11
Next action: CP2b main-side candidate scan + apply as one undoable project transaction (src/main/ingest/conform*.ts), then Media > Conform dialog + command conform.* + harness shots (follow-up CF-conform-b)
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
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
