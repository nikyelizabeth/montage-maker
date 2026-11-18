## STATE (updated 2026-11-18T21:30:00Z by cursor)
Last commit: (this commit) PREP-1.6.15 package/lock 1.6.15; Setup-1.6.15.exe; NSIS vault hash + vault dark; HANDOFF/CHECKLIST/RELEASE (cursor)
Done: version bump, RELEASE notes, dist NSIS, silent install/uninstall vault checks, typecheck, full npm test, HANDOFF/CHECKLIST/PREP report
Next action: none — Status done; runner R-release-1.6.15
Failing: none
Files in progress (uncommitted): none for this task; entry dirty (do not commit): planning/app/shots/fx-editors-cp3-*.png, planning/app/shots/qa-ui/*, planning/reports/FLAKY-CANDIDATES.md, planning/design/UX-ORGANISATION-MAP.md, deleted planning/queue* leftovers, untracked Testing/, native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/

# PREP-1.6.15

Id: PREP-1.6.15
Status: done
Model: sonnet
Agents: claude-opus,cursor
Release: 1.6.15
Lane: A
Depends: QA-1.6.15-rerun, FIX-REVIEW-1.6.15-ml, FIX-QA-1.6.15-estimate-btn-a11y
Owns: package.json/package-lock.json version, planning/HANDOFF.md, planning/CHECKLIST.md, planning/reports/PREP-1.6.15.md, planning/reports/RELEASE-1.6.15.md
Output: (this commit)

# Do
Version bump to 1.6.15, release notes, build the NSIS installer. Installer check: silent-install to a %TEMP% test folder on desktop
2/3/4 (never over the owner's install, profiles or keys), confirm resources\vault\mm-vault.exe + .sha256 match, vault stays dark without
MM_KEY_VAULT=1, silent-uninstall, remove temp data. QA-1.6.15 report must say Result: done (drafts) first. Full npm test once.


## Runner 2026-11-18T11:53:54: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

