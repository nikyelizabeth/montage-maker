# INVESTIGATE-session-null-for-new-music-project — report

Agent: claude-opus
Result: done
Commits: ce1558b2 (cp1+cp2), plus the final cp3 commit (fresh.mjs, arch perf check, report)

## Journey status
Music Studio "new song → keep working → crash → restart" recovery: was BROKEN under continuous editing (a data-loss bug), now FIXED and checked in the built app. Idle new projects were never affected.

## cp1: cause (exact code path)
- `72021384` (UX-never-lose-work-b cp5, 2026-11-10 04:35) changed the session autosave delay in `src/renderer/src/App.tsx` (`createDebouncedSave(..., 1000)`) to `autosaveDelayMs(settings.autosaveSeconds)`, which defaults to **60 s** (`src/shared/autosavePolicy.ts`).
- ARCH-B1's "getSession() null for ≥10 s after New music" is that interval: the first session write comes 60 s after the project is created. It is not a renderer/test-API change.
- **The real risk:** `debouncedSave` is a pure trailing debounce, and the App.tsx effect on `[doc.revision, …]` **cancelled and rescheduled** it on every revision. Any edit within 60 s of the previous one pushed the write back again. A user who keeps working **never** got a recovery session, so a crash lost everything since the last idle minute, however long they had worked. With the old 1 s delay this barely mattered; at 60 s it is data loss.

Evidence (harness `planning/app/checks/session-new-music-recovery.mjs`, built app, isolated data, default 60 s interval, hard kill = no graceful quit):

| Scenario | Old build (pre-fix) | Fixed build |
|---|---|---|
| New music (BPM 137), idle: session appears | at 60 s | at 55 s |
| Hard kill + restart restores the song | PASS (BPM 137 restored) | PASS |
| 13 mute toggles, 7 s apart (91 s of continuous edits): session written during burst | **FAIL: 0 writes in 91 s** | PASS: written at 63 s sample (after toggle 9) |
| Hard kill after the burst: restored = last session write | restored state from before the burst | PASS (mute = true, BPM 137) |

Result JSON: `planning/app/shots/session-new-music-recovery.json` (fixed build run).

## cp2: fix
- `src/renderer/src/store/debouncedSave.ts`: optional `maxWait`. A second timer starts at the first unsaved `schedule()`; rescheduling never moves the write past it. `flush`/`cancel` clear both timers. Callers without `maxWait` behave as before.
- `src/renderer/src/App.tsx`: `maxWait` = the autosave interval. The cancel-on-cleanup moved to its own effect on `[doc.ready, unlocked]`, so a new revision no longer cancels the pending write. The flush-on-lock/quit effect and its ordering are unchanged (declared before both).
- Meaning of the setting is now what Preferences says: a crash loses at most one interval of work.
- Test: `test/debouncedSave.test.ts`. The new starvation test failed before the fix (`0 !== 3`) and passes after. `node --import ./test/ts-hooks.mjs --test test/debouncedSave.test.ts test/autosavePolicy.test.ts` → tests 6, pass 6, fail 0.
- Touched modules: renderer store helper (debouncedSave), App session autosave wiring. Not touched: project format, encryption/protected paths (protected projects still skip via `projectLockRef` / `onFlush`, unchanged), native, visible UI.

## cp3: harness
- `planning/app/checks/lib/fresh.mjs` `open(file, { music: true })` now returns when `getSession().filePath === file` (old signal, still accepted). It also returns when **`getSettings().ui.recent[0] === file`**, no dialog is open, and a music project is live (`__mmPreview.project.music` or the Music lanes/mixer). The open writes `recent` to settings within ~0.4 s.
- `planning/app/checks/arch-audit-perf-baseline.mjs` uses `app.open(h.file, { music: !!music })` again. The song read via `__mmPreview` (manager decision) stays, because it reads within 5 s, before the 60 s session write.
- `npm run perf:arch`: the open worked in both runs (no "did not open", no notes). First run: one budget FAIL, `scroll fps video: 23.7 vs baseline 26 (limit 24.7)`. Rerun: **`perf:arch PASS (D6 budgets)`** (video 25.9 fps; all other rows PASS both times).

## Full checks
- `npm run typecheck`: clean.
- `npm test`: tests 3242, pass 3241, fail 0, cancelled 0, skipped 1.
- `npm run build`: built (used for both harness runs).

## Deviations / risks
- The first perf:arch run missed the video scroll budget by 1 fps. Possible cause: the session write now happens once per minute during continuous activity, where before it was starved. That costs a structured clone/IPC of the whole project. For the heavy project (100×12 panels) it could land inside a 3 s scroll window. The rerun passed, so this is not shown to be a regression. If it recurs, a follow-up could move the session serialisation off the interactive path (e.g. `requestIdleCallback`). Not queued: no evidence beyond one run.
- cp1 and cp2 were committed together (one commit): the evidence and the fix share the harness file.

## Follow-ups
None required.
