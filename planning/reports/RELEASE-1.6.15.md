# Montage Maker 1.6.15 (private draft notes)

Artifact for PREP-1.6.15 / release-auto. Not a public release.

## What's new to try

- Music Video (Combined) wave: hits lane from the song energy curve (Apply Zoom/Flash/Swell), multicam takes synced to the song with angle switching at the playhead, and a dark combined export mix that sums the service music render with the finished video mix (sample-aligned).
- Music Video transport follower reliability: stop once per edge/locate (no heartbeat re-seeks), pre-roll holds at 0, yields to user shuttle, and keeps playing memory over one stale gap. REC badge and locate block clear if the audio service stops mid-take. Apply hits skips locked lanes. Nineteen Music Video assist/hits/takes/angle commands are in Ctrl K under Tools.
- Built-in FX editors/presets path and tempo-map wiring landed on develop; popover UI-scale / menu-focus polish for FX menus.
- Export estimate chips keep an accessible name from their visible text (no divergent aria-label).
- Key vault binary still ships under `resources/vault/` and stays dark unless `MM_KEY_VAULT=1`.

## Limits

- Private draft only. Browser real OS clicks check is ENVIRONMENT-BLOCKED (Bitdefender); must pass before any public release.
- Medium gallery visual polish remains in queue-hold; not blocking this draft.
- Full `test:native` not completed during QA (pluginScan contention); Scarlett/ASIO soaks, macOS and Linux unverified.
- ASIO stays off in release builds; FFmpeg public-safe profile gate and other senior-engineer public-build blockers from earlier releases still apply before any shared build.

## Gate

- QA Id: QA-1.6.15-rerun (`Result: done (drafts)`) — planning/reports/QA-1.6.15.md / QA-1.6.15-rerun.md
- Prep: planning/reports/PREP-1.6.15.md
- QA product sha under test: `069032932` (package.json 1.6.15 from this prep)
