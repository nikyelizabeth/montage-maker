# Task

Status: queued
Model: sonnet
Id: PQ-2
Release: 1.6.7 DAW MIDI and instruments

## Goal
Versioned documents atomic migration and rolling backups. Inventory all persisted formats and implement formatVersion/writer version, unknown/newer safety, backup-before-migrate atomic verification, rolling N=10 +7daily size cap encrypted backups, restore-copy UI and downgrade documentation. Stage safely; no destructive broad rewrite.

Dependencies: existing save/autosave/backup/keyring. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.7, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
PQ-2 PROJECT FILE VERSIONING AND BACKUPS (release 1.6.7; must be complete before 1.6.11 Combined projects)
- Every persisted document (project, profile settings, library index, music/DAW data, journals) carries a formatVersion and the app version that wrote it.
- Opening a file written by a NEWER format: never modify it; offer read-only open where safe, otherwise a clear message naming the needed version. Never silently drop unknown fields (preserve them on save where the format allows, tested).
- Before every migration: automatic backup of the original, migration is atomic (write temp, verify, swap), failure leaves the original untouched.
- Rolling automatic project backups: on save/autosave interval, keep the last N (default 10, setting) plus daily snapshots for 7 days, size-capped, inside the profile; protected profiles keep backups encrypted with the profile key; Private Browsing keeps none.
- "Restore from backup..." UI listing backups with time and size; restoring creates a new copy and never overwrites without confirmation.
- Downgrade path: document what an older app version does with a newer file; test that 1.6.6 files open in 1.6.7 and that a 1.6.7 file opened by a simulated older reader is refused safely.
- Acceptance: migration crash-boundary tests, newer-version refusal test, backup rotation/encryption tests, restore test, no plaintext backup of protected content (scan).


This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
migration crash boundaries; newer refusal;1.6.6->1.6.7; simulated old reader; rotation/restore; no plaintext. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt RH-1): also (a) write docs/DOWNGRADE.md and enforce it with tests: newer-format files never modified by older code (read-only or clear refusal), pre-migration copies kept at least 30 days (encrypted in protected profiles), "Save a copy for the previous version" where the format allows, updater keeps the previous release for rollback and supports pinning a last-known-good version; (b) add an automated restore drill (restore from rolling backup and from pre-migration backup, re-migrate, reopen in every workspace used, compare content hashes) with multi-workspace and protected-profile fixtures, exposed as `npm run drill:restore`.
