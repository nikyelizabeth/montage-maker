# Montage Maker 1.6.16 (private draft notes)

Artifact for PREP-1.6.16 / release-auto. Not a public release.

## What's new to try

- Music Video tools: Cut to beat (assists bar + dialog, one undo), Fit to length (target cards, keyboard bar strip, kept-part), and song Fit on montage soundtracks from the library analysis path.
- Music analysis upgrades: analyse-on-import, beat/tempo corrections with clear disabled reasons after hand-edited beats, chord UI polish, and Fit Apply that keeps clip keys.
- Save / Open exchange package (File › Export/Import, behind `musicStudio`): stems and MIDI round-trip; protected songs seal as MMENC2 under the area key; progress + cancel.
- Modulate picture (Labs): music-driven whole-picture and timeline-lane modulation with preview/export parity; Apply to Picture or a lane.
- Review-copy burn-in / watermark on export (aligned for ranged and part exports; watermark image picked in the export dialog; preview draws burn-in after picture modulation).
- Key vault binary still ships under `resources/vault/` and stays dark unless `MM_KEY_VAULT=1`.

## Limits

- Private draft only. Gallery visual mediums remain in queue-hold; not blocking this draft.
- Full `test:native` not completed during QA (contention / no QUIET); Scarlett/ASIO soaks, macOS and Linux unverified.
- ASIO stays off in release builds; FFmpeg public-safe profile gate and other senior-engineer public-build blockers from earlier releases still apply before any shared build.
- In-app Help › What's new catalogue still lists the 1.6.9 demo items; this RELEASE file is the release-notes source of truth for 1.6.16 (same pattern as 1.6.15 prep).

## Gate

- QA Id: QA-1.6.16-rerun (`Result: done (drafts)`) — planning/reports/QA-1.6.16.md / QA-1.6.16-rerun.md
- Also: REVIEW-1.6.16, FIX-REVIEW-1.6.16-ml, FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml, FIX-QA-1.6.16-design-tokens-burnin
- Prep: planning/reports/PREP-1.6.16.md
- QA product sha under test: `a60d737fa` / FIX `67a0eaaa8` (package.json 1.6.16 from this prep)
