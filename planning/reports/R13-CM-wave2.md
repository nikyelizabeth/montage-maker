# R13-CM-wave2 — Music Video CM-3..6 (report)
Agent: claude-opus
Result: partial (cp1a CM-4 done and committed; CM-3, CM-5, CM-6 remain, see "Next")
Release: 1.6.15 · Lane A · Patent: none known (CM-4 is rule-based energy-rise peak picking on our own waveform curve; hits are shown, never auto-applied or auto-snapped; Apply is user-initiated)

Runs 1-6 (earlier on 2026-11-18) were "waiting" on R13-CM-wave1; wave1 is now done (1cdf741e5), so this run started cp1.

## cp1a — CM-4 music-driven effects (hits lane)
What and why: the roadmap item "audio-reactive effects (kick -> zoom/flash/glow) shown as editable hit lane", built on what already exists so preview and export draw it the same way with no new project format or render code:
- **Hits lane** (Music Video timeline, Advanced view, over the video tracks; **Hits** toggle in the Combined bar): one mark per song hit, height by strength, tooltip with time + bar/beat. Hits = rises of the song energy (the CM-1 curve, at 20 bins/s instead of 4) over the previous 0.15 s, local maximum within ±0.1 s, not near silence, at least max(0.12 s, ¼ beat) apart. Sensitivity **Strong only / Normal / Every hit**.
- **Editable**: click a mark to switch that hit off/on (outline when off), **All on** restores; **Where** = Whole song or one section.
- **Apply (n)**: for each hit that is on, the clips under it are split (or an existing join right there is reused) and the clip starting at the hit gets a short transition override, centred on the hit: **Zoom** = pulse zoom (intensity 0.35), **Flash** = fade through white, **Swell** = breathe (0.3). Length = min(effect max 0.3/0.16/0.4 s, ½ beat), ≥ 2 frames. One undo step ("Hit effects: Zoom on 3 hits"); a dry run on a copy first, so a no-op never adds an empty undo step. Hits over filler/no footage, scene edges or title cards are skipped and counted in the note.
- Transitions are centred on the join and never move a clip (`Transition.duration` contract in shared/types.ts), so the song sync is unchanged; any effect can later be edited/removed in the clip's Transition settings.
- View state (lane on, sensitivity, effect, where, switched-off hits) is session-only like wave1's (`store/musicVideo/hitState.ts`); nothing saved, no new storage key.

### Files
- new `src/renderer/src/store/musicVideo/cmWave2.ts` (pure: `detectHits`, `hitKey`, `hitTransition`, `applyHitEffects`)
- new `src/renderer/src/store/musicVideo/hitState.ts` (session state + `applyHits` = one `store.edit` + `settleEdits`)
- new `src/renderer/src/components/musicVideo/MusicVideoHits.tsx` (`useHitsModel`, `HitsToggle`, `HitsControls` toolbar, `HitsLane`)
- `src/renderer/src/components/musicVideo/MusicVideoAssists.tsx` (fine energy curve while the lane shows, mounts the three pieces), `musicVideoAssists.css` (tokens only)
- `test/cmWave2.test.ts`; harness `planning/app/checks/r13-cm-wave2.mjs`
- help `docs/help/music-video/music-video-assists.md` (new "Hits and hit effects" section, title), image `docs/help/music-video/images/music-video-hits.png`, README row, OFFLINE-INDEX row, COVERAGE row, `src/shared/offlineHelpPages.generated.ts` regenerated, `docs/MAP.md` regenerated (+3 ui, +1 test file only)
- No App.tsx, shared model, IPC, main, export or native change. No automation/exposed-commands change.

### Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/cmWave2.test.ts`: tests 4, pass 4, fail 0 (first draft of the near-silence case was trivially true; fixed so it really exercises the rule; a resumed bed after silence correctly counts as a hit).
- `... test/cmWave2 cmWave1 help offlineHelp designCheck designTokens uiLibrary accessibility typographyScale`: tests 58, pass 58, fail 0.
- `npm run design:check`: first run FAILED on the `#ffffff` flash colour in cmWave2.ts (project data, not styling) → line marked `design-check-allow` with the reason → `design:check: OK`.
- `npm run typecheck`: clean. `npm run lint:boundaries`: "UI layers: 404 allowlisted-or-new hits in 84 file/rule entries; ratchet ok." `npm run build`: ok.
- Harness `node planning/app/checks/r13-cm-wave2.mjs` (isolated startFresh, musicStudio on): **7/7 ALL PASS** — hits at all 6 bursts [4, 7, 12, 18, 21, 24.5] with Apply (6); switch off → Apply (5) + All on → Apply (6); Where = Chorus → Apply (4); Apply → clips 3→6, joins at 18/21/24.5 with pulseZoom, note "Zoom on 3 hits · 1 without footage skipped", total 30 s kept; Ctrl+Z → back to 3 clips, no transitions; Light shot.
- Full `npm test`: not run (not the task's last commit; CURRENT-RULES §5).

## UI self-review (shots vs planning/designs/concept/CombinedV5.png)
Shots: `planning/app/shots/r13-cmwave2-mirage-1366x768.png`, `r13-cmwave2-applied-mirage-1366x768.png`, `r13-cmwave2-light-1366x768.png`.
Fixed during review: (1) first version put sensitivity/effect/where/Apply in the Combined bar → at 1366 px it overflowed ("Apply (6)" wrapped, controls ran into Height/Shuffle) → the bar keeps only **Hits**; the settings moved to a small toolbar over the video tracks. (2) Toolbar at the top right hid the 21 s and 24.5 s marks → lane moved under the coverage strip, toolbar to the bottom right; all marks visible and clickable.

| Element | Board (CombinedV5) | Ours | Decision |
|---|---|---|---|
| Hit lane | not on the board (CM-4 is in the roadmap table only) | accent-2 marks under the coverage strip, height by strength | new; same tokens/language as wave1 overlays |
| Effect choice | — | Zoom / Flash / Swell select in a panel-coloured toolbar (same card style as the suggestion card) | neutral names (no trademarks); "glow" → Swell (breathe), the closest existing look |
| Apply | — | primary button with count, one undo step | matches Tab-accept being one step |
| Bar | Energy / Cuts / Coverage + summary | + Hits toggle; bar fits at 1366 | ok |
Remaining polish (not blocking): the toolbar can cover clip content at the far right of the view (like the suggestion card); at S track height it may touch the lane.

## Decisions
- CM-4 effects = existing transitions on a split, not a new "audio-reactive effect" render path: preview/export parity is inherited from the transition code (already parity-tested), no project-format change, fully undoable and editable afterwards. A true continuous audio-reactive parameter (e.g. glow amount following the kick envelope) needs compositor + export work → follow-up below.
- No Ctrl K commands (same reason as wave1: shared/commands.ts, command map, inventory, shortcut snapshot and exposed-commands review are outside Owns). Help says so.

## Next (Status stays ready; next run continues here)
- **CM-3 Multicam performance takes**: feasible in renderer: `preview:waveform(file)` gives 100 Hz peaks for video files with sound, so takes can be synced to the song by envelope cross-correlation (pure, testable) and placed with existing move/slip ops; angles map onto the existing clip **alternates** (SE-3, `addAlternate`/`cycleAlternate`); live switching = split at the nearest beat + pick alternate. Needs a short design note first (where takes are picked, how "angle lane" shows alternates) — a senior-engineer consult is NOT required (no new IPC/format).
- **CM-5 Karaoke word timing**: needs word timing inside a lyric line → an additive optional field on `LyricEvent` (`words?: {t,end?,text}[]`, requires-feature stamp) in `src/shared/montage/lyrics.ts` + migrate + lyric ops — a project-format change outside this task's Owns (senior-engineer design per CLAUDE.md). Audio alignment stays unfinished (LYRIC_ANALYSIS_ASSIST, patent gate); safe form = user-initiated even/syllable-weighted split of a line, optional beat snap. Per-section caption styles need the caption render path.
- **CM-6 Vertical/square versions**: 9:16 / 1:1 reframe preview, per-shot override and multi-format export in one job touch the compositor, export job queue and project format (mediaTools.ts says "no crop/reframe engine yet") — senior-engineer design required before code; outside Owns.
- Suggest the manager split CM-5 and CM-6 into their own tasks with matching Owns; this task can then finish with CM-3.

## Worktree
Committed: the files listed above + this report, planning/CODEX-LOG.md, planning/CODEX-TASK.md (STATE). Restored: none. Pre-existing modified planning/* files (runner/manager/other agents: AGENT-PROMPT.md, CURRENT-RULES.md, CODEX-TASK-C.md, app/checks/*, app/shots/* …) were not changed by this agent and are left as found.
