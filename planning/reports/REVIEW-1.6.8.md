# REVIEW-1.6.8 (session 2)
Agent: claude
Result: partial

## What was done
- The SIGNOFF gate is cleared by the manager's 08:50 PT note (Documents is "MISSING, planned 1.6.12"), so I started the review.
- `npm run typecheck` is clean (tsc --noEmit, no errors).
- Native MIDI input, `native/audio-service/src/MidiPortInput.h`, reviewed by reading:
  - The callback does no allocation, locking or IPC. It only does atomics and a copy into the fixed `InputQueue<InputPacket,1024>`.
  - A full queue sets `interrupted` and counts `refused`; there is no silent drop and no silent reconnect (`open()` refuses until `resetAfterDrain`).
  - The held-note bitmap is `held[4]`, indexed `b[1]>>5`. `trackHeld` runs only after validation (`bytes[i] <= 127`, so the index is at most 3), and the shift uses `b[1]&31`. Bounds are safe. CC 120 and 123 clear the bitmap.
  - Only 2-3 byte channel-voice messages are accepted. System, SysEx and UMP are counted as `unsupported`, and they interrupt a take if capture is on.
  - Low finding: `callbacks` uses the default seq_cst atomic ops. That is fine, but it is not strictly relaxed.
  - No code change needed.
- Lock-screen IPCs, `src/main/index.ts:1313` and `:1321`, high level:
  - `profiles:chooser` takes no arguments and returns only the listed tiles. A hidden or guest profile gets an empty list.
  - `profiles:switchFromLock` refuses for guests, outside profile mode, and while work is running. It reveals and unlocks nothing.
  - No finding. 3445b goes deeper.

## Not done (moved to queue/3446-REVIEW-1.6.8b-remaining-audit.md)
Protected capture/derived/diagnostics/backup writers, sampler and SourceHost RT audit, native tests, the DialogsV1 walk, `qa:ui` runs, i18n and honest-UI check, the senior-engineer and qa-engineer reviews, and full `npm test` and `npm run build`. None of these were run, so nothing is claimed about them.

## Findings
Critical or high: none found in the reviewed scope. Scope was small, so this is not a clearance of 1.6.8.
