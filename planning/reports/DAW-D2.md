Task: DAW-D2
Result: partial
Changes: actual JUCE MIDI device discovery through protocol6 and editor-only explicit IPC/preload; bounded whole-list/frame policy with no silent omission; pure selection resolver preserves unknown fields/missing ids and never substitutes ports or starts recording. No unusable port-selection control exposed.
Commits: a511f58 - 1.6.7 MIDI: DAW-D2 checkpoint real device discovery and explicit selection policy (Codex).
Checks: typecheck/full native build/build passed; fullJS2184 passed/1 skipped; native40/40 including real JUCE discovery with audio clock staying0; policy/protocol3/3. No physical keyboard/loopback available evidence claimed. Diff clean.
Codex decision: checkpoint discovery separately from port lifetime, callback capture, output worker and selection UI. Preserve original task; remainder3412a-DAW-D2a precedes D3. Normal MIDI output still refused until genuine consumer/cancellation exists. No device is automatically opened or reconnected, no new persisted file format. Protected prefs will use existing encrypted storage when selection UI lands.
In-app checks: none, no visible UI behavior changed; discovery tested against real native process. Hardware MIDI/macOS/Linux unverified.
