## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) cp3 fresh.mjs music open wait + report; before it ce1558b2 cp1+cp2
Done: cp3 (fresh.mjs open({music}) waits on recent[0]+live music project; arch perf check uses it; perf:arch PASS on rerun), cp4 (npm test 3241/3242 pass, 1 skipped; typecheck clean), cp1 (cause = 72021384 UX-never-lose-work-b cp5: session write debounce 1 s -> 60 s; trailing debounce + per-revision cancel in App.tsx starved the write under continuous editing: pre-fix harness 13 edits/91 s = 0 session writes), cp2 (debouncedSave maxWait + App.tsx effect split; test/debouncedSave.test.ts 4 pass, starvation test failed before; harness planning/app/checks/session-new-music-recovery.mjs 6/6 PASS on fixed build, 5/6 on old build)
Next action: none (task done; report planning/reports/INVESTIGATE-session-null-for-new-music-project.md).
Failing: none
Files in progress (uncommitted): none (planning/ files dirty from other work, not mine)

# Task

Status: done
Output: ce1558b2 + final cp3/report commit
Model: opus
Agents: claude-opus
Id: INVESTIGATE-session-null-for-new-music-project
Release: 1.6.11
Lane: A
Size: small
Depends: none
Owns: planning/app/checks/lib/fresh.mjs (open({music:true}) wait), the session/autosave code path found to be at fault (bounded fix only), tests
Must-not-touch: project file format, encryption/protected-media paths (report only if implicated), native/, visible UI

# Goal
Found by ARCH-B1, 2026-11-10. In the built app (MM_TEST_HOOKS harness, isolated data), `window.api.getSession()` returns `null` for at least 10 s after Home â€º New music â€º Create. Then `startMusicProject` loads the project and the studio pill shows "Music studio".
- On 2026-11-09 the arch perf check read `getSession().project.music` after 2.2 s.
- `fresh.mjs` `open(file, { music: true })` waits for `getSession().filePath`, so every harness check that uses it fails ("The project did not open") even when the project did open.
Find out whether this is only a test-API change, or whether unsaved new music work is no longer in the recovery session. Losing unsaved new work after a crash would be a data-loss bug.

# Checkpoints
1. Reproduce and explain. Done when the report names the exact code path (session write trigger, autosave debounce or `projectLoaded` guard) and states with evidence whether crash recovery restores an unsaved new music project. Evidence: a harness run that creates one, edits it, kills the app and restarts.
2. If recovery is broken: make a bounded fix plus a unit test for the session write rule. Done when the new test fails before the fix and passes after, and the harness restart from cp1 restores the song.
3. Harness: make `fresh.mjs` `open({music:true})` wait on something that is true in current builds. Done when `planning/app/checks/arch-audit-perf-baseline.mjs` can use `app.open(h.file, { music: true })` again and `npm run perf:arch` still passes.
4. Commit rule: one commit per checkpoint. Typecheck plus the targeted tests before each. Full `npm test` before the last commit.

# Manager decisions (already made by ARCH-B1)
- The arch perf check works around the problem: it reads the song from `window.__mmPreview` after switching to Video and opens the heavy project with the media-based wait. Keep that until cp3 lands.
- If cp1 shows that recovery of unsaved new music work is lost, it is a data-loss bug: fix it here (cp2), never defer it.
