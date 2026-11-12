# DAW-E2c — Trusted plugin scan

Agent: claude-opus
Result: partial — cp1, cp2, cp3, cp5 done; cp4 done for the stub plugins, but MUtility/TONEX were not scanned Trusted (real-plugin opt-in refused in this session). Follow-up: planning/queue/3520d-DAW-E2c2-trusted-scan-real-plugins.md. UI review queued: planning/queue/3520c1-UIREVIEW-DAW-E2c.md.

Journey status: Music Studio plugin listing journey unchanged and passing (scan, quarantine, search, filters, Try again). New stage now possible: a plugin the sandbox cannot read can be listed after a confirmed Trusted scan (help page + tutorial section "Scan as Trusted").

## What and why
DAW-E2b moved every scan into the LPAC sandbox; real plugins (TONEX: load refused, MUtility: timeout) stayed quarantined with no way forward. This task adds the Trusted path for one file at a time, after the user confirms a warning, and a once-only automatic rescan of `sandbox-refused` entries when the scanner binary changes (for the 3530b LPAC load fix).

Touched modules: native scanner (`native/audio-service/src/PluginScanner.cpp`), main scan service (`src/main/pluginScanner.ts`), plugin IPC (`src/main/pluginScanIpc.ts`), shared scan contract (`src/shared/plugins/scan.ts`), preload (one call `plugins:scanTrusted`), renderer store + Plugin Browser, threat model 5.2.1 / 7 / 9, help page. Sandbox.h and policy.ts unchanged (mm-sandbox-test ALL PASSED).

## Checkpoints
1. **Design** — threat model section 5.2.1 "Trusted scan". senior-engineer (Sonnet) verdict: **approve with changes**. Taken: (a) unsandboxed child had no UI limits/mitigations: the launcher sets the job's UI limits right after `mmsb::launch` (launch semantics unchanged), the child (`--answer-trusted`) waits up to 5 s for them and enables strict handle checks / extension-point disable / no remote images via `SetProcessMitigationPolicy` before the plugin loads, else exit 65; (b) gate checked atomically (scan slot taken synchronously before any await), again on the confirmed call and right before launch; warning says other unlocked Mirage windows/profiles are not detected; (c) single-use nonce (60 s, bound to entry path, size, mtime, binary SHA-256, sender webContents id; consumed even on mismatch) instead of re-sending the text; (d) vendor shown only as a claim after path + SHA-256 prefix, cleaned (control/bidi/zero-width removed, whitespace collapsed, 64 chars), moduleinfo.json read only up to 64 KiB; (e) rescan guards: scanner hashed once per pass, no retry when hashing fails, only non-Trusted `sandbox-refused`, max 64 per pass, malformed stored hash dropped; (f) file must be a cache entry, stamp + hash re-read before launch; env allow-list test for the trusted launcher. **Not taken** (Codex decision): main-owned `dialog.showMessageBox` instead of the shared confirm dialog — task text and UX rules require the shared dialog; a compromised renderer already holds the preload API; the nonce binds the confirmation to one file version and one window.
2. **Main + UI** — "Scan as Trusted…" (ghost button, per-file aria-label) on rows quarantined `sandbox-refused` or `timeout`, through the shared `ConfirmDialog` (danger OK "Scan as Trusted", Cancel). Cache entry records `trustedScan: true`; `parseEntry` accepts it (only `true`) and `scannerSha256` (64 hex, else dropped); DAW-E2b caches load. Refused while this profile is encrypted, any keyring domain is unlocked, decoy, guest, or a scan runs. A changed file goes back to a sandboxed scan. Found rows from a Trusted scan show a "Trusted scan" note.
3. **Retry after scanner change** — `needsScannerRetry` + `scanPluginFiles({ scannerSha256 })`; `runScan` hashes the installed scanner once per pass.
4. **Native** — `mm-plugin-scanner --trusted <stage> <plugin>`: same checks/staging/hash lock/answer pipe, `sandboxed = false` (restricted token), Job 1 process / 1024 MB / kill on close + UI limits, no container; exit 67 = crash. Measured with stubs (below). Real plugins: **not run** (see Deviations).
5. **Help** — docs/help/music/plugins.md "Scan as Trusted" section + images/plugins-trusted-scan.png (real harness shot), plugins-quarantine.png re-shot (now shows the new row action); feature inventory line (Plugins surface).

## Commits
- e4410a9f — cp1-3 (design, review, native mode, main/IPC/UI, tests)
- 819fab87 — cp4 matrix rows, cp5 help + harness + report
- autocheck fix (2026-11-12) — runner typecheck failed after 819fab87: `test/pluginScanRunner.test.ts(137,16): error TS2345: Argument of type 'string | null' is not assignable to parameter of type 'string'`; fixed with `s.container ?? ''` (test-only). `npm run typecheck` clean; `pluginScanRunner.test.ts` tests 17, pass 17, fail 0.

