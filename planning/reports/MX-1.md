# MX-1 report (Agent: Claude)

Result: partial (meters done; remaining strip-editing clauses split to planning/queue/3438b-MX-1c-strip-editing-and-views.md)

## Journey status
Music Studio mixer: a user playing an audio track now sees that strip's real post-fader level (L/R peak, RMS, peak hold, CLIP latch that resets on click). No passing journey stage regressed (test:native 50/50, mm-rt-test ALL PASSED).

## Done
- cp1 (e385f1b) native: per-track post-fader peak and sum of squares written once per block into a per-slot single-producer ring (wait-free, no allocation, no locks); the control thread drains whole blocks, so a reading is the exact aggregate. `Controller::takeMeters`, `tracks[]` added to the existing 100 ms `meters` event (idle tracks omitted). Mix stays bit-exact (all earlier rt tests pass unchanged).
- cp2 (92a01a5) renderer: `sanitizeTrackMeters` in the main process, one shared subscription store, strip meters in `TrackStrip` (L/R peak, RMS, shared hold, CLIP latch, click resets latch and hold). Clip = a sample at or above 0 dBFS.

## Evidence
- `mm-rt-test`: testTrackMeters at blocks 64/480/1024: track a peak -9.81 dB (ref -9.81), RMS -12.82 dB (ref -12.82); routed track b peak -15.90 (ref -15.90); group bus RMS -24.76 (ref -24.76); every frame reported once, no records dropped. Final line `ALL PASSED`.
- `npm run test:native`: tests 50, pass 50, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/trackMeters.test.ts`: 2 pass, 0 fail. `npm run typecheck` clean. `npm run build` ok.
- In-app (real service, 1280x800, DPR 1): fixture peak 0.75; strip read maxPeak -2.5 dB, RMS -12.83 dB, silent when stopped, clip false, click cleared the hold. Screenshot: planning/app/shots/mx1-cp2-meters-1280x800-dpr1.png.
- Full `npm test` was NOT run this session (to be run at the last MX-1c checkpoint).

## Not done / limits
- 4K check, editable name/colour/icon, record-arm/input picker, exact/fine/wheel value entry, narrow/wide/show-hide/folders, help page: all in MX-1c.
- Master meter still uses `outputPeak` (unchanged). Per-track meters need the native service; the real device was used by the harness, other hardware untested.
- Meters are post-fader per track as the plan's "RT-safe reports" require; pre-fader/insert metering is not offered.

## Codex decisions
- Per-block ring instead of atomic accumulators: separate atomic sums/frames could skew RMS by up to a block when read mid-update.
- Meter report only for tracks that played in the interval; the UI treats a missing track as silence.

Deviations: none. Follow-up: 3438b-MX-1c.
