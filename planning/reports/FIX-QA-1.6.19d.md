# FIX-QA-1.6.19d report
Agent: Claude
Result: done

## Findings
- Full run with `--test-reporter=spec --test-reporter-destination=%TEMP%\mm19d-run1.txt` hung (10 min tool timeout). The spec file showed 109 results and `✖ CLAP unit in the real plugin host` with: `after kill: ready, crashes 0, restarts 0` and FAILs at `clap_host_test.cpp:115/116/118`. Files pluginSlotService and pluginScanNative never reported.
- Run alone, pluginSlotService: 11 pass, 0 fail; pluginScanNative: 7 pass, 0 fail, 1 skipped (real plugins). So the stall followed the failed CLAP crash-isolation check; the stalled file itself is the CLAP host test path (the run did not end after it failed).
- Cause (test-side): `slot.kill()` is asynchronous; after `Sleep(100)` `poll` could still see the old host alive, so the crash was not detected.

## Change
`native/audio-service/test/clap_host_test.cpp`: open the old host process before `slot.kill()` and wait (max 5 s) for it to exit before `poll`. No product code, no assertion weakened.

## Tests (real output)
- `npm run build:native`: ok.
- Full list, quiet/file spec reporter, run 1: tests 128, pass 126, fail 0, cancelled 0, 53.7 s.
- Run 2: tests 128, pass 126, fail 0, cancelled 0, 60.6 s.

## Follow-ups
None. FLAKY.md updated.
