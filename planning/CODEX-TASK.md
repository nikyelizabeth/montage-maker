## STATE (updated 2026-11-18T10:42:00Z by cursor)
Last commit: (this commit) FIX-unstage-stray-musicVideo report; no product tree change
Done: unstaged 4 AD musicVideo index entries; path clean; lint:boundaries PASS; full npm test 5925/5915/0 fail/10 skip; report written; Status done
Next action: stop (task complete)
Failing: none
Files in progress (uncommitted): none

# 3802y FIX: unstage the stray src/renderer/src/musicVideo/ files (index only)

Id: FIX-unstage-stray-musicVideo
Status: done
Model: haiku
Agents: claude-opus,cursor
Release: 1.6.15
Lane: A
Size: tiny
Depends: none
Overlap-ok: yes
Owns: git index entries under src/renderer/src/musicVideo/ only, planning/reports/FIX-unstage-stray-musicVideo.md
Must-not-touch: everything else (no product code changes)

# Why
An earlier R13-CM-wave1 run left 4 files staged as new under src/renderer/src/musicVideo/ (MusicVideoAssists.tsx, assistState.ts,
cmWave1.ts, musicVideoAssists.css). The real, committed files live in src/renderer/src/store/musicVideo/ and
src/renderer/src/components/musicVideo/. The stray copies broke lint:boundaries + npm test and made R14-transpose loop ~190 times.
The manager already moved the stray worktree files to planning/_to_delete/stray-musicVideo-0218/ (kept, not deleted).

# Do
1. `git status --short src/renderer/src/musicVideo` â€” expect 'AD' entries.
2. `git restore --staged src/renderer/src/musicVideo` (index only; nothing deleted). Confirm `git status` is clean for that path.
3. Run npm run lint:boundaries and full npm test once; both must pass. No commit needed unless a tracked file changed.
4. Short report. Then R14-transpose is done (manager set it); R14-transpose-b follow-up text is in planning/reports/R14-transpose.md.
