## STATE (updated 2026-11-15 by claude-opus)
Last commit: (cp3 commit, see git log; cp1 ffef86da1, cp2 deb212ed3) R12b-strip-sidechain-finish cp3
Done: cp3 harness strip-sidechain-key passAll 1366x768 + 1440x900 (export ducked 19.65 dB, 0.00 dB after Ctrl Z), 14 shots, help strip-mid-side.md + effects.md; npm test 5314/0/8, build ok; cp2 Key source picker (InsertEditor keySource prop, keyedChain one setInserts "Set key source", keyStatus reason tooltip, K mark on the thumbnail; no Ctrl K entry: insert params are not registered there); cp1 (a) automated keyed chain 64/333/4096 + 0/3 workers + live == offline; (b) stems: key follows the full-mix source (stemsKey.ts key-only tracks), rt fixture + native keyed stems null test; (c) full test:native 126 pass/0 fail/2 skip; (d) soak:rt keyed vs unkeyed 0 xruns at 64/256/512/1024 (synthetic pacer, not QUIET)
Next action: none (task done; UIREVIEW 3712aab1 already queued)
Failing: none
Files in progress (uncommitted): none (docs/MAP.md + planning/* dirty on entry, not mine)

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-strip-sidechain-finish
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-strip-sidechain-routing
Owns: native/audio-service/test/rt_test.cpp (key fixtures), native/audio-service/src/RtEngine.h (only if a fixture finds a key bug), src/shared/music/keyRouting.ts, src/shared/music/stems*.ts (key under stem solo, only if needed), src/renderer/src/components/music/fx/** (Key source picker), src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/components/music/insertStrip.css, test/strip*, test/stripSidechainKey.test.ts, planning/app/checks/strip-sidechain-key.mjs, docs/help/music/strip-mid-side.md, docs/help/music/effects.md, docs/help/music/images/strip-sidechain-*.png, planning/reports/R12b-strip-sidechain-finish.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; plugin sidechain buses (busNegotiation.ts: separate task); shared ui/ library unless a missing control is added there first
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/stripSidechainKey.test.ts (+ touched UI tests); npm run build:native + npm run test:rt + npm run test:pdc; full npm run test:native once; RT soak with a keyed chain (powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 soak-rt); full npm test + npm run build before the last commit
Placed-from: R12b-strip-sidechain-routing (claude-opus, 2026-11-15); original text planning/roadmap/tasks/R12b-strip-sidechain-routing-original.md
Cursor-suitable: no
Major: yes

# Goal
Finish the sidechain key of the built-in compressor and gate. Already on develop (do not redo):
- cp1 c80801fa2: MusicInsert.keyFrom, src/shared/music/keyRouting.ts (keyEdges / droppedKeyEdges / keyFromProblem / keySourceCandidates / withoutKey / feedsReachWithKeys), setInserts checks a NEW key, removeTrack clears keys to it, mixOrder orders sources first, send/output loop checks include keys, presets + track transfer drop keys, GraphInsert.key (kinds 4/6, earlier index), insertOnlyChanges sends the whole graph on a key change.
- cp2 903d3b7b1: protocol 31 native + TS, engine key edges serial + parallel + PDC (rt_test testSidechainKey: 19.65 dB duck, serial == 1/3 workers, 64 == 4096, limiter on source / before keyed comp aligned exactly, offline == real-time, cut swap no reset, refusals; pdc_test key planner).

# Checkpoints
1. cp2 remainder (engine evidence). Done when rt_test has: (a) an AUTOMATED keyed chain (a parameter lane on the keyed compressor's threshold, so runChainAutomated cuts the block into 64-sample cells) gives the same output at 64/333/4096 blocks and live == offline; (b) a stem render of the music track (other tracks soloed away in the render request) is ducked exactly as in the full mix (key from the full-mix source state; decide and document if the stem path cannot do that, safest = the key follows the full-mix source); (c) full npm run test:native passes (record the time-limit behaviour if it recurs); (d) keyed RT soak shows no new xruns versus the unkeyed soak (QUIET rules if hardware is used; contaminated runs are not a pass).
2. UI picker + undo. Done when: the compressor and gate editors show "Key source" (None / every track keySourceCandidates() returns, by name) next to Key input; picking a track sets keyFrom AND Key input = External in ONE setInserts (one undo step, label "Set key source"); None removes keyFrom; a key that does not play (droppedKeyEdges) shows a short reason in the picker's tooltip; the strip thumbnail shows a small key mark when connected; registered in Ctrl K only if the strip registry pattern already does that for insert params; unit tests for the command and the mark.
3. Harness + help. Done when planning/app/checks/strip-sidechain-key.mjs (desktop mode) picks a key source on a music track, exports the mix, measures the exported music is ducked under the voice (dB printed), Ctrl Z restores (graph without key); 7-theme shots of the picker at 1366x768 and 1440x900 Read and compared; docs/help/music/strip-mid-side.md Limits line replaced by "Duck music under a voice" with a real shot, effects.md Key input line updated (muted source = no ducking; key = what you hear from the source track).

# Manager decisions (claude-opus, R12b-strip-sidechain-routing)
- Key = source post-fader; muted or soloed-away source = silent key (no ducking), documented.
- A stored key that cannot play (missing/self/master/folder/loop) is kept in the file and not played; never refuses a project load or the graph.
- An unrelated edit carries a dangling key unchanged; only a NEW or changed key is validated.
- A folder cannot be a key source (no own output); the master chain takes no key.
- setInsert never carries `key`; any key change sends the whole graph.
- A live graph swap crossfades from the DRY outgoing graph (existing behaviour for every chain): keyed or not, a heavily compressed track briefly crossfades from its uncompressed copy. Not a key property; the cut-swap fixture proves the key itself is kept.
- docs/MAP.md was dirty on entry to the parent task and not committed; regenerate it (npm run docs:map) in this task if it is clean on entry.
