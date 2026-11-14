# Timecode sync: LTC, MTC, chase and machine link (ST6b)

Status: engine, service protocol and main pump on `develop` (1.6.11, ST6b cp1–cp4). ST6c (1.6.11): per-profile settings
(`src/shared/timecodeSyncSettings.ts`, app file `timecode-sync`), registration (`src/main/timecodeSyncIpc.ts`: pumps only
while sync is on and a service already runs), transport follow (`timecodeSync:step` -> `store/timecodeFollow.ts`), the
Settings > Audio & MIDI > Timecode sync section and help page `docs/help/music/timecode-sync.md`. ST6c2: MTC leader
(generator `src/shared/music/mtcLeader.ts`, sender `MtcLeaderPump` in `src/main/timecodeSyncPump.ts`, native
`midiOutputSystem`, protocol 26) and the "Send MTC" card.

## Parts

| Part | File | Thread |
|---|---|---|
| LTC codec (SMPTE 12M, 80-bit biphase mark) | `native/audio-service/src/Ltc.h` | any; RT-safe |
| Reader / leader on the device callback | `native/audio-service/src/LtcPort.h`, `Main.cpp` (`ltc.process` per chunk) | audio callback; no alloc/lock/wait |
| Requests `ltcSet` / `ltcPull` (protocol 22) | `Main.cpp` `parseLtcRequest`, `src/shared/ltcProtocol.ts` | control thread |
| Chase engine (pure) | `src/shared/music/timecodeChase.ts` | main |
| Pump: service ↔ chase ↔ transport | `src/main/timecodeSyncPump.ts`; MTC via `MidiSyncPump.onMtc` | main timer |

Rates (wire ids): 0 = 23.976, 1 = 24, 2 = 25, 3 = 29.97 drop-frame, 4 = 29.97 non-drop, 5 = 30. User bits: 32 bits, 8
groups. Polarity-correction bit: 27 (59 at 25 fps), set so every frame has an even number of ones.

## Behaviour

- **Leader** (`ltcSet {leader, leaderChannel, rate, userBits, level, offsetFrames}`): while the transport plays, the
  chosen output channel carries LTC for the playhead plus the project start offset (e.g. 01:00:00:00 = timeline 0). It
  re-locates on any playhead jump (loop, seek) and is silent when stopped. The channel is overwritten, never mixed:
  pick a channel that carries nothing else. Encoder edges are sample-accurate from an exact rational phase.
- **Reader** (`ltcSet {reader, readerChannel}`, `ltcPull`): decodes one input channel. Level-independent (tested from
  −46 dBFS to full scale, inverted, with noise), ±10 % speed, forward and reverse, relocks within a frame after a
  dropout. Each frame carries the host time at which its bit 0 entered the callback.
- **Loopback self-test** (`ltcSet {loopback: true}`): the reader decodes the leader's own signal inside the service.
  It proves the chain end to end without a cable; it measures nothing about real cabling.
- **Chase** (`TimecodeChase`): least-squares line through the last 16 observations (robust to MIDI jitter); locks after
  `lockFrames` (default 3) consistent frames; freewheels `freewheelFrames` (default 8) through dropouts and then stops;
  re-locks on timecode jumps; jumps when the transport error exceeds `jumpThresholdFrames` (default 4); reverse or
  parked timecode scrubs (locate without play); timecode before the start offset parks the transport at 0.
- **Resolve**: `jump` keeps nominal speed and only relocates. `varispeed` also outputs a speed ratio (±10 %) that pulls
  small errors in over about one second. **The native audio engine has no varispeed**, so the music transport always
  resolves by jumping; the ratio is for players that can change rate (video preview). Never claim varispeed for audio.
