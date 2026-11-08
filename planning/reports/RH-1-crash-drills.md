# RH-1-crash-drills
Agent: Claude
Result: done
Commit: b5f53bd (develop)

## What
Fault-injection crash drills: `npm run drill:crash` (fixed seeds, ~15 s, 175 cases) and `-- --long` (random seeds, 567 cases, ~40 s).
Seven scenarios against real app code: project save+autosave, import journal, recording write/finish, render output (.part+rename),
library backup, library create, data migration + relaunch. Two crash models (kill, simulated power loss discarding unsynced bytes).
Details and limits: docs/RECOVERY-DRILLS.md. Code: scripts/drill/*, test/drill/drill.test.ts.

## Evidence
- `npm run drill:crash`: 175 cases, 168 crashes injected, 0 failures. `--long` (seeds 277049..277088): 567 cases, 0 failures.
- First run found 9/12 power-loss failures in data-migration: backup copies were written without fsync while the manifest vouched for them. Fixed in src/main/dataMigration.ts (writeAtomic); 0 failures after.
- Sensitivity: removing fh.sync() in writeAtomic made project-save fail 12/12 power seeds (reverted; atomic.ts unchanged in the commit).
- typecheck clean. drill test passes. `npm test`: 2303 tests, 2301 pass, 1 fail, rest 1 other not counted as pass.
  The failure, test/instrumentProtectedReopen.test.ts:44 ("zn1"), is a flake unrelated to this change: it asserts a 3-char string is absent from random base64 ciphertext; it passed when rerun alone. Follow-up: use a longer/non-base64-collidable marker (same family as MT-F1).

## Findings
See docs/RECOVERY-DRILLS.md: (1) fixed migration backup durability; (2) open minor: a take killed inside RecordingStore.begin() shows as "damaged"/readTrack ENOENT in recovery (no audio lost); (3) accepted: library backup copies not fsynced but verifyBackup always catches it.

## Deviations / notes
- Edited src/main/dataMigration.ts (one-line data-safety fix, allowed by the task's rules). Regenerated docs/MAP.md.
- Not covered: storage.ts backup rotation (imports Electron), real FFmpeg export kill, encrypted variants.
- Entry git status had dirty planning/app/checks/* files; left untouched and uncommitted.
