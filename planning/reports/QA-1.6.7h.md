# QA-1.6.7h — piano-roll harness (1280x800 layout, protected edits)
Agent: Claude
Result: partial (QA-1.6.7 overall stays partial)

- `codex-piano-roll.mjs` via hw.ps1: first run 27/28; the one FAIL asserted a "MIDI playback" refusal notice, which commit da641e3 (D8c) removed on purpose for instrument tracks. Stale check, not an app bug.
- Check updated to assert the stale refusal is absent. Re-run: 28/28 passed (verbatim last line `28/28 passed`), including 1280x800 viewport and toolbar bounds, protected note edits with no plaintext marker, and password unlock reopen.
- 4K: screen is 5120x1440, so the 4K viewport was emulated (`emulated:false`, 1280x800 dpr 1 reported); real 4K display remains untested.
- Remaining for QA-1.6.7: remaining soak phases, real 1.6.6 project check.
