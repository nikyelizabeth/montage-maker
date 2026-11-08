Task: DAW-D0
Result: done
Changes: optional versioned MIDI note/controller clip data, strict resource/range/reference validation, pure clip snapshot commands through existing scoped music undo; deterministic ARCH-2 visual projection from same source ids; explicit unsupported-playback render refusal; schema and feature matrix marked model-only.
Commits: e8fd4ef - 1.6.7 MIDI: DAW-D0 validate versioned clips and scoped operation snapshots (Codex).
Checks: typecheck/build passed; full suite2179 passed/1 skipped before final added undo/envelope test; final focused MIDI6/6 including actual scoped undo/redo and encrypted envelope, model/availability24/24 before extra test. Diff clean. No native code or visible UI changed.
Codex decision: optional nested formatVersion1 avoids rewriting old audio projects. Invalid/newer MIDI disables music editing with a clear notice and keeps raw bytes/data intact. Reserved MIDI/instrument tracks stay unavailable; no scheduler/device/plugin is claimed. Resource bounds and SysEx7 framing policy documented. No duplicate persisted visual-event list.
In-app checks: none (pure model/operation contract, no UI exposure).
Remainder: native protocol/devices/recording/instruments/editors in D1 onward; all remain planned/partial.
