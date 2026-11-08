Task: RM-human-developer-guide
Result: done
Creator journeys: unchanged; human operational independence improves through real tool/build/package verification, not a newly passing creator stage.
Changes: DEVELOPER-GUIDE with actual tool versions, setup/build/test/debug/release/recovery/module guidance; read-only cross-platform verify-dev-env script registered verify:dev; generated MAP; historical manual release instructions explicitly superseded.
Commits: 0221f0c Docs: human developer guide and read-only environment verification (Codex).
Checks: verify:dev0 missing/failed; Node24.17.0/npm11.13.0/Electron45.1.0/CMake4.4.5/JUCE9.0.5/FFmpeg6.1.1/MSVC19.38.33133.0 cached evidence plus actual build. Typecheck/build/native build passed. Native integration42/42; RT ALL PASSED including no allocation. Full JS2192passed/1skip/0failed,40067.2872ms. Development npm run dist completed, token scan OK, packaged audio service1697792bytes; installer not installed, no upload. Map freshness/diff checks pass. Logs codex-dev-guide-*.
Codex decision: do not replay a duplicate stable release or clean-clone/dependency installation just to verify a guide. All listed check/build/test/map/dev-package commands actually ran; clean-machine setup, debugger attach, Xcode/GCC and stable release are explicitly not newly executed/verified. Existing1.6.6 release-auto result is historical evidence only. Development packaging used existing build tooling and fetched/extracted its Electron packaging archive, without installing the generated app. No accounts/purchases/credentials or manual stable checkout work.
Manual limits: clean-machine reproducibility and other platforms require their later real drill/CI. No silent claim of operational independence on those platforms.
Next: UX guidelines3412q.
