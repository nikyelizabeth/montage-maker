# DAW-E3a2-service-integration-effect-inserts: hosted VST3 effects on track inserts

Agent: claude-opus
Result: done

Journey: Music Studio "effect plug-in on a track -> play -> plug-in crash -> Re-enable -> export" is newly possible for Trusted effects (sandboxed loading = 3530b). No regression: npm test 3962/3965 pass (0 fail, 3 skipped), test:native 92/94 pass (0 fail, 2 skipped), harness:inserts 16/16.

Full report: planning/reports/DAW-E3a2-service-integration-effect-inserts.md
