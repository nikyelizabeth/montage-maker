# Report: R12a-G3-CLAP

Agent: claude-opus
Lane: A
Date: 2026-11-14
Result: partial (follow-up planning/queue/3710b1-R12a-G3-CLAP-native.md)

## Journey status
No journey stage changed: CLAP stays dark (main does not discover `.clap` files yet; CLAP classes cannot be placed in slots). VST3 hosting unchanged (all existing plugin tests pass).

## What / why
JUCE 9.0.5 has no CLAP hosting, so the host needs the CLAP SDK headers (MIT). The licence doc (planning/legal/G3-PLUGIN-FORMAT-LICENCES.md §4) says the SDK is fetched outside git. In this session both `git ls-remote https://github.com/free-audio/clap.git` and `git clone --depth 1 ... artifacts/clap-sdk` were refused by the agent permission mode, and no CLAP SDK or CLAP plugin exists on this PC. Writing the CLAP ABI by hand was rejected: a fixture built from the same self-written header would make every test self-consistent and prove nothing about real plugins.

Done now (SDK-independent part of checkpoint 1, touched module: src/shared/plugins — scan contract):
- `scan.ts`: `PluginFormat = 'VST3' | 'CLAP'`; `CLAP_UID_RE` (`CLAP-` + 32 hex of SHA-256(id)); `pluginFormatForPath()`; `parseDescription` accepts CLAP only with the hashed uid (and refuses that shape for VST3); `parseScannerOutput(stdout, expect?)` refuses an answer whose format does not match the file; cache entries must agree with their path extension (else the whole cache is rebuilt); quarantined rows show the file's format.
- `slotActions.installedFromRows`: CLAP rows left out of slot choices until the host + project-format (G4) step land.
- docs/MAP.md regenerated.

## Codex decisions
1. CLAP uid hashed (fits all existing uid validators incl. `[A-Za-z0-9-]{1,64}` in slotPlan/pluginSlotProtocol; no plugin-chosen text in keys).
2. Project format (`pluginState.ts` PluginRef.format) not changed: G4 needs manager approval; queued as checkpoint 3 of the follow-up.
3. src/main/pluginScanner.ts not touched (outside Owns); CLAP discovery moves to the follow-up, whose Owns include it.

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/clapScan.test.ts test/pluginScan.test.ts test/pluginSlotActions.test.ts` → tests 20, pass 20, fail 0.
- Wider plugin set (10 files: pluginSlotActions, automationPlugin, automationSnapshot, pluginHosting, pluginSlotRelay, pluginSlotStore, pluginSaveRefresh, pluginStateRelay, pluginState, pluginBusNegotiation): first run 62/63 — `scan rows -> installed` failed because test rows carry no `format`; fixed by filtering `format !== 'CLAP'` (instead of `=== 'VST3'`); rerun of that file passes (in the 20/20 above).
- `npm run docs:map:check` → stale → `npm run docs:map` regenerated (2230 files).
- Not run: full npm test / build / test:native (no native change; task not finished).

## Needs owner (no purchase)
Download the CLAP SDK (MIT) into `artifacts/clap-sdk/` + `DOWNLOADED.txt` (tag, sha256) — details in the follow-up file. Agents cannot fetch from GitHub.

## Not done (in follow-up 3710b1)
cp1 native scanner + discovery + crash/hang fixtures; cp2 host process/state/editor/PDC/isolation; cp3 G4 project format, missing-plugin recovery, help + shots, notices.

## Commits
See CODEX-LOG line (single commit for this session).
