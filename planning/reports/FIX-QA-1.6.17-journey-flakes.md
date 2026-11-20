# FIX-QA-1.6.17-journey-flakes
Agent: Claude
Result: done

## What
Journey harness flakes diagnosed as harness races; no product race found.
- `planning/app/checks/combined-e2e-journey.mjs`, `daw-d18-journey.mjs`: the close / debugNull / configure / arm sequence now retries for up to 20 s. Each failure prints tries, the last error strings and the armed array. The check stays strict: all four calls ok.
- Root cause for check (2): `configure` returned `engine stopped` and the arms `engine not ready` right after `audio.close()` + `debugNull`. These are error replies. `rec.track` never returned ok with only one input armed, so there is no HIGH recording finding.
- `planning/app/checks/j1-stage4-footage.mjs`: the MIDI take poll goes from 12 s to 20 s. The failure now prints clips, track types, recorder status, the record button state and scratch file names. It did not recur in 3 runs, so the cause stays unconfirmed (only the short window was suspected).
- `daw-d18-journey.mjs` `openMixAs`: new flake in run 1 (`File` / `Export ▸` click on null after fixed 400 ms waits). It now retries up to 5 times and waits for the entry.
- `docs/FLAKY.md` updated.

## Tests
`npm run journeys`, 4 runs:
- Run 1 (diagnostics only, before the menu fix): daw-d18 27/28, `journey ran to the end` TypeError null click (menu). Stage 4 22/22. Reference production 58/58.
- Runs 2, 3, 4 (after the fix): 45/45, 22/22, 58/58 each. J1 5 passing / 5 possible.
- In run 2 the armed diagnostics showed `tries:2`, `errs:[{"c":"engine stopped","a":"engine not ready","b":"engine not ready"}]`, `armed:[true,true]`. The race is directly observed.
- No forced-failure run of the new diagnostics (the MIDI take diagnostics are untested in a real failure).
- No product code changed, so typecheck and the unit tests were not re-run.

## Notes
- The task's Owns says `combined-e2e.mjs`; the real file is `combined-e2e-journey.mjs`. I edited that.
- Follow-ups: none. If the MIDI take check fails again, read its printed diagnostics.
