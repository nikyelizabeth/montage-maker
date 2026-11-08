Task: FIX-native-sdk-build
Result: done

Changes: scripts/build-native.mjs retains normal CMake builds and adds a narrowly triggered Windows fallback for MSBuild's denied per-user Microsoft SDK scan. Finds already installed MSVC/Ninja via vswhere, initializes the compiler environment without logging it, performs a full CMake build in build-ninja, verifies all four executables, then copies them to the usual development/packaging locations. Added generated-directory ignore and build documentation; updated benchmark build limitation to record the resolved complete build.

Commits: 74e4efc - 1.6.6 fix: build native targets with installed Ninja when SDK discovery is denied (Codex).

Checks: complete npm run build:native passed, compiling JUCE helper, service and RT/recording/DSP tests; native service suite 39/39 and recording integration 14/14 passed on fresh outputs; typecheck and app build passed; full npm test 2170 passed, 1 skipped. Existing DSP test numeric conversion warning and app dynamic import warnings remain.

Codex decision: Use the already installed compiler and system SDK through Ninja rather than change SDK permissions or skip build checks. The fallback applies only to the observed MSB4184 access-denied SDK-discovery failure, fails if installed tools are absent and never downloads anything. All targets must build before binaries are copied. No release scripts changed.

In-app checks: none; build tooling only.
Manual checks needed: none. Non-Windows keeps the original path and was not run.

