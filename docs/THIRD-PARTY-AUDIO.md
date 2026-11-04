# Third-party audio components

Living list for the DAW work. Source for all rows: `planning/roadmap/AUDIO-LICENCES-2026-11-04.md` (pages fetched by the planner on 2026-11-04 15:05 PT; the unattended run had no network). Rows marked **not fetched** must be verified before shipping. Decision record: `docs/spec/2026-11-04-daw-engine-adr.md`. Nothing is redistributed yet: no audio component is in a released build.

| Component | Version | Licence | URL read (date) | Obligations | Redistributed | Notice text needed in About |
|---|---|---|---|---|---|---|
| JUCE (chosen engine core) | 9 (EULA published 17 Jun 2026, page modified 20 Aug 2026) | JUCE 9 EULA, tiered by revenue over the previous 12 months: Starter up to $20,000 free; Indie up to $300,000 ($40/month or $800 perpetual per user); Pro unlimited ($175/month with 12-month minimum, or $3,500 perpetual per user) | https://juce.com/legal/juce-9-licence/ (2026-11-04) | Buy the right tier before commercial sale above Starter limit; §1.10 stop distributing if a subscription lapses without a perpetual purchase; §1.17 do not distribute the Framework on its own; §2.3 do not place it under source-disclosing licences; §10.2 JUCE may publicise our use (opt out via info@juce.com). No splash screen requirement stated on the page read. No AGPL option relied on. | Yes, compiled into the audio service (from 1.6.5 B1) | Exact wording **not fixed**: check the EULA/branding terms when purchasing; At minimum credit "Built with JUCE" if the licence requires it (unverified) |
| Tracktion Engine (rejected for now) | n/a | "GPL/Commercial"; GPL-3.0 option unusable in a closed app; commercial tiers, price not fetched | https://github.com/Tracktion/tracktion_engine/ (2026-11-04) | Would need its own commercial licence plus JUCE | No | None (not used) |
| Steinberg VST 3 SDK | tag **not recorded** (pin at B1) | MIT, copyright Steinberg Media Technologies GmbH | https://github.com/steinbergmedia/vst3sdk/blob/master/LICENSE.txt (2026-11-04) | Include the copyright and permission notice in all copies. VST name/logo usage needs Steinberg's separate guidelines (not fetched). | Yes, when plugin hosting ships (1.6.8) | The MIT notice text verbatim; "VST is a trademark of Steinberg Media Technologies GmbH" only after the guidelines are read |
| Steinberg ASIO SDK | not fetched | Believed GPLv3 or a proprietary Steinberg agreement; **unverified** | not fetched | Do not enable ASIO in a release before a signed agreement and the trademark/notice rules are read | No (WASAPI needs no SDK) | Unknown until read |
| miniaudio (fallback only) | not fetched | Believed public domain / MIT-0; **unverified** | not fetched | Verify before use | No | Unknown |
| RtAudio / PortAudio (not chosen) | not fetched | Believed MIT-like; **unverified** | not fetched | n/a | No | None |
| cpal (not chosen) | not fetched | Believed Apache-2.0 / MIT; **unverified** | not fetched | n/a | No | None |
| CLAP (later format) | not fetched | Believed MIT; **unverified** | not fetched | Verify before adding | No | Unknown |
| LV2 (later format, Linux) | not fetched | Believed ISC; **unverified** | not fetched | Verify before adding | No | Unknown |

Transitive dependencies of the chosen option (JUCE service): VST3 SDK (MIT); optional ASIO SDK (pending); operating-system libraries (WASAPI/MM on Windows; CoreAudio/CoreMIDI on macOS; ALSA, optionally JACK, on Linux). Versions are filled in when B1 vendors the sources. Audio encoders (MP3, AAC, FLAC) are not decided and not listed.

## Vendored and toolchain (DAW-B1b, 2026-11-04)
- **JUCE 9.0.5**, vendored at `native/third_party/JUCE` (owner's download; see its `VENDORED.txt`, `LICENSE.md`, `JUCE.spdx.json`). Starter tier (free while revenue < $20,000); nothing bought. Modules linked by `native/audio-service`: juce_core, juce_events, juce_audio_basics, juce_audio_devices (WASAPI shared; DirectSound, ASIO, web browser, curl, MP3 disabled).
- **Toolchain on the dev machine:** CMake 4.4.5; Visual Studio 17 2022 Build Tools, MSVC 19.38.33133 (cl.exe 14.38.33130), Windows SDK 10.0.22621.0. CMake's Visual Studio generator finds MSVC itself.
- Build: `npm run build:native` → `native/audio-service/build/Release/mm-audio-service.exe`; tests: `npm run test:native`.
