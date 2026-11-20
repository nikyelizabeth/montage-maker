## STATE (updated 2026-11-20T03:52:00Z by cursor)
Last commit: 1e93f5934 1.6.16 prep: PREP-1.6.16 package/lock 1.6.16; Setup-1.6.16.exe; NSIS vault hash + vault dark; HANDOFF/CHECKLIST/RELEASE (cursor)
Done: Depends verified; package/lock 1.6.16; dist Setup-1.6.16.exe; NSIS vault hash+dark; typecheck; npm test 6145/6135/0/10; HANDOFF/CHECKLIST/RELEASE/PREP report
Next action: none — Status done; runner R-release-1.6.16
Failing: none
Files in progress (uncommitted): none (entry dirty not ours)

# Task
Status: done
Model: sonnet
Agents: claude-opus,cursor
Id: PREP-1.6.16
Release: 1.6.16
Lane: A
Size: small
Depends: QA-1.6.16, FIX-QA-1.6.16-design-tokens-burnin, QA-1.6.16-rerun
Output: 1e93f5934

# Goal
Release prep for 1.6.16, same as PREP-1.6.15: only after QA report says Result: done (drafts) (or its rerun does). Depends also FIX-QA-1.6.16-design-tokens-burnin + QA-1.6.16-rerun (queued by QA-1.6.16 for design-tokens high). Bump version to 1.6.16 (package.json + lock), changelog/What's new. NSIS installer check: install to %TEMP% on desktop 2, 3 or 4 (never over the owner's install, profiles or keys), check the vault hash and that the vault stays dark without MM_KEY_VAULT, then silent-uninstall and remove temp data. Do not commit or package untracked strays (native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/, Testing/). Full npm test once. Report planning/reports/PREP-1.6.16.md.

## Note (QA-1.6.16-rerun 2026-11-20)
QA-1.6.16-rerun Result: done (drafts); design-tokens HIGH cleared; qa:ui pr+nightly blocking 0. Depends line above is satisfied.

## Runner 2026-11-19T14:16:18: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

