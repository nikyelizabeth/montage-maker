# R12a-G3-CLAP-native — report
Agent: claude-opus
Date: 2026-11-14 (fourth session)
Result: waiting

## Journey status
No journey change (no code touched).

## What happened
- The task's blocking dependency is the owner action "download the CLAP 1.x SDK into `artifacts/clap-sdk/`".
- Session 1: Glob `artifacts/clap-sdk/**/*.{h,txt}` and `artifacts/*clap*/**` → no files.
- Session 2 (re-checked): Glob `artifacts/*clap*/**` → "No files found"; Glob `**/clap.h` under `artifacts/` → "No files found". The SDK is still missing; nothing new since session 1.
- Session 3 (re-checked): Glob `artifacts/clap-sdk/**` → "No files found"; Glob `artifacts/**/clap*` → "No files found". Still missing. No other in-scope step is SDK-independent and safe (cmake pin needs the downloaded tag; TS discovery stays dark, see below; notices/DEPENDENCIES rows would claim shipping something not shipped).
- Session 4 (re-promoted again, re-checked): Glob `artifacts/clap-sdk/**` → "No files found"; Glob `artifacts/**/clap*` → "No files found". Nothing new. Manager: please keep this task in queue-hold until `artifacts/clap-sdk/include/clap/clap.h` exists; re-promoting it without the download only burns an Opus session.
- Per the task text, the CLAP ABI is not hand-written; cp1 build wiring, scanner and fixture all compile against the SDK headers.
- Considered doing only the TS part of cp1 (discover `*.clap` in `src/main/pluginScanner.ts`) without the SDK. Codex decision: NOT done. The native scanner cannot scan CLAP yet, so discovered `.clap` files would come back as scan failures and could be quarantined (`crash`) in the user's scan cache, hiding real plugins after the native path lands. Safest option = keep discovery dark until the native scanner exists (same checkpoint).

## Commits
None.

## Tests
None run (no change made).

## Waiting on
Owner/manager: download the latest CLAP 1.x release source (MIT, headers only) from https://github.com/free-audio/clap/releases into `artifacts/clap-sdk/` so `artifacts/clap-sdk/include/clap/clap.h` exists, and write `artifacts/clap-sdk/DOWNLOADED.txt` with tag + archive sha256. This is the third `Result: waiting` for this task (task was re-promoted without the download landing); per the 2026-11-10 12:18 rule the runner moves it to queue-hold until the download lands.

## Notes
- `git status` on entry was not clean (many modified planning/ files and screenshots from other lanes/runner); not touched, not committed.
