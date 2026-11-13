# FIX-release-native-build-asio-off
Agent: claude-opus
Result: done
Journey status: no journey change (build tooling only); unblocks R-1.6.10 build:native.
Summary: reproduced in a fresh ASIO-off build dir. The only errors were `C1060 compiler is out of heap space` in JUCE unity files (mm_host_stub_busy) under JUCE's `/MP`. There was no code or ASIO error and no untracked file dependency. scripts/build-native.mjs now retries an out-of-heap build once with `_CL_=/MP2` and adds `--build-dir=`/MM_NATIVE_BUILD_DIR, `--asio-off` and `--cl-mp=<n>`. A second fresh ASIO-off build passed, test:native 106 pass / 0 fail / 2 opt-in skips, the normal build passed, asioBuildConfig 8/8, typecheck ok, MAP regenerated. Full report: planning/reports/FIX-release-native-build-asio-off.md.
Entry note: working tree was already dirty on entry (planning/CURRENT-RULES.md, app shots, UX-ORGANISATION-MAP.md, RELEASE-MAP.md, deleted queue files, untracked test/j2kProbe.scratch.test.ts and native/audio-service/src/PluginHost.cpp.tail.txt); not committed by this task.
