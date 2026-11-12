# DAW-E3d-sandboxed-slot-staging: sandboxed plugin slots run from a staged copy

Agent: claude-opus
Result: partial (cp1-3 and cp5 done, cp4 inserts done; one in-app instrument check — the audible live output — moved to follow-up planning/queue/3530cab-DAW-E3e-live-hosted-instrument-audible.md)

## Journey status
- Effect on a track (sandboxed, scanned normally): **now works in-app**. Scan -> Found (no Scan as Trusted) -> Add effect -> ready while playing -> crash -> "Bypassed after a crash" + notice -> Re-enable (harness:inserts 15/15). Before this task every sandbox-scanned plugin was `launch-failed`, so this was a HIGH regression since E3c2.
- Hosted instrument (sandboxed): starts, crash/notice/Re-enable work in-app (harness:instrument 18/19). **Not proven audible live**: the master meter stays 0 (see Not done). Offline export path is proven by native tests. No journey stage regressed.

## What and why
Since DAW-E3c2 the sandboxed scan reads plugins, so they stay "sandboxed", but the slot host was launched with the installed host and the plugin's own folder, which the LPAC cannot read -> every sandboxed slot `launch-failed`.

### Design (cp1), senior-engineer (Sonnet) review: **proceed with changes**
- Stage `<userData>\plugin-slots\<16 hex>\` per add (never reused), separate from `plugin-scan`. Host + plugin binaries only, no project data.
- Main copies (`fileSlotStager` in audioPluginSlots.ts, reusing `pluginScanner.stagePlugin` with a new `exeName` parameter: same 512 MB / 10 000 files / depth 16 / no links). Trusted launches unchanged.
- Service: stage root only from `--plugin-stage-root` (canonical at start); stage folder must be `<root>\<16 hex>`, a real folder with exactly that final path; pin staged binary (size + mtime from the scan; the copy keeps mtime); `containerSid` + `grantContainerReadExecute(stage)` only; staged host launched with `expectedSha256` = installed host hash (re-hashed at every restart).
- Cleanup: accepted add -> service owns the stage (`StageLease` shared by the slot runner and render runners, released last in `SlotRunner`, background delete with retries, never follows links). Main deletes only after an explicit refusal (never after timeout / engine stopped / write failed). Main sweeps the root before the first add of each service (start + restart).
- Review findings taken: blocker 1 (no delete on unknown outcome), blocker 2 (sweep never blocks adds, locked leftovers stay for the next sweep; single-instance lock exists in index.ts), rec 1 (explicit stage root via spawn arg + canonical final-path check instead of a "plugin-slots" leaf rule), rec 2 (4 GB total stage budget; dedupe not done), rec 3/notes (TOCTOU accepted and documented in the threat model; ACE applied after the copy, SetNamedSecurityInfo propagates), rec 4 (lease covers restart and render runner), rec 6 (closed detail enum, unknown -> other). Deferred: whole-bundle hashing (documented as accepted same-user risk); background-retry beyond 10 s (next sweep covers it).

### Found while implementing
- **AppContainer CreateProcess error 203 (ERROR_ENVVAR_NOT_FOUND)**: main starts the service with SystemRoot/PATH/TEMP/TMP only; Windows builds the container environment from the profile variables. Staging alone still failed in the native test with `CreateProcess failed (203)`. Fix: with a stage root the service fills missing USERPROFILE/APPDATA/LOCALAPPDATA from the known folders (no secrets; same as the scanner launcher passes).

### Launch errors (cp3)
`pluginSlot` event gets an optional `detail` token (host-hash, host-missing, sandbox-profile, access-denied, stage, memory, other), classified natively from the supervisor's error (`launchDetail`), never the text; main validates it as a closed set and shows plain words (`slotDetailText`).

## Commits
- f0eb7443 `1.6.11 plugins: DAW-E3d cp1-3 sandboxed slot staging ...` — code + tests + MAP.
- final commit: harness update, help, threat model 5.4, report, follow-up, STATE.

## Tests (real output)
- `npm run typecheck`: ok.
- `node --import ./test/ts-hooks.mjs --test test/pluginSlotRelay.test.ts test/pluginSlotProtocol.test.ts`: 14/14 pass, then + fileSlotStager test pass (relay file 11 tests).
- `test/native/pluginSlotService.test.ts`: 5/5 pass (new "DAW-E3d: sandboxed slots run from a staged copy (effect + instrument), hash check, crash, stage removed": unstaged path refused; tampered staged host -> refused `launch-failed` detail `host-hash`; effect ready (latency 512) in the LPAC, kill -> crashed -> restarted forcedBypass; instrument slot -1 ready; remove -> both stage folders deleted; original untouched).
- `npm test`: tests 3975, pass 3972, fail 0, skipped 3.
- `npm run test:native`: tests 97, pass 95, fail 0, skipped 2 (ASIO open and real installed plugins: opt-in).
- `npm run build`: ok. `npm run build:native`: ok. `npm run docs:map:check`: current. `npm run lint:boundaries`: only pre-existing warnings, ratchet ok.

## In-app checks
- `npm run harness:inserts`: **15/15** (updated: the sandboxed scan lists the stub as Found and no Scan as Trusted is offered; the slot runs sandboxed). Shot: planning/app/shots/daw-e3a2-slot-ready-1366x768.png (Read: green ticked MirageStubGain 960 smp in "Plugins on Audio 1", chip "Mirage..." in the mixer).
- `npm run harness:instrument`: **18/19**. FAIL "the stub instrument plays the clip (master meter > 0.05)" 0. Shot: planning/app/shots/daw-e3b-instrument-ready-1366x768.png (Read: "Current: MirageStubInstrument", Instrument badge, 480 smp, playhead at 0:14; master meter shows no level).

## Not done / follow-up
- Live audible hosted instrument -> planning/queue/3530cab-DAW-E3e-live-hosted-instrument-audible.md (measured facts: waiting 3 s before Play does not help; a native realtime-null attempt was silent for the built-in synth too, so it is not valid evidence; the master meter is checked by no other harness).

## Deviations (outside Owns, minimal)
- src/main/audioIpc.ts: `pluginSlotStaging()` + `--plugin-stage-root` spawn arg (wiring).
- src/main/audioPlaybackIpc.ts: relay gets the stager (one line).
- src/shared/plugins/pluginSlotProtocol.ts: optional event field `detail` (closed enum); no request change, no protocol version bump.
- Codex decision: container names for the test use the scan namespace (`MontageMirage.Scan.*`) so the existing cleanup tool removes them; production slot containers are unchanged (`MontageMirage.Plugin.*`, policy containerNameFor).

## Manager: delete
- none
