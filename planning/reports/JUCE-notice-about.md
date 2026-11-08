Task: JUCE-notice-about · Result: done

Changes:
- src/shared/notices.ts: added JUCE entry ("Built with JUCE 9.0.5", JUCE 9 EULA, Starter tier, as-is warranty line, juce.com links). Rendered by the existing "Licences and third-party software" list in Updates. Existing notices untouched.
- test/notices.test.ts: new test that the JUCE text is present, existing notices are kept, no VST notice.
- docs/THIRD-PARTY-AUDIO.md: marked the "JUCE notice must be added" open item as done.

Commits: b881114 1.6.5: JUCE-notice-about ...

Checks: typecheck clean; test/notices.test.ts 2/2 pass. Full npm test/build not run (small change, not a stage end).

Deviations / open questions:
- VST3 SDK notice not added: native/audio-service links no VST3 code (no juce_audio_processors); add it with plugin hosting (1.6.8).
- Wording is not fixed by the licence text vendored in the repo (LICENSE.md has no attribution clause). The EULA page itself was not re-read; the owner should confirm the Starter-tier branding terms (the OPEN item in THIRD-PARTY-AUDIO.md still applies).
- The notices live in the Updates dialog (the app's only licences view), not a separate About window.

In-app checks: none (text rendered from the list; unit test covers the text).

Manual checks needed: open Updates → "Licences and third-party software" and confirm the JUCE line appears.
