## STATE (updated 2026-11-18T12:00 by claude-opus)
Last commit: (this commit) CP4 M4 Ctrl K commands + report; before: b7473b6ce CP5, f5316a20c CP3, 76715f008 CP2, 5bf4cd58a CP1
Done: CP1-CP6 (M1-M4, L1-L13), full npm test 6004/5994/0 fail/10 skip, harness 5/5
Next action: none (task done; manager may queue 3902z1m1-UIREVIEW-FIX-REVIEW-1.6.15-ml).
Failing: none
Files in progress (uncommitted): none (runner-dirty planning/app/shots, queue files left untouched)

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.15-ml
Release: 1.6.15
Lane: A
Size: medium
Depends: REVIEW-1.6.15, QA-1.6.15
Overlap-ok: yes (manager 12:01: release fix, lane B touches unrelated lines)
Owns: src/renderer/src/preview/follower.ts, src/renderer/src/preview/followTransport.ts, src/renderer/src/preview/engine.ts (follow hooks only), src/renderer/src/store/monitorRecord.ts, src/main/audioIpc.ts (rec status broadcast on service stop/exit only), src/renderer/src/store/musicVideo/cmWave1.ts, src/renderer/src/store/musicVideo/cmWave2.ts, src/renderer/src/store/musicVideo/cmWave2Takes.ts, src/renderer/src/components/musicVideo/*, src/shared/music/freezeStatus.ts, src/shared/music/visualModulation.ts, src/shared/commands.ts, src/shared/commandOrganisation.ts, test/fixtures/shortcut-snapshot.json, test/fixtures/ui-feature-inventory.json, docs/help (music video assists, transport follower, burn-audio-cd, cd-master pages), test/previewFollower.test.ts, test/recordVideoMonitor.test.ts, test/cmWave1.test.ts, test/cmWave2*.test.ts, test/freezeStatus.test.ts, test/visualModulation.test.ts, planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; native/ (no native change needed); project format (no new fields); planning/queue*
Tests: typecheck; the test files above that exist (add small ones for M1, M2, M3, L4, L10); full npm test once before the last commit
Patent: none (fixes to user-initiated assists; no auto-apply added)

# Goal
Fix the medium and low findings of planning/reports/REVIEW-1.6.15.md. Read its Findings section first: it has the evidence lines and the failure examples.

## Checkpoints
1. **M1 follower stop once.** `TransportFollower.step` acts on a stopped master only on a playing->stopped transition (or when the stopped `samplePosition` changes), not on every heartbeat `seq`. Test: 5 stopped heartbeats with new seq and the same position give exactly one `stop` step. Done when the test passes and previewFollower tests stay green.
2. **M2 REC badge clears.** When the audio service stops or exits, main broadcasts an idle `audio:rec:status` (recording false), or the monitor clears on a service-down signal. Test: noteRecStatus(recording) then the idle signal -> `linkLocateAllowed()` true, badge idle. Done when tested.
3. **M3 hits respect locks.** `applyHitEffects` skips `p.locked === true` panels (counted as skipped). Test: locked lane unchanged after Apply. Done when tested.
4. **M4 Ctrl K for assists.** Register `combined.assist.energy|cuts|coverage|hits` toggles and `combined.assist.next|accept|dismiss`, `combined.hits.apply`, `combined.takes.sync`, `combined.takes.buildAngles`, `combined.takes.angle1..9` (or one angle command with the number key) in shared/commands.ts + commandOrganisation (tiers/surfaces), command map, ui-feature-inventory, shortcut snapshot. Not exposed to automation. Help pages drop "No Ctrl K commands yet". Done when commandState/inventory/shortcut tests pass and one harness check shows them in Ctrl K.
5. **Lows.** L1 hold at 0 during pre-roll without re-seeks; L2 follower yields while the user speed is not 1; L3 a single stale gap does not reset `masterWasPlaying`; L4 `stackTakes` also requires `alt.kind === 'take'`; L5 the displaced original keeps its own kind; L6 buildAngles keeps filler fields or refuses on fillers with fields; L7 guard `beatsPerBar <= 0` in suggestCuts; L8 `.catch` on peaksOf with a short note; L9 `Number.isFinite` clamp in visualModulation; L10 insert-named sources in freeze `usedSources`; L11 stem scope includes audible section keys (spaces); L12 the Apply note counts replaced transitions; L13 "Combined studio" -> "Music Video studio" in the two help pages. Done when each has a test or (UI text) a grep.
6. Report planning/reports/FIX-REVIEW-1.6.15-ml.md, CODEX-LOG line, Status done.

## Manager decisions (already made by REVIEW-1.6.15)
- No critical/high; all items fit the existing architecture, so no owner approval is needed.
- M1: prefer the transition rule (stop once per playing->stopped edge, plus once when the stopped position changes) over a time debounce.
- M4: commands are not exposed to automation (assists stay user-initiated; patent rule).
- If M4 changes visible UI, the manager queues 3902z1m1-UIREVIEW-FIX-REVIEW-1.6.15-ml after this task (one review round cap).
