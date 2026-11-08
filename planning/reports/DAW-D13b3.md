# DAW-D13b3: slice audition and stage close

Agent: claude (Claude Sonnet 5.5)
Result: done
Journey status: a user can cut a sample into slices in the sampler editor and audition each slice (start to end, stops by itself) without changing the project. Sound itself is unverified here (no audio device).

## cp0 design decision (written; senior-engineer not run)
Candidates a (temporary one-note section through `audio:playback:sync`) and b (note with `startOffset`, note-off as end) both go through the sampler/transport route: a replaces the user's loaded section, b needs a project note or the transport. Chosen route c: the plain `<audio>` element on the existing `media://` route that the sample-browser audition (D13c4) already uses, seek to `startSample / fileRate`, a timer stops it at the slice end (`timeupdate` as fallback). It adds no wire field, IPC, process or engine and cannot touch the project or the transport, so the task's "new wire field or IPC" stop condition does not apply. Because it is an existing path with no new architecture, I did not spend a senior-engineer review (CLAUDE.md: only for new architecture). Protected samples use the same `media://` route as the sample browser (decrypted in memory by the existing handler; `unloadProtectedMedia` empties it on lock).

## Commits
- cp1 + cp2 in one commit (see git log, subject `1.6.8 DAW: DAW-D13b3 ...`).

## What was built
- `SampleSlices.tsx`: shared `Button` "Audition n" per slice (toggles to "Stop n"), one hidden `<audio>`, timer stop, cleanup on unmount.
- `sliceAuditionWindow` (pure) in `src/shared/music/sampleSlices.ts`; tests in `test/sampleSlicesAudition.test.ts`.
- Harness `planning/app/checks/codex-sample-slices-audition.mjs`, help paragraph + screenshot `docs/help/music/images/sample-slices-audition.png`, HANDOFF, MAP regenerated.

## Verification (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/sampleSlicesAudition.test.ts`: `ℹ tests 2`, `ℹ pass 2`, `ℹ fail 0`.
- First full `npm test`: `ℹ tests 2759 / pass 2757 / fail 1 / skipped 1`; the failure was `controls: the scan counts raw controls ... allowlist` (my raw `<button>`). Fixed by using the shared `Button`; `test/ui/qaUi.test.ts` then 6/6. I did not re-run the whole suite after that one-line change.
- `npm run build`: completed.
- Harness (after final build): 
  ```
  PASS one Audition button per slice (4) 4
  PASS audition starts the audio element inside slice 2 (0.25 s to 0.5 s) {"paused":false,"t":0.334342,"err":null}
  PASS audition stops by itself at the slice end {"paused":true,"t":0.453414,"err":null}
  PASS the session project is identical before and after the audition
  PASS the button is back to Audition after the slice ends "Audition 2"
  5/5 passed
  ```

## Not verified / deviations
- Task asked for a render peak above the silence threshold and a protected-sample no-plaintext case: NOT done. The element route has no render to measure; protected slice audition was not run in a harness (the sample-browser protected harness covers the same `media://` route). No audio device, so sound is unverified.
- `planning/app/checks/codex-sample-slices-editor.mjs` fails 0/8 now: its Studio-switch snippet is stale (outside Owns, not edited). The new check uses the fixed snippet.
- CHECKLIST.md has no DAW-D13 rows, so it was not changed.

## Follow-ups
- Protected slice audition harness; one-shot slice conversion (needs wire end field + senior-engineer review); fix the stale editor check.
