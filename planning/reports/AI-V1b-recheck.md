Task: AI-V1b-recheck · Result: done

Changes:
- `docs/HANDOFF.md`: Verification log entry for the recheck. No source code changed.
- `planning/app/checks/ai-v1b-*.js` (gitignored): the in-app check scripts.

Commits: 9253a8c AI: V1 recheck with quality media

Checks: typecheck, `npm test` and the covering tests not run, because no code changed (`npm run build` was run only to start the test instance and succeeded).

Agent findings: none consulted.

Deviations / open questions:
- Thresholds are fine for the quality media, so none were tuned.
- Near-duplicate group list has no UI yet (the Find duplicates dialog is exact-only; `groupNearDuplicates` is only called from tests). I checked it from the stored hashes instead: sharp-photo and near-dup-of-sharp-photo both have dHash `1818181818181818` (distance 0) and different file sizes (213508 vs 261184), so they would group as near-duplicates and not as exact duplicates. Caveat: blurry-photo, the colour-bar clips and others share that same hash (synthetic colour bars), so a real group would include them too. The test media can't separate near-duplicates from merely similar bar images.
- Minor: overexposed-photo's `exposure` is "ok" (clipHigh 0) though its brightness label is "bright"; search for "overexposed" still finds it through the bright label. Only bright-clip has `exposure: overexposed`.
- The first unlock attempt in my check used the wrong method name (`'pin'` instead of `'primary'`): one failed attempt, 4 left. The PIN was a test-only PIN (4821) I set myself through `security.setPrimary` on the fresh isolated data folder, as `t40-07-pin.js` did earlier.

In-app checks (fresh data `%TEMP%\mm-c\fresh-20261103-020100`, tm/quality at "Prepare for editing"):
- PASS "dark" finds dark-clip + dark-photo. Means 0.03 and 0.15. `planning/app/shots/ai-v1b-04-blurry.png` is the screenshot after the search run (it shows the "blurry" view); the other terms' results are in the check output only.
- PASS "blurry" finds blurry-photo + blurry-silent-clip (blur 18.2 and 14.3); sharp-photo has blur 1018.6 and is not blurry.
- PASS "bright" and "overexposed" each find bright-clip + overexposed-photo.
- PASS "silent" finds silent-clip + blurry-silent-clip.
- PASS stored analysis for all nine files looked at in `index-plain.json` (not a screenshot).
- PASS (from hashes only, see above) near-duplicate pairing.
- PASS lock during indexing, with `tm/many` (3000 PNGs): locked after 18 items were analysed, and the stored analysis count stayed at 18 for about a minute while locked. `indexStatus` refuses while locked. `planning/app/shots/ai-v1b-08-locked.png`. After unlock, indexing resumed: done 38 → 118 → 197 over about 16 s. `planning/app/shots/ai-v1b-09-unlocked.png`.
- Other shots: `ai-v1b-01-setup.png`, `ai-v1b-02-create.png`, `ai-v1b-03-import.png`, `ai-v1b-05-dups.png` (a first-run "What should we call you?" dialog was in front), `ai-v1b-06-dups-dialog.png`, `ai-v1b-07-lock.png` (Lock with no PIN opens the Security dialog and does not lock).

Manual checks needed:
- Lock while protected-folder items are queued for indexing (the test items were not in a protected folder, so "no results written for protected items" was only checked as "nothing written while locked").
- Unlock through the lock screen UI (I unlocked through the API).
