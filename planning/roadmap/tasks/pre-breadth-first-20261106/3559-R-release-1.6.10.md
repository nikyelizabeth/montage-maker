# Task

Status: queued
Model: haiku
Id: R-1.6.10

Kind: release
Version: 1.6.10

## Goal
Release 1.6.10 DAW plugins and precision editing. Publishes automatically after QA-1.6.10 passes; the release script runs the full suite, typecheck, build and a smoke start of the built app.

## Rules
- Run only after `3557-QA-1.6.10` has passed. If QA failed, stop and write the failure to the report; do not release.
- Never touch the stable 1.2.0 checkout, `%APPDATA%\Montage Maker Stable`, the stable install, or real backups.
- Commit rule: when the release is done, commit any change on develop with a message in the style of git log ("1.6.10 release: R-1.6.10 ..."), after the relevant tests pass. Never leave finished work uncommitted.
