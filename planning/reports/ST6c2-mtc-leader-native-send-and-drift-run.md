# ST6c2-mtc-leader-native-send-and-drift-run

Agent: claude-opus
Result: partial. cp1, cp2, cp3 and cp5 are done. cp4 (one-hour drift on owner hardware) is not run: the owner unplugged the Scarlett and holds every Scarlett run (CURRENT-RULES 2026-11-12 18:03), and QUIET was not set. It moves to the follow-up planning/queue-hold/3587cca-ST6c2b-timecode-drift-run.md.

Journey status: Music Studio / Music Video sync stage gains "lead another machine over MIDI timecode". This computer can now **send** MTC as well as LTC. No journey stage regressed. The LTC loopback follow still locks in the app (st6c check).

## What and why
- **cp1 native (5054b9db).** New request `midiOutputSystem {deviceId, cancel, packets:[{bytes, dueNs}]}`, protocol 26.
  - Each MIDI output worker (`PortOutput` in `native/audio-service/src/MidiPortOutput.h`) has its own fixed 256-entry system queue, fed from the control thread. The RT `Event` struct and the audio callback are not touched.
  - The worker sends each system message at its `dueNs` on the host clock, in queue order. It runs independently of the channel-event generation.
  - `cancel` bumps an epoch, which drops everything still queued (locate/stop).
  - TS (`validMidiSystemPackets`) and native (`validMtcSystemMessage`) validators accept only these shapes:
    - `F1 dd`
    - `F0 7F dev 01 01 hr mn sc fr F7` with 7-bit data
    - at most 64 packets, `dueNs` 0..2^53
  - Only an output already turned on in MIDI devices is used. The request never opens or substitutes a port.
  - The observer `SentPacket` is widened to 10 bytes and gets a `system` flag. The `midiOutputState` JSON is unchanged.
- **cp2 main (3fecbb28).** `MtcLeaderPump` (`src/main/timecodeSyncPump.ts`) is registered in `timecodeSyncIpc.ts` next to the LTC and MIDI-sync pumps.
  - Each 25 ms tick turns the transport report into `MtcLeader` quarter frames. Each frame is due on the service host clock (`hostTimeNs` + timeline delta) and queued at most 40 ms ahead, so IPC timing does not become MTC jitter.
  - Play start, stop, a locate (position/host anchor jumps by more than 50 ms) or a stalled tick (over 250 ms) sends `cancel` plus one full frame.
  - Off, lock, sign-out and quit cancel. The service is never started by this.
  - Status `mtcSend {running, outputId, sent, refused, error}` gives a plain reason when the output is not turned on.
  - `MtcLeader` gained the `offsetSeconds` and `running` getters.
- **cp3 UI (0d51e9e8).** Third shared Card "Send MTC": Switch in the header, "MTC output" Select (all MIDI outputs, disabled while off) with an (i) tip.
  - Footer status: "MTC sending", "MTC ready (sends while playing)", or "Turn this output on in MIDI devices to send MTC."
  - The section polls status while Send MTC is on. Ctrl K text is unchanged.
  - Help page: MTC send moved from "not yet" to tested, with a new image `docs/help/music/images/timecode-sync-mtc.png`. Spec `docs/spec/timecode-sync.md` updated.
- **Touched modules:** native audio-service (MIDI output worker, request parse/dispatch), shared audioProtocol (one additive request), shared music/mtcLeader, main timecodeSync pump/ipc, renderer TimecodeSyncSetup + store, docs. The MAP was regenerated after each step.

## Tests (real output)
- `npm run typecheck`: clean (after each checkpoint).
- `node --test test/native/audioServiceV2.test.ts`: 27/27, including the new test "MIDI output system messages (MTC send)".
  - It covers 8 quarter frames in order with exact bytes, `sentNs >= dueNs` for each, and pending frames 400 ms out cancelled by `cancel:true`, so only the full frame is sent.
  - It also checks that note-on, `F1 80`, `F2` and a bad SysEx end are refused, and that the request is refused before the output is selected.
