## STATE (updated 2026-11-23 by claude)
Last commit: see git log (LP-soundboard-pads)
Done: checkpoints 1-3 for the pure module, panel and tests; adapters deferred
Next action: run queue/2250a13b-LP-soundboard-padsb.md (playback, MIDI/HID, duck wiring, lights adapter)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: LP-soundboard-pads
Release: 1.8.6
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: LP-contract
Owns: src/shared/live/ soundboard + pad map + light cue models (new pure); src/main/ live soundboard playback + MIDI/HID pad adapter + optional local light adapter; src/renderer/src/components/live/ soundboard + macro-pads + lights panels only; reuse existing command registry / MIDI-learn; test/live-soundboard*.test.ts test/live-macro-pads*.test.ts test/live-lights*.test.ts as needed; docs/MAP.md if regenerated; planning/reports/LP-soundboard-pads.md; docs/DEPENDENCIES.md if new licences
Must-not-touch: captions/switch/graphics/guests/replay UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; OBS/libobs; changing hardware device settings; bundling vendor SDKs without licence row
Tests: npm run typecheck; targeted live-soundboard/macro-pads/lights tests; synthetic pad events (five commands), debounce/disconnect; soundboard duck under voice reuses mixer sidechain â€” never a second duck stack; real Stream Deck / lights only via planning/hw.ps1 with OWNER-PRESENT dated today (else mark untested)
Patent: HID/SDK notes â€” record in report

# Goal
Ship **soundboard + Stream Deck/macro pads + smart creator lights** (map parenthetical): pads for jingles/SFX (licence-clean or user files), optional music bed with auto-duck under voice (reuse MX sidechain); scenes/mute/markers/replay/soundboard via generic hotkeys + documented MIDI/HID; vendor Stream Deck SDK **only** if redistribution review allows â€” else keep fallback; smart creator lights as **opt-in local** adapter (no purchase, no cloud account invent). Fold P-soundboard + P-macro-pads + new lights acceptance.

# Acceptance
- Imports cannot execute code; conflict/duplicate/debounce/focus/reconnect covered in tests.
- RT audio thread never waits on IPC/disk/lights; video-only never starts audio service for lights-only.
- Hardware settings never changed by the app; OWNER-PRESENT for real devices.
- If SDK/licence blocks: keep interface, hide vendor path, DEFERRED-FEATURES row.
- Behind `liveStudio`; nothing in exposed-commands.json.

# Done when
Targeted tests + typecheck green; licence outcomes recorded.

# Checkpoints
1. Audit LP-contract + MIDI-learn + mixer ducking. Done when patch plan + licence notes written.
2. Implement soundboard + pads + lights stub/adapter. Done when fixtures pass.
3. Typecheck + tests; DEPENDENCIES; commit.

# Manager rules (1.8.6 Live Studio pro)
- No purchases; OWNER-PRESENT for Stream Deck/lights; no hardware setting changes; PREP asks manager if version unclear.

# Manager decisions
- Merge soundboard + macro pads + smart lights into one feature Id to stay â‰¤8; split to 1.8.6b if overrun (see 90-DEFERRED).
