## STATE (updated 2026-11-15 by claude-opus)
Last commit: (cp1 commit, see git log) 1.6.12 mix: R12b-strip-sidechain-routing cp1
Done: cp1 (data + graph key field + protocol constant 31 + mix order/loop checks with key edges; test/stripSidechainKey.test.ts 7/7)
Next action: cp2 engine - Main.cpp parseChain/parseInsertFields `key` (kinds 4/6, key < own index), kProtocolVersion 31 AND src/shared/audioProtocol.ts PROTOCOL_VERSION 31 together (TS already has STRIP_KEY_PROTOCOL = 31 + requiredVersion; PROTOCOL_VERSION left at 30 until native parses `key`), then RtEngine key edges per the senior-engineer list.
Failing: none (docs:map:check reports MAP stale; docs/MAP.md was dirty on entry, not committed by this task)
Files in progress (uncommitted): none of this task (pre-existing dirty: docs/MAP.md, planning/* harness/shot files)

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-strip-sidechain-routing
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-strip-core
Owns: native/audio-service/src/RtEngine.h (key edges, schedule levels, key buffers, PDC key edge), native/audio-service/src/Pdc.h (key edge in plan), native/audio-service/src/Main.cpp (parseChain/parseInsertFields `key` field, kProtocolVersion 31), native/audio-service/test/strip_*, native/audio-service/test/rt_test.cpp (key routing fixtures), native/audio-service/test/pdc_test.cpp (key edge), src/shared/audioGraph.ts (GraphInsert.key, validateChain, buildGraphDescription), src/shared/audioPlayback.ts (sectionToGraph key index, mixOrder key edges), src/shared/audioInserts.ts (MusicInsert.keyFrom, insertProblem), src/shared/audioProtocol.ts (protocol 31 field-level), src/shared/music/** (mixOrder / routing cycle check incl. key edges), src/renderer/src/components/music/fx/** (Key source picker), src/renderer/src/components/music/InsertStrip.tsx, test/strip*, test/audioGraph*.test.ts, test/audioInserts*.test.ts, docs/help/music/strip-mid-side.md, docs/help/music/effects.md, planning/reports/R12b-strip-sidechain-routing.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; plugin sidechain buses (busNegotiation.ts: separate task)
Patent: none known
Tests: npm run typecheck; targeted tests; npm run build:native + npm run test:native; RT soak with a keyed chain (hw.ps1 soak-rt); full npm test + npm run build before last commit
Placed-from: R12b-strip-core cp2 (claude-opus, 2026-11-15)
Cursor-suitable: no

# Goal
R12b-strip-core checkpoint 2, split out: "Sidechain key input wired. Done when ducking fixture PASS" at the ENGINE GRAPH level. The DSP side is done and tested (R12b-strip-core cp1: compressor/gate external key, Fx-level ducking rows in the STRIP error table). What is missing: nothing fills `mmdsp::Chain::process(..., const KeyIn* keys, ...)` - both call sites in RtEngine.h guardedChain/runChainAutomated pass nullptr - and no project/graph field names a key source.

# Design (from R12b-strip-core; review with senior-engineer before coding, record its findings)
Data
- MusicInsert gets optional `keyFrom: string` (a track id; compressor and gate only). Unknown to 1.6.11 (kept verbatim by the forward-compatible reader; there it plays with its own input, as "External with nothing connected" does today). Validation: the id exists, is not the insert's own track, not the master; refused otherwise. Deleting the source track clears `keyFrom` in the same command (one undo step).
- The key is the source track's POST-FADER signal (what you hear from it). Pre-fader can be a later option (a `keyPre` flag), not now.
Graph / protocol
- GraphInsert gets optional `key: number` = graph index of the source track (graph tracks are mix-ordered). validateChain/onlyFields accept `key` on kinds 4 and 6 only; Main.cpp parseChain/parseInsertFields the same. Field-level protocol 31 (an older service would silently key from self).
- Mix order: a key edge is a routing edge for ordering. The renderer's mixOrder and the cycle check include key edges (source before keyed track); native setGraph refuses `key >= own index` ("routing cycle or tracks not in mix order", same rule as sends).
Engine (RT rules: no locks/allocations/waits on the audio thread)
- setGraph (control thread) builds, per keyed insert, an edge {from, toTrack, pos, delay} and allocates its key buffer pair (kMaxBlockDsp frames each) before publishing the graph; the graph owns them. Count bounded by kMaxTracks x kMaxInserts.
- buildSchedule: level(keyed track) >= level(source) + 1, so the multicore level barrier orders them.
- Parallel path: the keyed track reads mcNodes[from].postL/R (kept for the whole block), delayed through the source's PDC ring by the edge delay, into its key buffer before its chain runs.
- Serial path: the shared scratch NodeOut is overwritten per track, so pushTrack(from) copies the post output (delayed) into each outgoing key edge's buffer, like busIn accumulation.
- PDC: Pdc.h already anticipates it ("a sidechain feed is one more edge (delay A(t) - out(s))"): add the key edge to plan() so the key lines up with the keyed track's own (delayed) input at its insert. The edge adds no latency to the graph total unless the source arrives later than the keyed track (then the keyed track is delayed, as for sends).
- Chain::process gets the KeyIn array for the keyed track (null entries for positions without a key). A source that is muted or silent gives a silent key (no ducking) - documented.
- Offline render (mix export, stems) uses the same graph code path, so export = real time (null test on a keyed project).
UI
- Compressor/gate editor: a "Key source" list (None / each other track by name) next to Key input; picking a track also sets Key input = External (one command, one undo step). The strip thumbnail shows a small key mark when a key is connected.
- Help: strip-mid-side.md Limits line replaced by a "Duck music under a voice" section with a real shot; effects.md Key input line updated.

# Senior-engineer review of this design (2026-11-15, sonnet): APPROVE WITH CHANGES - all accepted, build them in
1. A key source must be forced onto the ROUTED path in setGraph (o.postL/R is only written there); it leaves the plain bit-exact path - state it in cp2.
2. Key edges are a separate `keyIn` list, never Track::inputs (that list feeds bus sums and hasInput); counted only in the schedule level.
3. Fold each key-edge delay into the source's postMax so ringPost exists and is long enough (else the key is silently undelayed).
4. PDC key delay = A(t) + sum of built-in latency of the keyed track's inserts BEFORE pos - out(s); add a per-key offset in TrackIn/plan() and feed(key.to) so the delay is never negative. Gate: key aligns to the pre-look-ahead input. Fixture with a limiter or gate before the keyed compressor.
5. runChainAutomated splits blocks into cells: pass keys offset by `off` per cell; both Chain::process call sites pass the same KeyIn[kMaxInserts].
6. Parallel: DelayRing::read must be const/side-effect free for several readers (verify). Serial: read the ring straight into the key buffer (memcpy at delay 0), not via scratch. Key buffers kMaxBlock (4096) frames.
7. Loading: drop dangling/cyclic keyFrom with a warning (never refuse the project); sanitize in the renderer before setGraph (a refused graph would silence the mix). Do not copy keyFrom into presets, copy/paste to another project or imports; decide track-duplicate (safest: duplicate keeps no key).
8. Stems: decide whether the key follows stem solo/mute (safest: the key is computed from the full-mix source state, so a music stem is ducked exactly as in the mix) - fixture.
9. Graph swap while keyed: Fx resets on an `ext` change, so keep the key connected across a swap when the edge is unchanged; swap fixture (no click). No key buffer allocated when no insert is keyed. Bound: worst case ~12 MB, doubled during a swap.
10. Mid/side + external key: the key stays raw L/R while the gain applies to M or S (already documented in strip-mid-side.md).

# Checkpoints
1. Data + graph + protocol 31 + mix order with key edges. Done when: unit tests (audioGraph, audioInserts, mixOrder) refuse cycles/self/master keys, keyFrom round-trips save/load byte-identical, an older-format reader keeps it, requiredVersion = 31 only with a key.
2. Engine key edges (serial + parallel + PDC). Done when: native rt/pdc fixtures PASS - a voice track keying a music track's compressor ducks it by the expected dB on the same block in serial and multicore modes (identical output), with a 64-frame and a 4096-frame block, with plugin latency on the source (aligned within 0 samples), no allocation in render; RT soak with a keyed chain shows no new xruns; mix export of a keyed project nulls against the real-time render; plus the review fixtures: insert before the keyed compressor (latency offset), automated keyed chain (cells), graph swap while keyed (no reset), deleted source, stem render, no key buffers when nothing is keyed.
3. UI picker + help + harness shots (7 themes) + undo. Done when: harness check picks a key source, exports, and the exported file is ducked (measured), Ctrl Z restores; help updated with real shots.

# Manager decisions (made by claude-opus in R12b-strip-core; safest in-scope options)
- Key = source post-fader; pre-fader deferred (keeps one edge kind; matches what the user hears).
- Built-in compressor/gate only; plugin sidechain buses (busNegotiation.ts) are a separate task.
- Muted/soloed-away source = silent key (no ducking), documented, never a hidden pre-mute tap.
- Protocol field-level bump (31), same pattern as 23-30.

# Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases.
- No trademark product names in UI/help; Patent: line required.
- User-visible feature ships docs/help + COVERAGE + harness shots.
- Commit rule: after relevant tests pass, commit on develop with "1.6.12 mix: R12b-strip-sidechain-routing ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
