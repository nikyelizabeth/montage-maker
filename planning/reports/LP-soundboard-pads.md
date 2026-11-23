# LP-soundboard-pads
Agent: claude
Result: partial

## What
- `src/shared/live/soundboard.ts` (new, pure): sound pads (user audio files only), macro pads (hotkey/MIDI/HID trigger -> scene | mute | marker | replay | soundboard), validated import (data only; URLs, UNC, `..`, non-audio extensions, duplicate ids and duplicate triggers dropped; unknown fields ignored), debounce (120 ms), release ignored, second press stops a playing pad, locked/unarmed/unfocused-hotkey refusal (MIDI/HID are global), device disconnect/reconnect, stop-all, dangling-target report, opt-in local lights cues + `LightsAdapter` stub contract.
- Duck under voice is only a descriptor (`DuckRequest`) for the mixer's existing compressor sidechain key routing (R12b-strip-sidechain-routing). No second duck stack and no gain math here.
- `SoundboardPanel.tsx` mounted in `LiveWorkspace` (curtain counts as locked). The `scene` effect is wired; other effects are not yet.
- Nothing added to exposed-commands.json. No audio is bundled, so no licence rows in DEPENDENCIES.md.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/live-soundboard.test.ts`: 7 pass (five commands from synthetic events, debounce, disconnect/reconnect, import hostility, lights).
- `npm run typecheck`: clean.
- UI gate (qaUi, shortcutSnapshot, automation*, uiSecurity*, live-soundboard): 120 pass, 0 fail.
- Harness paused (NO-APP-HARNESS): no app screenshots. Real Stream Deck / lights: untested (no OWNER-PRESENT today).

## Patent / licence notes
- No Stream Deck SDK or HID library added. The generic path (hotkeys, documented MIDI, HID usage ids) needs nothing. Elgato SDK redistribution not reviewed: stays out; if wanted later it is a DEFERRED row needing owner review.
- Lights: interface only, no vendor SDK, no cloud account.

## Not done (deferred)
- Main-side audio playback of pads, MIDI/HID device adapter, real lights adapter, mute/marker/replay effect wiring in LiveWorkspace, persistence of the pad set, MIDI-learn reuse in the panel, and the duck-to-mixer wiring. Follow-up: planning/queue/2250a13b-LP-soundboard-padsb.md (the queue prefix 2250a13 is inferred from its neighbours 2250a14/a15).
