# REVIEW-1.8.6 (Live Studio pro activation pack)
Agent: Claude
Result: done (no open critical/high; no medium; FIX-REVIEW not needed)

## Scope and method
Code review (no commands run, no app harness: harness paused). Reviewed commits fb7a2390f (LP-contract) through HEAD for the Live pieces:
7ee317c8e/345bef410 (captions), 66ff6e43e/82f21cd09/db105baec (auto-switch), 9bdc0f14c (graphics), ef4fa8a6a/a3d9f9082/8cfbfc1df/05d57aa21/cfe0bada3 (soundboard/pads/lights/MIDI),
22596dcae/e9b7d3c50 (guests), 4cd0cbb05 (replay), lane-b FIX-LP-captions-review / FIX-LP-auto-switch-review / LP-help-tutorials.
Files read in full: src/main/live/guestService.ts, src/main/live/captionService.ts, src/shared/live/replay.ts, src/main/liveSoundboardMidi.ts, the liveIpc.ts diff, the createGuestService wiring in src/main/index.ts, and the token handling in src/shared/live/guests.ts (grep).
Test evidence is only what the commit messages state (typecheck ok; 8 + 124 replay tests, 15 guests/ipc, 113 UI-gate, live-auto-switch 25/25, full npm test 7459 0 fail at the lane-b FIX). I did not re-run anything; QA-1.8.6 does that.

## Checks asked for
| Check | Result |
|---|---|
| Live dark behind `liveStudio` | OK. Every new `live:guests-*` handler calls `gate()`; the soundboard MIDI subscribe requires `enabled() && unlocked()`; the guest service re-checks flag and lock on every call. |
| Go Live key sealing | Unchanged: no diff to liveCredentials.ts / liveNetworkSink.ts in the range. Wiring in index.ts still passes `liveCredentialStore` (OS-sealed). Guest code has no stream-key access. |
| Stream keys/tokens never in projects or logs | OK. Guest tokens are memory-only in a private Map, deleted on use/expiry/Stop, never in snapshots; the only place a token leaves main is the single `live:guests-invite` reply. No console/log calls in guests.ts or guestService.ts. |
| Guest start/Stop | OK. Explicit start (userInitiated), refused when locked/decoy/hidden/protected source/flag off; Stop is composed into `live:program-stop` and `live:go-live` stop (`d.guests?.stop()`); media plane is honestly `unavailable` (no WebRTC added). |
| Captions opt-in | OK in code: start refuses unless opted in, model installed, source unprotected, unlocked; every chunk re-checks lock/protection and the mute switch; Stop aborts and clears. |
| CaptureRing-only replay, no second engine | OK. replay.ts holds counters only and drives the existing `capture:replay-*` commands. The only `new CaptureRing(` is in captureController.ts:64. |
| No GPL / OBS | OK. No libobs/OBS code in src (only comments saying so, and a data-only obsImport parser). No dependency added (package.json diff: version + a `test:dsp` script only). |
| exposed-commands.json growth | None: no diff to docs/automation/exposed-commands.json. |
| Decoy unchanged | OK: no diff to decoy code; guests/MIDI/captions all refuse under `isLocked() || inDecoy()`. |
| UIREVIEW verdicts addressed | Captions (FIX-LP-captions-review) and auto-switch (M1-M3 in FIX-LP-auto-switch-review) are landed per commit messages. |

## Findings (ranked)
1. LOW - `userInitiated` is a renderer-supplied boolean (live:guests-start/invite/accept/ack-notice). It stops accidental calls but is not a trust boundary against a compromised renderer. Same model as the other Live channels; acceptable. Deferred: if guests ever get a real media plane (WebRTC), require an OS-level or main-side confirmation for accept.
2. LOW - `isProtectedSource: () => false` in index.ts:2825 is a hard-coded refuse-by-default placeholder (commented). Correct today (no protected media reaches Live); must be wired before any protected source can be a scene source. Deferred, tracked by the code comment.
3. LOW - CaptionService / CaptionChunkFeeder are not instantiated anywhere in src/main (grep: no `new CaptionService`), so no live audio is fed yet. This is safe (nothing records or transcribes) and the help text was made honest by FIX-LP-captions-review; the QA must confirm the UI says captions need an audio feed before claiming J2 caption stages.
4. LOW (process) - package.json is at 1.8.8 although this is the 1.8.6 release (PREP-1.8.5 bumped 1.8.7 to 1.8.8 per manager). PREP 2250z3 must reconcile the version with the manager before R-release-1.8.6.
5. INFO - `live:guests-stop` and `live:guests-snapshot` take no userInitiated flag; both are safe (stop is idempotent, snapshot has no tokens).

## Accepted / deferred
Accepted: all of the above as non-blocking. Deferred: items 1-3 (carry to HANDOFF unresolved risks when touched again), item 4 to PREP.

## Follow-up
No medium or higher finding, so FIX-REVIEW-1.8.6-ml was not created; `FIX-REVIEW-1.8.6-ml` removed from the Depends line of planning/queue/2250z2-QA-1.8.6.md.
Harness paused (planning/NO-APP-HARNESS), so no screenshots. Accessibility/UI not re-judged here (UIREVIEWs covered it).