## Tests (real output)
- `npm run typecheck`: ok (no errors).
- `node --import ./test/ts-hooks.mjs --test test/pluginScanRunner.test.ts test/pluginScan.test.ts`: tests 23, pass 23, fail 0 (new: refused-without-confirmation incl. bad/reused/foreign/expired nonce and changed file; refused-while-protected-unlocked at phase 1 and at the late check; ok Trusted scan via fake launcher with `--trusted`, no container, no MM_* env, trustedScan recorded + cache round trip, changed file rescanned sandboxed; exit 67 Trusted = crash; claimed vendor cleaned/capped/64 KiB; scanner-change retry once / not on unchanged / not on unknown hash / legacy entry once / Trusted entry never). pluginScan.test.ts 7/7 (cache fields, old caches, hostile values, rows, warning text).
- `test/native/pluginScanNative.test.ts`: tests 7, pass 6, skipped 1 (real plugins, opt-in). Trusted stubs: `{"text":{"kind":"ok","plugins":[]},"crash":{"kind":"crash","detail":"exit code 0xC0000005"},"hang":{"kind":"timeout","detail":"no answer within 4 s"},"secret":{"kind":"crash","detail":"exit code 6210279"}}` — the hardened child starts and answers; Trusted = user rights (the secret stub reads the user-profile file, as the warning says).
- `test/native/pluginSandboxNative.test.ts`: ALL PASSED (hostile probe, threat model section 10).
- `npm test`: tests 3948, pass 3945, fail 0, skipped 3.
- `npm run test:native`: tests 90, pass 88, fail 0, skipped 2 (real ASIO open, real plugins: opt-in).
- `npm run build`: ok. `npm run build:native`: ok. `npm run docs:map`: regenerated. `npm run lint:boundaries`: only the pre-existing warnings, ratchet ok.

## In-app checks
`npm run harness:plugins` (isolated instance, MM_TEST_PLUGIN_FOLDERS stub folder): **28/28 passed**, incl. "Scan as Trusted…" only on the sandbox-refused row; confirmation names file + SHA-256 prefix + vendor claim + risk; Cancel launches nothing; confirmed Trusted scan ran the crash stub outside the LPAC -> "The scanner crashed while reading this plugin. exit code 0xC0000005"; no Trusted offer after a crash; real Tab order still Search > Scan > filters > row actions (Try again, Scan as Trusted) > Add folder > Close with rings; 40-row layout unchanged.
Screenshots: planning/app/shots/daw-e2c-trusted-confirm-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e2c-trusted-after-1366x768.png, daw-e2-plugins-1366x768.png. Read myself: mirage, light, hc confirmation (readable text, danger OK outlined, Cancel, fits 1366x768) and the list (Name column wraps as before; both row actions visible).
No mockup board exists for this dialog (shared ConfirmDialog); the UI review 3520c1 judges it against the guidelines and neighbouring UI.

## Compatibility matrix (section 9)
- Scan stubs: Trusted scan crash / timeout / reads the secret; in-app Trusted scan of the crash stub -> crash. Measured 2026-11-11, build 26300.
- MUtility 15.01, TONEX 1.9.3: Trusted scan **not yet measured** -> 3520d.

## Deviations / not done
- **cp4 real plugins**: `MM_REAL_PLUGIN_TESTS=1 node … --test-name-pattern="compatibility matrix" test/native/pluginScanNative.test.ts` and `env MM_REAL_PLUGIN_TESTS=1 node …` were both refused by the session's command policy. I did not work around the opt-in gate (CURRENT-RULES: real installed plugin runs are manager-scheduled with the owner's OK). The test is ready (prints `MATRIX … trusted: …`); follow-up 3520d runs it and fills the rows.
- native/audio-service/README.md (scanner modes line) is outside this task's Owns: proposal for the owning task/manager — add "`--trusted <stage> <staged plugin>`: DAW-E2c user-confirmed Trusted scan (restricted user token, Job 1 process / 1024 MB / UI limits, child-side mitigations, no container; threat model 5.2.1)".
- Harness file planning/app/checks/daw-e2-plugins.mjs extended (Trusted checks + 7 theme shots) — planning tooling, not product code.

## Deferred risks (recorded in threat model section 7)
- Other profile processes: a protected profile unlocked in another Mirage process is not detected; a protected area unlocked during the ≤30 s scan is not refused. Bounded by the warning text and the 30 s limit; needs a cross-process unlock registry.
- Trusted child: UI limits applied a few ms after the child resumes (the child waits for them before loading the plugin, so plugin code never runs without them).

## Follow-ups
- planning/queue/3520c1-UIREVIEW-DAW-E2c.md (required UI review).
- planning/queue/3520d-DAW-E2c2-trusted-scan-real-plugins.md (real MUtility/TONEX Trusted measurement; needs the manager-scheduled opt-in).
