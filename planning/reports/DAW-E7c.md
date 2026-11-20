# DAW-E7c — native automation apply

Agent: claude-opus
Result: done (cp4 pluginParam split to queue/3570b1-DAW-E7c2 as the task allows)

## Journey status
Music Studio automation: volume, pan and plugin dry/wet lanes drawn in the Arrangement now PLAY — in live playback and in a
mixdown export, identically and to the exact sample. Plugin parameter lanes and master pan are stored and validated, not played
yet (follow-up 3570b1). No regression: full npm test, test:native, test:rt green; real-time vs offline still 0 LSB.

## What and why
- cp1 design: `docs/spec/2026-11-12-automation-native-apply.md`. senior-engineer (sonnet) verdict **approve with changes**; all
  3 blockers and 4 recommendations accepted (section 7): serial-keyed reclaim (B1), max 2 unapplied objects / "automation busy"
  (B2), the Automation object travels inside the Swap command so a graph and its lanes become current together, the outgoing
  graph of a crossfade keeps its own lanes (B3 + slot aliasing), 10 Hz + hash dedupe, incremental staging caps + 5 s timeout,
  cache-line cursors; documented limit: dry/wet at insert N ignores the own latency of earlier inserts (same live and offline).
- cp2 protocol + main: `src/shared/music/automationWire.ts` (toWireLanes, automationParts < 64 KiB and <= 1365 points per lane
  chunk, automationPartProblem, AutomationStager, wireKey, sectionAutomationWire); `audioProtocol.ts` `setAutomation`
  PROTOCOL_VERSION 20; `AudioEngineSession.queueAutomation/flushAutomation` (<= 10 Hz trailing, dedupe, one stream at a time,
  busy retry, re-sent after a service restart); `PlaybackSession.doSync` queues the section's automation after each graph;
  `PluginSlotRelay.positionOf` maps a project slot id to the service insert position.
- cp3 native: RtEngine `AutomationSpec`/`automationProblem`/`Automation` (value() = snapshotValueAt in double, cursor hint +
  binary search), `CmdType::Automation`, `Command::automation`, Controller `setAutomation`/`resolveAutomation`/reclaim, Track
  `autoPre/autoPost` from the PDC plan; per-sample targets in renderTrack (gain = static * 10^(dB/20), 0 while muted; pan;
  dry/wet curves) and the master (volume, master plugin dry/wet at pos - pdcTotal); PluginInsert/HandoffClient carry the curve
  with the block (live) or apply it per sample (lockstep); OfflineRender.setAutomation (Main copies the live lanes into every
  render); Main.cpp parse + staging + reply `{gen, lanes, applied, ignored}`, kProtocolVersion 20.

## Commits
- 38b12492 cp1 design note + review
- 791238b3 cp2 protocol 20 + main sender
- 4800549d cp3 native apply + tests
- (this commit) report, help line, follow-up 3570b1, STATE

## Tests (real output)
- `node --test test/automationWire.test.ts` + protocol/pump/rebuild suites: 45/45 pass; `audioPump/automationSnapshot/automationPlugin`: 21/21.
- `npm run test:rt`: ALL PASSED; new "DAW-E7c: automation lanes per sample" exact at 0, 1 and 3 graph workers (volume ramp,
  hold step with glide, pan ramp, live = offline sample for sample, graph re-publish keeps the lanes, stale / out-of-range /
  duplicate refused, master pan ignored, objects reclaimed, 0 allocations while rendering).
- `test/native/automationNative.test.ts`: 1/1 — pluginMix ramp 0 -> 1 over 4096 samples on MirageStubGain over DC, offline:
  every sample equals `d + (w - d) * fround(snapshotValueAt)`; out-of-order part and stale gen refused, committed lanes kept.
- `audioRenderNative` (real-time vs offline 0 LSB), `pluginEngineNative` (PDC parity, 0 allocations), `pluginSlotService`,
  `audioPlaybackNative`: 28/28.
- Full `npm test`: 4138 tests, 4135 pass, 0 fail, 3 skipped. `npm run test:native`: 107 tests, 105 pass, 0 fail, 2 skipped (real
  ASIO driver and real installed plugins, gated by design). `npm run build:native` ok, `npm run build` ok, `npm run typecheck` ok.
  MAP regenerated.

## In-app checks
None: no UI changed (the mode button and recording UI are DAW-E7d). Help text: one paragraph "What you hear" in
docs/help/music/view-modes.md (no new screenshot: nothing visible changed).

## Deviations
- Touched outside Owns (small, needed for the main send path): `src/main/audioPump.ts` (queue after each graph),
  `src/main/audioPlaybackIpc.ts` (one line: slot positions), `src/main/audioPluginSlots.ts` (`positionOf`), protocol version
  asserts 19 -> 20 in 4 test files, `docs/help/music/view-modes.md`. Checked: no overlap with lane B unmerged changes.
- The store side (renderer snapshot rebuild on mode change) is not needed yet: main builds the snapshot from the synced
  section; modes/live overrides arrive with DAW-E7d (Codex decision: every lane plays in `read` until then — safest, matches
  what the user drew).
- Wire form uses ordered parts (protocol JSON frames are 64 KiB) instead of one `setAutomation { gen, lanes }` message.

## Follow-ups
- queue/3570b1-DAW-E7c2-plugin-parameter-automation.md (cp4: pluginParam through the plugin host; senior-engineer once).
- Already queued: 3570c DAW-E7d (mode button + recording UI) and its UIREVIEW 3570c1.

## Re-promotion 2026-11-20 (claude-opus)
Agent: claude-opus. Result: done. The runner promoted DAW-E7c again; every checkpoint was already committed
(cp1 38b12492b, cp2 791238b3e, cp3 4800549dc, report 94401cb17; cp4 shipped as DAW-E7c2 97a2daa4a, 3d1eebd47, 6003a3f76).
Nothing redone, no code changed. Re-run: `node --import ./test/ts-hooks.mjs --test test/automationWire.test.ts
test/native/automationNative.test.ts test/audioProtocolV2.test.ts` -> tests 17, pass 17, fail 0 (incl. "DAW-E7c: pluginMix
ramp on the stub gain, offline, exact per sample" and "DAW-E7c2 live: output latency 512, 10976 samples equal the offline render").
No follow-up queue file needed.
