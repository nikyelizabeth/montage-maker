# AI-credentials

Agent: Claude
Lane: A
Release: 1.6.18
Result: done
Date: 2026-11-20

## Journey status
No creator journey changed. No UI change; the renderer still calls the same IPC (`cloud:saveKey`, `cloud:removeKey`, unchanged signatures).

## CP1 - audit (before)
| Symbol (`src/main/ai/cloud.ts`) | Behaviour before | Gap for multi-provider |
|---|---|---|
| `saveCloudKey(config, key)` | writes ONE sealed `{v:1,config,key}` to `cloud.bin`, overwriting any earlier key | saving provider B destroyed provider A's key |
| `removeCloudKey()` | deletes the whole file | no per-provider revoke |
| `readStored()` | reads the single entry | no per-provider lookup |
| `sealerProblem()` gate | refuses on `basic_text`/unknown/unavailable keyring (platform.ts) | already correct, kept; covered by `safeStorageGuard.test.ts` |

Profile isolation: `file()` is `join(dataDir(), 'cloud.bin')`, the active profile's own folder, so keys are per profile by construction (S1).

## CP2 - what landed
- `cloud.bin` is now `v2`: `{ active, keys: { <provider>: { config, key } } }`, sealed as one blob with the existing `sealText` (OS credential path). No new storage path, no plaintext.
- `saveCloudKey` keeps other providers' keys, and the provider saved last becomes active (same behaviour the existing single-provider tests rely on).
- `removeCloudKey(provider?)`: no argument = delete everything (IPC unchanged); with a provider = revoke only that key, re-seal the rest, move `active` if needed, remove the file when the last key goes. If the sealer is unavailable at revoke time the file is deleted outright, so a revoked key is never left readable.
- `listCloudKeyProviders()`: provider ids only, never keys.
- v1 files are read as a one-entry v2 and upgraded on the next save (no data loss, no separate migration step).
- Unchanged: L7 protected-input refusal, consent dialog, no network call, no renderer change, `rawKeyBan` untouched.

## CP3 - secrets check
- Tests assert neither key appears in `cloud.bin` bytes nor in `CloudClient.status()` JSON.
- Keys are written only through `sealText`; nothing is logged (`log` only receives `sent`/`declined`); project files and renderer are untouched.

## Checks (real output)
- `npm run typecheck`: exit 0, no errors.
- `node --import ./test/ts-hooks.mjs --test test/cloud.test.ts test/rawKeyBan.test.ts test/safeStorageGuard.test.ts`:
  `tests 19 / pass 19 / fail 0` (3 new multi-provider tests in cloud.test.ts: both keys sealed + active + per-provider revoke; v1 file read then extended; per-profile folder isolation and revoke-without-sealer drops everything).
- Full `npm test`: `tests 6163 / pass 6153 / fail 0 / skipped 10`.
- `npm run build`: built OK (main, preload, renderer).

## Deviations / notes
- `npm run docs:map:check` reports MAP stale. The regenerated diff is only file counts (audio 98->99, tests 1021->1024, root files) caused by other uncommitted work in this tree; I added no files, so I did not commit MAP. Whoever lands those files should run `npm run docs:map`.
- Dirty tree on entry (planning screenshots/queue moves etc.) left uncommitted.
- No STATE block existed in CODEX-TASK.md on entry; I added one.

## Follow-ups
None. Next in DAG: AI-adapters / AI-provider-ui (use `listCloudKeyProviders` and `removeCloudKey(provider)`; wiring a per-provider IPC is for the UI task).
