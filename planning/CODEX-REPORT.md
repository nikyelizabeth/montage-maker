# DAW-E3e-live-hosted-instrument-audible: hosted instrument audible live

Agent: claude-opus
Result: done

Journey: instrument track with a VST3 instrument (sandboxed default) now plays live; master meter 0.25 in-app. The built-in synth plays live on real devices again (it was silent too). Crash/Re-enable unchanged. No stage regressed.

Full report: planning/reports/DAW-E3e-live-hosted-instrument-audible.md

- Cause 1 (native, all live sources): blocks rendered between instrumentPrepare (graph + sources) and instrumentActivate (host) latched ClockMismatch against the unset span, so routed stayed 0 forever on any running clock. Manual-clock tests never render there. Fix: sources stay dormant until the host's first span (HostShared.spanValid). instrumentStatus adds dormantRenders, sourceFailure and the plugin link counters.
- Cause 2 (main): a full playback sync while instruments play retired the host and nothing re-seeded it. Fix: re-seed at the playhead via locateWithInstruments. Test hook plugins:slot:testStatus.
- Tests: typecheck ok; pluginInstrumentNative 3/3 (manual exact float hash, paced 0.25); npm test 3976 / 3973 pass / 0 fail / 3 skipped; test:native 99 / 97 pass / 0 fail / 2 skipped; build + build:native ok; MAP current.
- In-app: harness:instrument 19/19 (master meter 0.25); --synth baseline 2/2.
- Manager review: commit 8d5adabc also swept in the pre-existing dirty planning files (`git commit -a` mistake; my reset was refused). Details in the full report.
