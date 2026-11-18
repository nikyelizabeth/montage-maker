## STATE (updated 2026-11-18T19:53:18Z by cursor)
Last commit: (this commit) PREP-1.6.15 2nd wait on FIX-REVIEW-1.6.15-ml + QA-1.6.15-rerun (cursor)
Done: none (Depends unmet; 2nd wait)
Next action: wait for FIX-REVIEW-1.6.15-ml (queue/0100z2a) then QA-1.6.15-rerun Result: done (drafts); only then version bump + NSIS prep
Failing: none (prep not started)
Files in progress (uncommitted): none for this task; entry dirty (do not commit): planning/app/shots/fx-editors-cp3-*.png, planning/app/shots/qa-ui/*, planning/reports/FLAKY-CANDIDATES.md, planning/reports/qa-ui-1.6.14.md, deleted planning/queue* leftovers, untracked Testing/, native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/

# PREP-1.6.15

Id: PREP-1.6.15
Status: ready
Model: sonnet
Agents: claude-opus,cursor
Release: 1.6.15
Lane: A
Depends: QA-1.6.15-rerun, FIX-REVIEW-1.6.15-ml, FIX-QA-1.6.15-estimate-btn-a11y
Owns: package.json/package-lock.json version, planning/HANDOFF.md, planning/CHECKLIST.md, planning/reports/PREP-1.6.15.md, planning/reports/RELEASE-1.6.15.md

# Do
Version bump to 1.6.15, release notes, build the NSIS installer. Installer check: silent-install to a %TEMP% test folder on desktop
2/3/4 (never over the owner's install, profiles or keys), confirm resources\vault\mm-vault.exe + .sha256 match, vault stays dark without
MM_KEY_VAULT=1, silent-uninstall, remove temp data. QA-1.6.15 report must say Result: done (drafts) first. Full npm test once.
