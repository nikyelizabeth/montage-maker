# Dependencies

Inventory of what ships in or builds Montage Mirage. Gate: `npm run audit:release` (QA runs it as a blocker).
Rules: pin/refresh within current majors only; never auto-accept breaking or security-sensitive upgrades; GPL/AGPL code needs a licensing review and owner agreement (see planning/roadmap/DECISION-2026-11-06-licensing-split.md).

## Bundled engines (checked 2026-11-06 by `npm run audit:release`)
| Component | Version | Source |
|---|---|---|
| Electron | 45.1.0 | npm devDependency `^45.1.0` |
| FFmpeg binary | release tag b6.1.1 | npm `ffmpeg-static` 5.3.0 |
| sharp | 0.35.5 | npm dependency |
| libvips | 8.18.7 (`sharp.versions.vips`) | bundled in `@img/sharp-win32-x64` |
| JUCE | 9.0.5 | vendored in `native/third_party/JUCE` (VENDORED.txt, JUCE.spdx.json) |

## Production npm dependencies
electron-updater ^6.8.11, ffmpeg-static ^5.3.0, ffprobe-static ^3.1.0, hash-wasm 4.12.0 (pinned), heic-decode ^2.1.0, immer ^11.2.9, sharp ^0.35.5.

## Checked advisories
| Date | Scope | Result |
|---|---|---|
| 2026-11-06 | `npm audit --omit=dev` | 0 vulnerabilities (info/low/moderate/high/critical all 0) |

Add a row each time the gate is run for a release. Advisories for Electron/FFmpeg/libvips/JUCE are not covered by npm audit: check the vendor release notes manually and record them here.

## Refresh log
| Date | Change |
|---|---|
| 2026-11-06 | Baseline recorded; no dependency was upgraded in this step (refresh within current majors still to do: `npm outdated` was not runnable in the unattended session). |
