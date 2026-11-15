# G4 request: CLAP as a plugin format in projects (R12a-G3-CLAP-native checkpoint 3)

Status: REQUESTED (not approved). Requested by claude-opus, 2026-11-14, task R12a-G3-CLAP-native-modes-gui cp5.
Gate: G4 (project format change). Checkpoint 3 is NOT implemented until a manager approval file exists
(planning/approvals/G4-CLAP-plugin-format-APPROVED.md).

## What is proven already (native, CLAP SDK 1.2.10 builds; app side dark)
- Scanner (609cfd0d7): .clap classes read directly / LPAC / Trusted; uid = `CLAP-` + 32 upper-case hex of SHA-256(plugin id);
  crash / hang / non-plugin quarantined. test/native/clapScanNative.test.ts.
- Host unit (88afbca76, dcfefb27d): gain bit-exact, latency ext -> PDC, state = the plugin's own bytes (byte-exact round trip,
  foreign bytes refused), crash -> bypass -> restart with last good state, trusted + LPAC; shared / grouped / individual
  group hosts mixing CLAP + VST3 under paced real time; a CLAP crashing in process inside a group is the only one blamed;
  parameter changes at exact sample offsets; CLAP-dialect notes and MIDI-dialect CLAP_EVENT_MIDI at exact offsets; gui ext
  editor (embedded child, show/move/hide/close/reopen, no focus steal). test/native/clapHostNative.test.ts.
- Service (efb798157): a `.clap` pluginSlotAdd is accepted only by a CLAP-built service; trusted + sandboxed (main's real
  stager, single file) slots run, crash/restart, stage removed. test/native/clapSlotService.test.ts.

## Requested change (checkpoint 3)
1. `src/shared/plugins/pluginState.ts`: `PluginRef.format: 'VST3' | 'CLAP'`; `refProblem` accepts `'CLAP'` with the CLAP uid
   form (`CLAP_UID_RE` from src/shared/plugins/scan.ts) and keeps the VST3 uid form for `'VST3'` (format and uid form must
   agree: a CLAP uid under format VST3, or the reverse, stays invalid). `refOf` takes the format from the description.
2. `src/shared/plugins/slotActions.ts installedFromRows`: lift the `r.format !== 'CLAP'` filter, but only when the running
   service reports CLAP support (scanner `--formats` = `VST3 CLAP` and the service built with MM_CLAP); otherwise CLAP rows stay
   out of the slot picker (shown in the plugin list as "needs a newer build").
3. `src/shared/plugins/pluginSlotProtocol.ts`: slot path accepts `.clap` (paired with a CLAP uid) under the same capability.
4. `src/main/pluginScanIpc` / `listPluginFiles`: pass `{ clap: true }` and the CLAP folders when the capability is present.
5. Missing CLAP on reopen: same non-destructive path as a missing VST3 (slot kept with its state blob byte-for-byte, audio
   passes through, "plugin missing" notice, relink keeps the blob).

## Migration
None (additive enum value). No project is rewritten; nothing is converted. Projects without CLAP slots are byte-identical.

## Compatibility of older builds (must hold, tested in cp3)
- An older build reads a CLAP slot as `corrupt` (`refProblem`: "plugin format is not VST3"): the slot is kept unchanged
  byte-for-byte, the chain still loads, audio passes through, other slots are unaffected (readSlot / readChain contract).
- Cosmetic issue: the older build's notice says the slot "could not be read" rather than "needs a newer version".
  Recommended (cheap, no migration): ALSO bump `PLUGIN_SLOT_VERSION` only for slots whose plugin is CLAP (VST3 slots keep
  v1), so older builds take the existing `newer` path ("saved by a newer version ... kept unchanged and passes audio
  through"). Decision for the manager: (a) additive enum only, or (b) enum + per-slot v2 for CLAP slots. Recommendation: (b).
- refreshChainStates / chain edits on an older build never touch a non-ok slot (kept raw), so the CLAP state is not lost
  when an older build saves the project.

## Acceptance tests for cp3 (to write after approval)
- pluginState: CLAP ref valid only with a CLAP uid; mixed format/uid forms invalid; a VST3-only build path (capability off)
  keeps a CLAP slot raw on read + save (round trip byte-identical); readSlot of a v2 CLAP slot on the v1 reader = `newer`.
- slotActions: CLAP rows hidden without the capability, listed with it; protected-profile and quarantine rules unchanged.
- Missing CLAP on reopen: slot kept, blob byte-identical after save, relink restores it.
- Native: existing clapHost/clapSlot/clapScan tests stay green; VST3 tests unchanged.

## Risks
- Real third-party CLAP plugins are untested here (owner-attended MM_REAL_PLUGIN_TESTS=1 only).
- request_restart (port/latency change outside activate) is ignored (manager decision); a plugin relying on it may report
  stale latency until the slot restarts.
- Not in scope: CLAP note expressions, MPE/MIDI2 dialects, configurable-audio-ports, multi-output CLAP instruments.
