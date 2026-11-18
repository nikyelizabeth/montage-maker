# Montage Maker 1.6.14 (private draft notes)

Artifact for PREP-1.6.14 / release-auto. Not a public release.

## What's new to try

- Pro DAW editing part 2 surfaces that landed on develop: sample pencil, record-safe / record-on-signal wiring, scale-aware piano roll, multi-clip MIDI edit, synced sample preview (source/project BPM ratio), inactive tracks (MIDI clips drop when inactive; plug-ins stay loaded), automation follows grouped clip moves, automation write to selection (guard points keep the curve outside the range), snap to transients, note repeat (host wire map by track id + pad path), and disk streaming for long samples.
- Key vault binary ships in the installer under `resources/vault/` and stays dark unless `MM_KEY_VAULT=1`.

## Limits

- Private draft only. Browser real OS clicks check is ENVIRONMENT-BLOCKED (Bitdefender); must pass before any public release.
- Medium gallery visual polish remains in queue-hold; not blocking this draft.
- Note-repeat test-hook gate (`__mmNoteRepeat`) deferred to queue-hold (L3); not a product high.
- Full `test:native` not completed during QA (hung `pluginScanNative` under multi-agent contention); Scarlett/ASIO soaks, macOS and Linux unverified.
- ASIO stays off in release builds; FFmpeg public-safe profile gate and other senior-engineer public-build blockers from 1.6.11 still apply before any shared build.

## Gate

- QA Id: QA-1.6.14 (`Result: done (drafts)`) — planning/reports/QA-1.6.14.md
- Prep: planning/reports/PREP-1.6.14.md
- QA product sha under test: `2af7e6945` (package.json 1.6.14 from this prep)
