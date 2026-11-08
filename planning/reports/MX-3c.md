# MX-3c — gain envelope in a PROTECTED project
Agent: Claude
Result: done

## What
New harness check `planning/app/checks/mx3c-protected-envelope.mjs` (isolated `MONTAGE_USER_DATA` under %TEMP%, `MM_ENABLE_LOCK=1`). Real app flow: new music project, 6 s tone clip, Alt+click draws an envelope, Ctrl+S, `project.protect(password, false, file)` seals the saved file, Mix as WAV, app restart, reopen through the real unlock dialog (password typed into `#proj-unlock-form`), second Mix as WAV, Remove / Undo / Redo.

## Result (verbatim from `planning/hw.ps1 check planning/app/checks/mx3c-protected-envelope.mjs`)
- pointsDrawn "2"; plainBeforeProtect true (file was plain before protecting, as expected)
- protect ok; sealedOnDisk true; plainGainEnvOnDisk false; pointsAfterProtect "2"
- jobs1 done, no error; enc1 `Env mix.wav.mmenc` 1728524 bytes; plainWav1 false (no plaintext WAV)
- unlockDialogSeen true; open "opened"; pointsAfterReopen "2"
- jobs2 done; enc2 `Env mix.wav.mmenc` 1728524 bytes; plainWav2 false; rendersSameSize true
- pointsAfterRemove null, pointsAfterUndo "2", pointsAfterRedo null
- finalPlainGainEnvOnDisk false

No gap found, so no product code changed; no fix commit needed. Parity (per manager decision): two renders of the reopened/sealed project equal in size, plus the MX-3b unprotected sha proof; the encrypted file is not compared byte by byte. Note both renders write the same output path, so render 1's size was captured before render 2 overwrote it.

## Checks not run
Typecheck/full npm test not run: only a harness check was added, no source changed (full suite passed at MX-3b: 2719/0).

## Notes
`planning/CODEX-TASK.md`, `planning/CODEX-LOG.md`, `ux-click-count.mjs` and queue deletions were already dirty on entry (runner); I did not commit those. help page `docs/help/music/basics.md` needs no change (claim unchanged).

Follow-ups: none.
