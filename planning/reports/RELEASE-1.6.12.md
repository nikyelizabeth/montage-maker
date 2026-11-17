# Montage Maker 1.6.12 (private draft notes)

Artifact for prep-1.6.12 / release-auto. Not a public release.

## What's new to try

- Mix and master work continued: modulation, snapshots, loudness/DME paths, convolution reverb, recording extras (loop polish, resampling, hardware inserts), CD/data disc and mastering-related surfaces that shipped behind existing flags on develop.
- Key vault binary ships in the installer under `resources/vault/` and stays dark unless `MM_KEY_VAULT=1`.

## Limits

- Private draft only. Browser real OS clicks check is ENVIRONMENT-BLOCKED (Bitdefender); must pass before any public release.
- Medium nightly visual baseline diffs (music/gallery/browser) remain in queue-hold; not blocking this draft.
- Scarlett/ASIO soaks, macOS and Linux unverified.
- ASIO stays off in release builds; FFmpeg public-safe profile gate and other senior-engineer public-build blockers from 1.6.11 still apply before any shared build.

## Gate

- QA Id: QA-1.6.12 (`Result: done`, private drafts only) — planning/reports/QA-1.6.12.md
- Prep: planning/reports/prep-1.6.12.md
- Base sha at QA re-run: `70905e08f` (package.json 1.6.12 from prep `c095907f1`)
