# Task
Status: queued
Model: sonnet
Id: SEC-hardening-electron-ffmpeg-capture-dumps-e
Release: 1.6.11
Lane: A
Size: small
Depends: SEC-hardening-electron-ffmpeg-capture-dumps-d
Owns: planning/reports, docs/SECURITY.md, tests
Must-not-touch: encryption formats, key handling, public release/signing (owner), export defaults, FFmpeg build, `dist:stable`

# Manager decisions (already made)
- Whitelist for local FFmpeg inputs is done in -d (`withLocalWhitelist`, test/ffmpegProtocolWhitelist.test.ts). Direct spawn sites (benchmark, library embedder/analyse) are deferred there; routing them through localArgs is optional.
- FFmpeg restricted-token launcher stays DEFERRED.

# Checkpoints
1. Packaged check (dev channel `npm run dist` only, never `dist:stable`): `npx @electron/fuses read` on the built exe (RunAsNode/NODE_OPTIONS/inspect off; asar-only, integrity, cookie encryption on); start the packaged app with isolated MONTAGE_USER_DATA under %TEMP%; confirm Browser cookie encryption works, guest wipe and llama watchdog start via `--mm-helper`; lock screen excluded from a screenshot (capture protection default on) while the unlocked app is still capturable. Done when the report has the verbatim `fuses read` output and helper/capture results; update the "Open" line in docs/SECURITY.md.
2. Optional: route library embedder/analyse/benchmark FFmpeg spawns through `localArgs` so the whitelist applies; update the SITES table in the test. Done when ffmpegProtocolWhitelist + library tests pass.
Proof: report planning/reports/SEC-hardening-electron-ffmpeg-capture-dumps-e.md.