- `npm run test:native`: 120 tests, 118 pass, 0 fail, 2 skipped. Run after cp1; native code is unchanged since.
- Protocol tests updated for 26 (asioDevices, audioProtocolV2 with the new validator cases, automationWire, pluginSlotProtocol, pluginStateProtocol): all pass.
- `test/mtcLeaderPump.test.ts` (new): 5/5.
  - A 2 s play at 25 and at 29.97 DF: one full frame, then sets that MtcDecoder reads consecutively (+2 frames each, 0 dropped), gaps exactly 1/(4 fps), never queued later than its due time.
  - A locate: one full frame (00:00:10:00) with cancel, resuming on piece 0.
  - Stop: one full frame. Off: one cancel request, then silence.
  - A refused output gives a plain reason and recovers.
- `test/mtcLeader.test.ts`: 7/7. `test/timecodeSyncSettings.test.ts`: 10/10 (new registration test: Send MTC queues one full frame on the chosen output; lock cancels and nothing more is sent).
- Full `npm test`: **4495 tests, 4492 pass, 0 fail, 3 skipped**.
- `npm run build`: ok.

## In-app checks (`node planning/app/checks/st6c-timecode-sync.mjs`)
- 1366x768: **40/40 ALL PASS**.
  - With Send MTC on the virtual test output `mm-test-midi-output` and the transport playing, the worker sent **101 quarter frames per second** (expected 4 x 25), with refused 0 and no error. After stop, 0 more were sent in 1 s.
  - The LTC loopback lock still passes.
  - Layout: 3 cards, both switches in their card headers, (i) 4 px from its field, MTC output column = LTC output column (258 px).
- 1440x900 `--shots`: **23/23 ALL PASS**.
- Two first-run failures were in the check script, not the product. They were fixed and re-run:
  - The `sent` counter only comes back with the next request, so it can lag one request while stopped.
  - The width check measured the Select without its (i).
- Shots (Read by me): `planning/app/shots/st6c2-mtc-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png`, plus refreshed `st6c-sync-*.png`.

## Board / app differences (board: planning/designs/concept/SettingsV2.png; it has no timecode region, so the target is its LATENCY TEST card pattern, as in UIREVIEW-ST6c-fix)
| Element | Board | App | Status |
|---|---|---|---|
| Card | bordered card, small caps eyebrow label | "SEND MTC" eyebrow, same Card as Follow / Send LTC | matches pattern |
| On/off | toggle at row end | Switch at card header end (same as Send LTC) | matches |
| Field | label above full-width select | "MTC output" label above, select in the 1/3 grid column + (i) | matches the section grid |
| Status | short status line | footer line names the reason (turn the output on in MIDI devices) | ok |
| Themes | - | all 7 themes readable at both sizes, focus ring unchanged | ok |
Not fixed / not applicable: none. Low: the MTC card has one field in a 3-column grid, so the right two thirds are empty. It is accepted to keep the columns aligned with Send LTC; the reviewer may judge it.

## Decisions (Codex decision = safest option)
- MTC goes only to an output turned on in MIDI devices. The pump never opens a port: the user stays in control of which hardware gets bytes, and the existing selection is never overwritten.
- 23.976 is sent as the 24 code and 29.97 NDF as the 30 code, with real frame timing (ST6c decision kept).
- The sent counter is read back with each request (no extra polling request while stopped).
- The drift follow-up goes to queue-hold, not queue/, because every Scarlett run is held by the owner; the manager re-queues it.

## Follow-ups
- planning/queue/3587cc1-UIREVIEW-ST6c2.md (Size medium UI change -> separate review).
- planning/queue-hold/3587cca-ST6c2b-timecode-drift-run.md (cp4).

## Deviations / notes
- The worktree was dirty on entry (planning/* logs and tasks, many planning/app/checks/*.mjs and shots from earlier tasks). I did not commit those.
- My first `git add -u planning/app/shots` staged pre-existing unrelated shot changes (daw-e3b-*, fix-e10-*, h1-fail, music-mix, qa-ui/settings*, qa-ui/video*). Unstaging (`git restore --staged` / `git reset --`) was refused in this session, so I committed cp3 with an explicit pathspec: those files are **not** in any commit, but they are still staged in the index. Manager: unstage them if needed.

## Commits
5054b9db (cp1), 3fecbb28 (cp2), 0d51e9e8 (cp3), plus the closing commit (MAP refresh, task STATE).
