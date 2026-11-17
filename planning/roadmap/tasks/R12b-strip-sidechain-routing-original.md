# R12b-strip-sidechain-routing (original task text, saved 2026-11-15 by claude-opus before the split into 3712aab)
Queue file: 3712aa-R12b-strip-sidechain-routing.md. Model: opus. Release: 1.6.12. Lane: A. Size: large. Depends: R12b-strip-core.

# Goal
R12b-strip-core checkpoint 2, split out: "Sidechain key input wired. Done when ducking fixture PASS" at the ENGINE GRAPH level. The DSP side is done and tested (R12b-strip-core cp1). Missing: nothing fills `mmdsp::Chain::process(..., const KeyIn* keys, ...)` and no project/graph field names a key source.

# Design
Data
- MusicInsert gets optional `keyFrom: string` (a track id; compressor and gate only). Unknown to 1.6.11 (kept verbatim). Validation: the id exists, is not the insert's own track, not the master; refused otherwise. Deleting the source track clears `keyFrom` in the same command.
- The key is the source track's POST-FADER signal. Pre-fader later (`keyPre`), not now.
Graph / protocol
- GraphInsert gets optional `key: number` = graph index of the source track. Kinds 4 and 6 only. Field-level protocol 31.
- Mix order: a key edge is a routing edge (source before keyed track); native setGraph refuses `key >= own index`.
Engine (RT rules)
- setGraph builds per keyed insert an edge {from, toTrack, pos, delay} and its key buffer pair; graph owns them.
- buildSchedule: level(keyed) >= level(source) + 1.
- Parallel: keyed track reads mcNodes[from].postL/R delayed through the source's PDC ring. Serial: copy after the source renders.
- PDC: key edge in plan(); edge adds no latency unless the source arrives later (then the keyed track is delayed).
- Chain::process gets the KeyIn array. Muted/silent source = silent key (documented).
- Offline render uses the same graph code path (null test).
UI
- Compressor/gate editor: "Key source" list (None / each other track by name) next to Key input; picking a track also sets Key input = External (one command, one undo step). Strip thumbnail shows a key mark when connected.
- Help: strip-mid-side.md Limits line replaced by a "Duck music under a voice" section with a real shot; effects.md Key input line updated.

# Senior-engineer review (2026-11-15, sonnet): APPROVE WITH CHANGES, all accepted
1. Key source forced onto the routed path. 2. Key edges separate from Track::inputs. 3. Key delay folded into the source's postMax.
4. PDC key delay = A(t) + built-in latency before pos - out(s); never negative; fixture with a limiter/gate before the keyed compressor.
5. runChainAutomated: keys offset per cell; both call sites pass the same KeyIn array. 6. DelayRing::read const for several readers; key buffers kMaxBlock.
7. Loading drops dangling/cyclic keyFrom (never refuse); no keyFrom in presets, copy/paste to other projects, imports; duplicate keeps no key.
8. Stems: key computed from the full-mix source state (safest) - fixture. 9. Graph swap while keyed keeps the key (no reset); no key buffers when nothing keyed.
10. Mid/side + external key: key stays raw L/R.

# Checkpoints
1. Data + graph + protocol 31 + mix order with key edges (unit tests).
2. Engine key edges (serial + parallel + PDC): ducking fixture serial == multicore, 64 and 4096 blocks, plugin latency aligned, no allocation; RT soak keyed no new xruns; export nulls; review fixtures (insert before keyed comp, automated keyed chain cells, swap, deleted source, stem render, no key buffers when nothing keyed).
3. UI picker + help + harness shots (7 themes) + undo: harness picks a key source, exports, exported file is ducked (measured), Ctrl Z restores.

# Manager decisions
- Key = source post-fader; built-in compressor/gate only (plugin sidechain buses separate); muted source = silent key; protocol field-level bump 31.
