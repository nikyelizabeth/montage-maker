## STATE (updated 2026-11-23 by claude)
Last commit: see git log (MX-racksb cp1 partial)
Done: cp1 native routing core (RackRoute.h + mm-rack-route-test, TS parity), cp2 macro fold proven in TS
Next action: follow-up planning/queue/2300a11c-MX-racksc.md (SourceHost wiring, UI, protected/preview proof)
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: MX-racksb
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-racks
Owns: native SourceHost / instrument rack runtime wiring (read RackSnapshot POD only); src/renderer Music rack UI only (components/music/Rack*.tsx); src/renderer/src/store/musicEdits.ts rack helper; test/music-racks*.test.ts; native tests; docs/MAP.md if regenerated; planning/reports/MX-racksb.md
Must-not-touch: clip-launcher/expression/tempo/effects-editor files owned by other MX-*; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second instrument host process; RT alloc/lock; committing plugin SDKs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/music-racks*.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; native via planning/hw.ps1; full npm test + build:native before final
Patent: record in report

# Goal
Second half of MX-racks. The pure model, `setRack` command, compile/route/macro/voice-cap logic are DONE (src/shared/music/rack.ts, commit in report MX-racks). Remaining: (1) runtime, (2) UI, (3) preview/export agreement + protected-project proof.

# Checkpoints
1. Runtime: the graph builder sends `compileRackSnapshot(...).snapshot` (POD numbers only, built off the audio thread) to the existing native slot/graph path; callback does key/velocity zone routing + voice cap from the snapshot (no alloc/lock/IPC). Offline export uses the same `routeRackNote`/`RackVoices` semantics. Done when: a native test and a TS test give the same layer gains for the same notes; mm-rt-test passes.
2. Control-plane macro fold: macro value change sends the folded layer gains / plugin parameter values through the existing parameter path (no new mailbox). Done when a test shows macro 0 / 0.5 / 1 values reach the snapshot/params.
3. UI (musicStudio flag only): Rack panel in the instrument track inspector using shared ui components (no raw button/input): layer list, key/velocity range fields, fade, gain, bypass, macros with target pick, voice cap and policy; every edit = one `setRack` command through musicEdits (undo label "Change rack"); pass-through notices shown. Done when: component test + qaUi tests pass.
4. Proof: protected project save/reopen has no plaintext rack (canary test); older save without `rack` is byte-identical; preview/export agree on a fixture. Then full npm test + build:native, MAP regenerate, report, UIREVIEW-MX-effects-racks stays queued in queue-hold.

# Manager decisions (already made in MX-racks)
- Rack stored as optional `track.rack` sibling, MUSIC_VERSION stays 1; unreadable blob kept and bypassed via `readRack` (null).
- `deviceRef` = id of an entry of the same track's `pluginSlots`; layers past slot index 3 (`RACK_HOSTED_LIMIT`) pass through with `RACK_OVERFLOW_NOTICE`.
- Voice overload policy: `dropOldest` (default) or `dropNewest` (whole note refused); counted in `dropped`.
- Macros are the rack's own (not mixer `macros`/`setMacros`).
- Track types allowed: INSTRUMENT_HOST_TRACK_TYPES and `audio`.
