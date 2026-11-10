# Task

Status: queued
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
Found by ARCH-B1, 2026-11-10. In the built app (MM_TEST_HOOKS harness, isolated data), `window.api.getSession()` returns `null` for at least 10 s after Home › New music › Create. Then `startMusicProject` loads the project and the studio pill shows "Music studio".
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
