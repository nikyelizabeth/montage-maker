## STATE (updated 2026-11-19T22:16:00Z by cursor)
Last commit: (pending) PREP-1.6.16: 2nd wait — QA-1.6.16 still not done (cursor)
Done: none (prep not started — Depends unmet)
Next action: stop Result: waiting (2nd); Depends QA-1.6.16 still not done (held FIX-REVIEW-1.6.16-ml / H1 HIGH); manager should hold PREP until QA done (drafts)
Failing: none (not started)
Files in progress (uncommitted): planning/CODEX-TASK.md, planning/reports/PREP-1.6.16.md, planning/CODEX-LOG.md (wait docs only; ~430 unrelated dirty paths not ours)

# Task
Status: ready
Model: sonnet
Agents: claude-opus,cursor
Id: PREP-1.6.16
Release: 1.6.16
Lane: A
Size: small
Depends: QA-1.6.16
Output: e808731a7

# Goal
Release prep for 1.6.16, same as PREP-1.6.15: only after QA report says Result: done (drafts) (or its rerun does). Bump version to 1.6.16 (package.json + lock), changelog/What's new. NSIS installer check: install to %TEMP% on desktop 2, 3 or 4 (never over the owner's install, profiles or keys), check the vault hash and that the vault stays dark without MM_KEY_VAULT, then silent-uninstall and remove temp data. Do not commit or package untracked strays (native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/, Testing/). Full npm test once. Report planning/reports/PREP-1.6.16.md.
