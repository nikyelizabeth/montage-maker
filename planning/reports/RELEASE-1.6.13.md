# Montage Maker 1.6.13 (private draft notes)

Artifact for PREP-1.6.13 / release-auto. Not a public release.

## What's new to try

- Pro DAW editing part 1 surfaces that landed on develop: Capture MIDI (retrospective MIDI into the arrangement), low-latency record mode with live latency readout, track presets / mix templates, offline clip processing, History panel, shortcut map files, and JKL shuttle polish.
- Labs record-safe / record-on-signal wiring (fixed to reach an already-armed strip) stays behind its Labs flag.
- Key vault binary ships in the installer under `resources/vault/` and stays dark unless `MM_KEY_VAULT=1`.

## Limits

- Private draft only. Browser real OS clicks check is ENVIRONMENT-BLOCKED (Bitdefender); must pass before any public release.
- Medium gallery visual polish remains in queue-hold; not blocking this draft.
- Note-repeat engine wiring is present but UI/TS send path may still be incomplete / dark where not exposed.
- Scarlett/ASIO soaks, macOS and Linux unverified; real disc burns and real outboard hardware inserts untested.
- ASIO stays off in release builds; FFmpeg public-safe profile gate and other senior-engineer public-build blockers from 1.6.11 still apply before any shared build.

## Gate

- QA Id: QA-1.6.13 (`Result: done`, private drafts only) — planning/reports/QA-1.6.13.md
- Prep: planning/reports/PREP-1.6.13.md
- QA product sha under test: `ba5af79ad` (package.json 1.6.13 from this prep)
