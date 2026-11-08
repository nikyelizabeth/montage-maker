Task: QA-1.6.7 (continuation e)
Agent: Claude
Result: partial
Commits: harness loader fix (see git log, subject "QA-1.6.7e")

## Fixed
hw.ps1 `check` runs plain `node`, which loads `.ts` as CommonJS (the "does not provide an export named" error in QA-1.6.7d). hw.ps1 is owner-locked, so the two checks now `import '../../../test/ts-hooks.mjs'` and load their `.ts` modules with dynamic `await import(...)`: `planning/app/checks/codex-daw-soak.mjs`, `planning/app/checks/codex-music-visibility.mjs`. Other checks with static `.ts` imports (codex-audio-profile-unlock, codex-encrypted-lock-backlog, codex-project-forget-recording, f7-probe-app) have the same latent problem; fix when next run.

## Real output
- `hw.ps1 check codex-music-visibility.mjs`: 7/8 passed. FAIL "unwired inserts and group/return/folder creation controls are absent". Cause: the check is stale. Mixer.tsx now renders `mixer-add-send`, `mixer-add-group`, `mixer-add-return` and InsertStrip.tsx renders `insert-strip` (those features landed in 1.6.7), so the assertion no longer describes the product. Not a product bug; the assertion needs updating (or the controls must be gated if they are not meant to ship). Follow-up needed: confirm in MIDI/mixer task whether these controls are meant to be visible, then update the check.
- `hw.ps1 check codex-daw-soak.mjs`: null device 610 s: xruns 0, callbackOverruns 0, lost 0/0/0/0, nativePrivatePeak 49.7 MiB (growth 0.64 MiB, bound 64), runner RSS growth 23.5 MiB (bound 64), native CPU 10.1% of one core. Later phases of the script were still running when this report was written; not verified.

## Still unverified
Rest of soak phases, privacy/layout harness, real 1.6.6 project open, hardware items. No critical/high found.