- **MTC** follows through the same chase: completed quarter-frame sets from `MidiSyncPump` (ST6a) are observations.
- **MTC leader** (`mtcLeader` + `mtcOutputId` settings): `MtcLeaderPump` (main timer) converts each transport report
  into quarter frames due on the service host clock, queued at most 40 ms ahead with `midiOutputSystem {deviceId,
  cancel, packets:[{bytes, dueNs}]}`. The MIDI output worker (`MidiPortOutput.h`) owns a separate fixed 256-entry
  system queue (never the RT Event struct, never the audio callback) and sends each message at its due time (1 ms sleep
  granularity), so IPC timing is not MTC jitter. Play start, a locate (anchor jump > 50 ms), stop, or a stalled main
  tick (> 250 ms) send `cancel: true` (an epoch bump drops everything still queued) plus one full-frame SysEx. Only
  bytes `F1 dd` and `F0 7F dev 01 01 hr mn sc fr F7` pass the TS and native validators. Only an output already turned
  on in MIDI devices is used (the request never opens or substitutes a port). Off, lock, sign-out and quit cancel.

## Two-computer machine link (picture on machine B follows machine A)

1. **Cabling.** Machine A output channel N (line level, balanced if possible) → machine B input channel M. LTC is an
   ordinary audio signal: avoid processing (no EQ, compression, noise suppression, "enhancements") on that path, and
   keep it off speakers (it is loud and harsh). MTC alternative: A's MIDI out → B's MIDI in (5-pin or USB interface).
2. **Machine A (leader):** Leader on, channel N, rate = the project's frame rate, start offset (e.g. 01:00:00:00).
3. **Machine B (follower):** source LTC, input channel M, same rate and start offset, resolve `jump` for audio
   projects (`varispeed` only helps a video player).
4. **Calibrate the offset.** Play on A; on B compare a visible event (flash frame / click track) with A, or record both
   outputs into one recorder and measure. Enter the difference as B's per-source offset (ms; positive = the source
   arrives late). Typical contributors: A's output latency + B's input latency + converter delays, usually a few ms.
5. **Lock time:** about 3 frames plus one pull interval (≈ 0.15 s at 25 fps in the tests).

## Clock reference (timecode is position, not clock)

LTC and MTC tell the follower *where* the leader is, not the exact sample clock. Two computers with separate audio
interfaces run at slightly different real sample rates (typically 10–100 ppm apart). The chase measures that
difference (`driftPpm()`) and corrects position by jumping (or rate-trimming video), so long takes stay in place, but
audio recorded on both machines will still drift apart sample-wise over time (100 ppm = 0.36 s per hour). For
sample-locked long-term sync use a shared **word clock** (or AES/S/PDIF/ADAT clock) for the audio interfaces and
**genlock / tri-level sync** for video devices, with timecode on top for position.

## What was tested here vs not

| Tested on this PC (deterministic, no hardware) | Not tested |
|---|---|
| Encode→decode at every rate × 44.1/48/96 kHz, minute/hour/midnight boundaries, odd block sizes, sub-sample position within 1 sample (`mm-ltc-test`) | A real cable between two computers |
| ±10 % varispeed, reverse, −46 dBFS, inverted, +10 % noise, 0.5 s dropout (`mm-ltc-test`) | Third-party LTC generators/readers (video decks, lighting desks, other DAWs) |
| Audio callback path: zero allocations, leader writes only its channel (`LtcPort` in `mm-ltc-test`) | A one-hour drift measurement between two clocks (see below) |
| Service: leader follows play/stop + start offset, loopback reader decodes with user bits, TS/native validators agree (`test/native/ltcService.test.ts`) | Real interface input/output latency compensation |
| Chase: lock time, jitter, freewheel/stop, jump re-lock, varispeed vs jump, 100 ppm drift measured, reverse, park before start, per-source offset, midnight (`test/timecodeChase.test.ts`) | |
| MTC send: worker sends in order and never before due, cancel drops pending, full frame passes, bad bytes refused (`test/native/audioServiceV2.test.ts`); pump sets decode at 25 / 29.97 DF, one full frame per locate/stop (`test/mtcLeaderPump.test.ts`) | MTC into a real MIDI interface read by another device |

**One-hour drift:** a loopback on one interface (or the in-service loopback) shares one clock, so its drift is zero by
construction and says nothing about two machines. The meaningful measurement needs two independently clocked devices
(e.g. this PC's onboard output → the Scarlett Solo input) and runs in QUIET mode; it is listed in follow-up `3587cb`
using `TimecodeSyncPump.status().driftPpm`. The chase's drift estimate itself is verified against a simulated
100 ppm and 2000 ppm source.
