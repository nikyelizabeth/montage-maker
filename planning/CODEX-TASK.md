## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (MX-racksd3)
Done: cp1, cp2 (request shape; needs-native), cp3
Next action: none (native follow-up listed in planning/reports/MX-racksd3.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MX-racksd3
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: small
Overlap-ok: yes
Depends: MX-racksd2
Owns: src/shared/plugins/pluginStateProtocol.ts; src/shared/plugins/pluginEditorProtocol.ts; src/main/audioPluginSlots.ts (rack slots); src/main/audioPlaybackIpc.ts (rack macro params); test/music-racks*.test.ts; docs/MAP.md; planning/reports/MX-racksd3.md
Must-not-touch: native audio-service unless a native check is needed (then name it in the report); docs/help; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/music-racks*.test.ts test/pluginState*.test.ts test/pluginEditor*.test.ts; full npm test before last commit

# Goal
Finish the rack plugins' state and editors, and macro plugin parameters (deferred in MX-racksd2).

# Checkpoints
1. State/editor validators accept rack slots -2..-4 (RACK_SLOT_MIN) for instrument tracks only (never the master); saved state of rack plugins 2-4 restores. Done when protocol tests show -4..-1 pass and -5 fails.
2. Macro `pluginParam` targets: fold with `foldRackMacros().params` and send to the layer's running slot as a parameter set (find the existing plugin param request; if none exists, record it as needs-native and stop at the request shape). Done when a test shows one param send per changed macro target.
3. Full npm test, MAP, report.

# Manager decisions (already made)
- Rack slot k = plugin slot -1 - k; protocol 42, no bump; layers past 4 pass through.
- A rack with no running plugin plays as a normal instrument track (built-in voice), as before.
