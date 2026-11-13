# CODEX-REPORT — NATIVE-output-latency-ts-and-master-plugins
Agent: claude-opus
Result: done

Journey: no journey stage changes. Music Studio timing: a master limiter or a master VST3 is now reported as output latency, and the export drops it.

Full report: planning/reports/NATIVE-output-latency-ts-and-master-plugins.md

Change:
- PdcReport gains optional masterSamples/outputSamples. Older services: 0 / totalSamples. audioPdc and pdcDisplay forward and parse them, and a change in outputSamples alone is a change.
- The service sends pdcChanged whenever the output latency changes: setInsert on @master, a graph swap, or a master plugin.
- masterLatency() includes the latency of the hosted plugins on the master, so the export drops it from the pre-roll.

Tests: typecheck clean; audioPdc/pdcDisplay/protocol 26/26; build:native ok; pluginSlotService 11/11 (2 new); test-rt ALL PASSED; audioRenderNative 16/16; npm test 4304 tests, 4301 pass, 0 fail, 3 skipped; build ok; MAP regenerated.

Follow-ups: none.
