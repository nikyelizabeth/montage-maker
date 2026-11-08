# PQ-2 report: versioned documents and rolling backups
Agent: Claude
Result: done (this slice; deferred items below)

## What
Rolling project backups (N default 10, setting 1-50, daily snapshots, size cap, encrypted when encryption is on, sealed copies for protected files), writerVersion stamped on save, restore as a new copy (IPC + File > Restore from backup dialog), Preferences control, newer-format refusal and 1.6.6 compatibility tests, `npm run drill:restore`, docs/policies/data-formats.md, docs/DOWNGRADE.md, help page docs/help/video/restore-from-backup.md with two real harness screenshots, and `npm run help:shot` (scripts/copy-help-shot.mjs).

## Commits
cp1-cp12 earlier on develop; final: 64a7ed5 (cp13 help page, screenshots, help:shot script).

## Tests (actual output)
- `npm test`: tests 2365, pass 2364, fail 0, cancelled 0.
- `npm run typecheck`: clean. `npm run build`: built (main, preload, renderer).
- Harness check codex-restore-backup.mjs passed 4/4 earlier via hw.ps1 (shots planning/app/shots/pq2-restore-dialog.png, pq2-prefs-backups.png). The check file is in the gitignored planning/ tree.

## Deviations / deferred (not claimed done)
- The updater keeping the previous release for rollback, and pinning a last-known-good version, were not implemented (release tooling is off-limits to this task). Follow-up for the release lane.
- "Save a copy for the previous version" was not implemented. Restore-as-copy covers recovery.
- Library index, profile settings and journals have no formatVersion/writerVersion beyond the existing ones; the project format is covered. Follow-up.
- HANDOFF/CHECKLIST/MAP do not track PQ-2, so they were not edited.
- Full-vault encrypt-on-write path for rolling backups has limited test coverage (sealed copy and plaintext scan only).
