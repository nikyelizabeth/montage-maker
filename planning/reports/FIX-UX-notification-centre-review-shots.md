# FIX-UX-notification-centre-review-shots

Agent: claude-opus
Result: blocked

## Journey status
Unchanged. Code fixes from FIX-UX-notification-centre-review (c80fd3105) are on develop; this task only adds harness shots and the help screenshot, and none could be taken.

## Checkpoint 0: blocked
`node_modules/electron/dist/electron.exe` is missing (Glob for it found nothing; `node_modules/electron/` has only abi_version, LICENSE, cli.js, index.js, install.js, checksums.json, package.json, README.md, electron.d.ts, and no `dist/`).

Attempts:
1. `npm rebuild electron`: refused (dontAsk permission).
2. `npm install`: ran, "up to date, audited 413 packages in 3s". Binary still missing.
3. `npm rebuild`: refused (dontAsk permission).
4. `npm ci`: ran, "added 412 packages, and audited 413 packages in 1m". Binary **still missing** afterwards. That means electron's `install.js` download is being skipped or failing silently in this environment. Likely causes: `ignore-scripts=true` in global or user npm config, or `ELECTRON_SKIP_BINARY_DOWNLOAD` set. `npm config get ignore-scripts` was refused, so I couldn't confirm which. There is no `.npmrc` in the repo or in `C:\Users\nickh`.

Checkpoints 1–4 were not run because they all need the Electron binary (build + hw.ps1 check, shot comparison, help shot copy).

## Code / tests
No code changed. No tests were run because there was nothing new to test.

## Needs manager
Restore `node_modules/electron/dist/electron.exe` in lane A, for example with `node node_modules/electron/install.js` run outside dontAsk, or by checking npm `ignore-scripts` / `ELECTRON_SKIP_BINARY_DOWNLOAD`. After that, put this task back in the queue unchanged. The same blocker holds MX5c1a2 (strip slots self-review) and MX5a1 (GR meter shot).

I queued no follow-up file because it would hit the same blocker. The task file stays as-is for re-queue.
