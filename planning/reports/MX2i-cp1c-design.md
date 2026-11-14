# MX2i cp1c design: AFL/PFL solo bus tap (Agent: Claude)

Goal: AFL (post-fader) / PFL (pre-fader) listen of soloed tracks on the monitor bus, with the main mix unchanged bit for bit.

## Facts (RtEngine.h)
- renderTrack (1872) writes each track's result to its own `NodeOut` (preL/preR float, postL/postR float, dL/dR double, kind 0..3). Nothing else is shared between tracks, so several tracks may render on different threads.
- The master sum is serial in ascending track index (`addMasterTerms`, 1736/1785). It only reads NodeOut.
- Routed and insert paths fill `o.preL/preR` (post-insert, pre-fader). The plain path (no inserts, not routed) does not.

## Design
1. New atomics per slot in the parameter slot (beside mute/solo, 386): `tapMode` (0 none, 1 AFL, 2 PFL), set by the control thread from the resolved solo set (monitorSection.ts). Relaxed loads on the audio thread.
2. Plain path only: when `tapMode == PFL` write `o.preL/preR` = the pre-fader panned signal (mono*pl + stereo terms). This is an extra copy into buffers the plain path leaves unused; the arithmetic that feeds postL/dL/mixL is untouched.
3. After the master sum (serial or parallel) and only when some slot has tapMode != 0, a new serial `tapSolo (g, n, soloL, soloR)` walks tracks in ascending index and sums into the engine-owned `soloL/soloR` (float, kMaxBlock, preallocated): AFL = the same terms as addMasterTerms (so it equals the track's contribution to the mix), PFL = preL/preR. Read-only on NodeOut; never writes mixL/mixR.
4. `MonitorMix::process` gets an optional solo bus input `soloL/soloR` (already routed by resolveMonitorOutput source 'solo'): it is added to the monitor bus (main or the solo-assigned output) with the same section gain/mono, and the main monitor bus stays as is. With solo active the monitor section picks 'solo' as the source; the track mix to the main outputs is NOT changed by the tap (in-place solo stays the existing mute logic).
5. Main.cpp callback: after `rt->render`, `rt->solo()` returns pointers (nullptr when idle) that are passed to `mon.process`.

## Invariants / tests
- Main mix bit-identical with the tap on or off (C++ test renders the same graph twice, memcmp).
- AFL tap == the soloed track's own mix contribution; PFL tap == its pre-fader signal (differs when fader != 1).
- No allocation, no lock, no IPC on the audio thread; a graph swap while tapping is covered by the same pointer discipline as mcNodes.
- Tracks with `kind == 0` (routed to another track, not master) tap their own postL (AFL) too.

## Senior-engineer review (accepted, Agent: Claude)
Verdict: proceed with changes. Required before coding:
1. Serial path (`mixGraph` ~1680-1693) reuses ONE scratch NodeOut consumed in `pushTrack`; a post-hoc pass reads stale data. Tap inside the serial loop right after `pushTrack`, and after the join in `mixParallel` (same loop as ~1785), via one shared `tapTrack(o, mode, n)` helper.
2. Crossfade runs `mixGraph` twice (~2171): pass a `tap` flag, true only for the current graph; zero `soloL/R` once per `render`.
3. Snapshot slot `tapMode` into `tapSnap[kMaxTracks]` once per block before `mcCurrent.store(release)`; workers and the tap read only the snapshot.
4. Plain-path PFL: compute `mono*pl` + stereo balance term WITHOUT gain, same width as the insert path (2043-2048), written to preL/R only when snap==PFL, after the main terms.
5. AFL: double scratch (match mix accumulators); kind 0 (routed to a track) taps postL/R; define a double-count rule (tap the soloed track only).
6. Delay: AFL kind 2 uses delayed dL (aligned); PFL and kind 0 are undelayed (document). Never re-read ringPost.
7. Tests: memcmp of the main mix with tap on/off on serial, parallel (workerHost) and crossfade blocks.
8. MonitorMix::process gets nullable soloL/R; the idle early-out (`anyMonitoring`) must also consider solo-active.

## Question for review
Is the extra serial pass plus the one plain-path pre-fader copy acceptable under the RT rules, and is there any hazard with the multicore join or delayed edges (ringPost / kind 2 with outDelay) that I missed?
