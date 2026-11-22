# Task

Status: done
Id: FIX-develop-full-suite-20261122
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Owns: test/fixtures/shortcut-snapshot.json; src/renderer/src/components/ClipInspector.tsx (raw controls only); src/renderer/src/components/SpeedRampEditor.tsx (raw controls only); test/timecodeSyncSettings.test.ts or the timecode sync settings code it covers; planning/reports/FIX-develop-full-suite-20261122.md
Must-not-touch: docs/automation/exposed-commands.json; stable checkout/data; runner scripts; lane B help files; hardware settings

## Why
Lane B integration (planning/merge-b/FAILED-38ca4c8c57.md, log planning/logs/laneb-check-20261122-095346.log) failed `npm test` twice with three failures that come from develop (lane A work today), not from lane B. Lane B cannot merge until develop's full suite is green.

## Fix
1. test/shortcutSnapshot.test.ts: new command `file.ingestOffload` (IN-offload). Confirm it is intended and safe (not in exposed-commands.json), then update test/fixtures/shortcut-snapshot.json the way the test's own instructions say.
2. test/ui/qaUi.test.ts controls scan: ClipInspector.tsx has 45 raw controls, allowed 43 (from TL-retime-ui / TL-freeze-reverse). Replace the new raw controls with the shared ui components; only raise the allowlist if a shared component truly cannot do it, and say why in the report.
3. test/timecodeSyncSettings.test.ts:132 "loopback self-test ... ends when sync goes Off": false !== true. Find whether today's commits broke it (git log -p on the files it covers) or it is flaky (run it alone 5 times). Fix the real cause; do not delete or skip the test.
4. Run the full `npm test` once at the end; it must be green. Commit, report, Status done.
