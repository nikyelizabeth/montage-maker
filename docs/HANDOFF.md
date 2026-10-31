# Session handoff

Updated at each stage commit. Spec: [spec/2026-10-30-editing-release-and-library.md](spec/2026-10-30-editing-release-and-library.md); checklist: [CHECKLIST.md](CHECKLIST.md).

## Where things are
- Branch `phase-a` (from `master` at `cbb0dcb`, the export-estimate work).
- Build channels: `MM_CHANNEL=stable` at build time makes the stable build; anything else is the development build.
  - Stable: data in `%APPDATA%\Montage Maker Stable`, work folder `%TEMP%\montage-maker-work-stable`, default output `Videos\Montage Maker`.
  - Development: `%APPDATA%\Montage Maker Dev`, `%TEMP%\montage-maker-work-dev`, `Videos\Montage Maker Dev`, window title "Montage Maker Dev".
  - The original `%APPDATA%\Montage Maker` folder is used by neither build.
  - `MONTAGE_USER_DATA` still overrides the data folder (tests).
- Test harness (outside the repo): `%TEMP%\mm-test` scripts; isolated data `%TEMP%\mm-big\cmp`; outputs only in `%TEMP%\mm-big\out-cmp`.

## Completed
- A0: spec saved, checklist, this handoff, channel identity.

## Verification log
- A0: typecheck clean, 93/93 tests, build succeeds. Development build launched: app name and window title "Montage Maker Dev"; the test override `MONTAGE_USER_DATA` still wins. The stable build's paths are checked in B2 (packaged).

## Unresolved issues
(None yet.)

## Next steps
- A1 effect scopes and stable randomization.
