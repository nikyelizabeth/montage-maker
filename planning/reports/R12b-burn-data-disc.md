# R12b-burn-data-disc — report

Agent: claude-opus
Result: done (both checkpoints; the dialog that makes the burner reachable is the follow-up queue/3615db-R12b-burn-data-disc-b.md)

## What and why
Data disc burning (files and folders to a blank CD, DVD or Blu-ray, or an ISO image) reusing the audio CD burn service's PowerShell/IMAPI2 runner.

- `src/main/burnDataDisc.ts` (new)
  - `walkDataDiscSources` walks chosen files/folders (lstat; symbolic links skipped, never followed; each source at the disc root; 200 000 entries max).
  - `planDataDisc` (pure): name checks (invalid characters, duplicates case-insensitive, >127 chars refused), parents-first folder list, file systems ISO 9660 + Joliet + UDF, or UDF only when a file is >= 4 GiB, a name > 64 chars or depth > 8 (with a warning), label sanitised to 16 safe chars (`MONTAGE` default), size estimate (file data in sectors + 2 MiB + per-folder/per-file UDF entries) and smallest fitting disc (CD / DVD / DVD DL / BD / BD DL).
  - `DATA_BURN_SCRIPT`: IMAPI2FS.MsftFileSystemImage + MsftDiscFormat2Data. Lazily opened read-only IStream per file (one handle at a time, closed at EOF, file mtime passed through Stat), progress per whole percent of file data read, a file that shrank fails the read, a size change after planning is refused before writing (`changed`). Burn: blank media only (`MediaHeuristicallyBlank`, never erases, no multisession import), free-space pre-check, disc closed (`ForceMediaToBeClosed`), eject. Image mode: reads the result image in full and writes an ISO with `FileMode.CreateNew` (never overwrites).
  - `listDataBurners`, `writeDataDiscIso`, `burnDataDisc` (one burn at a time).
- `src/main/burnAudioCd.ts`: `runBurnScript` takes `script` and `noun` options (default = audio CD script and wording, unchanged behaviour), `parseBurnLine` understands `data-drives` / `data-image`; `DataBurner` type. Non-Windows message now "Burning discs needs Windows." (no test pinned the old text).
- Help: `docs/help/video/burn-data-disc.md` (marked "Not in the menus yet", like cd-master was), README link, COVERAGE row, offline help regenerated (123 pages).

## Commits
- 63fcb46eb cp1 data disc burn service
- (this commit) cp2 help + COVERAGE + report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/burnDataDisc.test.ts test/burnAudioCd.test.ts`: 13 pass, 0 fail, 2 skip (opt-in real tests) — after fixing one over-broad guard regex in my own test.
- `npm run test:imapi2 -- test/burnDataDisc.test.ts` (MM_IMAPI2_TESTS=1, real Windows IMAPI2, no drive): tests 15, pass 15, fail 0. Real ISO: `{"blocks":1376,"blockSize":2048,"fileSystems":7}` for 302 files in nested folders, estimate 3 897 856 B >= real 2 818 048 B; clip bytes, JSON marker and volume label found in the ISO; second write to the same ISO refused; `IMAPI2 data drives: {"ok":true,"drives":[]}`. The first real run showed my original 1 MiB overhead estimate was too low (real 736 blocks vs estimate 1 371 648 B); fixed before commit.
- `npm run typecheck`: clean.
- Full suite (once, before the last commit): `ℹ tests 5614 / pass 5603 / fail 1 / cancelled 0 / skipped 10`. The one failure: `test/automationWire.test.ts` "engine session: throttled, deduplicated, never interleaves two streams, re-sends after a restart" — `actual: ['setGraph','setAutomation','setAutomation'] expected: ['setGraph','setAutomation']` (timer-based, untouched by this task). Re-run alone: 5 pass, 0 fail. Not re-run as a third full suite (nothing was changed to fix it; flaky under --test-concurrency=8). The first full `npm test` run's output was truncated by the tool before the summary, so it was re-run once with a log file (the counts above).
- `npm run build`: ok.

## Not tested
- Burning a real disc: no optical drive on this machine (opt-in real-disc tests need the owner, MM_REAL_DISC_TESTS=1).

## UI self-review
No UI in this task (service + help only); the dialog and its harness shots are in the follow-up.

## Follow-ups
- planning/queue/3615db-R12b-burn-data-disc-b.md: IPC with opaque tokens, "Burn to disc..." dialog (File > Export), harness + shots, help update. Protected projects refused there.
- Watch: automationWire engine-session test flaked once under full-suite concurrency (owner of that module may want to widen its timing).

## Decisions
- Blank media only, disc closed, no multisession and no erase (safest; matches the audio CD burner).
- UDF-only fallback instead of refusing large files / long names (data is kept; user is told why).
- ISO image output added (same plan, no drive) because it is what the real test needed anyway and it gives a drive-less save path for the dialog.
- Help page in docs/help/video/ (data disc is not music-specific).

## Manager: delete
none
