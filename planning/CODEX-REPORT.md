# CODEX-REPORT: R12b-strip-sidechain-finish

Agent: claude-opus
Result: done

Journey status: Music Studio mix journey gains "duck music under a voice" end to end (Key source picker → playback → mix and stem export ducked → one-step undo); no passing stage regressed (npm test 0 fail).

Done: cp1 ffef86da1 (automated keyed chain 64/333/4096 + 0/3 workers + live == offline; stems keep the key: key follows the full-mix source via stemsKey.ts key-only tracks, rt fixture == full mix, native keyed stems sum to the mix within 1 LSB, music stem ducked 11.50 dB; keyed vs unkeyed soak 0 xruns, synthetic not QUIET; test:native 126 pass/0 fail/2 skip), cp2 deb212ed3 (Key source picker, one undo step "Set key source", not-playing reason, K mark), cp3 (harness strip-sidechain-key passAll 1366x768 + 1440x900: export ducked 19.65 dB, 0.00 dB after Ctrl Z; 14 theme shots; help "Duck music under a voice").

Tests: test:rt ALL PASSED, test:pdc passed, test:native 128/126/0 fail/2 skip, npm test 5322 tests 5314 pass 0 fail 8 skip, typecheck clean, build ok.

Deviations: minimal edits outside Owns for the stem decision (audioPlayback.ts sectionToGraph keyOnly arg, audioPump.ts, audioPlaybackIpc.ts stem job, audioStemsNative test); docs/MAP.md dirty on entry, not regenerated/committed. Details and follow-ups: planning/reports/R12b-strip-sidechain-finish.md. UI review 3712aab1 already queued.
