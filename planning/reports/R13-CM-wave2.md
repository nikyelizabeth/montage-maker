# R13-CM-wave2 — Music Video CM-3..6 (report)
Agent: claude-opus
Result: partial (cp1a CM-4 and cp1b CM-3 done and committed; CM-5 and CM-6 need work outside this task's Owns — manager split needed, see "Next")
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

## cp1b — CM-3 multicam performance takes (run 8, claude-opus)
What and why: the roadmap item "auto-sync takes to the song (cross-correlation), angle lane, live switching snapped to beat/bar, re-edit after", built only from what exists (no new IPC, project field, render or export code):
- **Takes** toggle in the Combined bar opens a toolbar at the bottom left of the video tracks (one row up while the hits toolbar shows). **Add take…** lists the project's videos with sound (max 9); each take gets a numbered angle button with a sync dot (filled = clear match, outlined = unsure, grey = not synced / no sound).
- **Sync**: each take's sound outline (the existing `preview:waveform` peaks, 100/s, the same cache the timeline uses; protected items stay encrypted at rest as before) → level envelope at 20/s → onset strength (positive rise, z-scored) → normalised cross-correlation against the song's energy curve (CM-1 curve at 0.05 s): coarse (0.25 s) over every lag with ≥ 4 s and 60% overlap, fine (0.05 s) within ±0.5 s, parabolic sub-bin refinement. "Sure" = score ≥ 0.25 and ≥ 1.3× the best alignment at least 1 s away. Classic method (generalised cross-correlation, long prior art); Patent: none known, nothing auto-applied.
- **Build angles** (one undo step, dry run first): on each scene's first own unlocked panel, an empty track (fillers only) gets the first take laid down in sync (a filler before it when it starts later); every plain-speed footage clip then gets the other takes that fully cover it stacked as SE-3 alternates (kind `take`), each with its own synced in point. Re-running restacks (no duplicates).
- **Switch angle**: angle button or keys 1-9 (toolbar focused) at the playhead, snapped **On the beat / On the bar / At the frame**: the clip there is split (hard cut, splitClip's seamless-halves rule) and the clip from the switch shows the take in sync, with the replaced angle stacked (re-synced). A take that ends before the clip does gets a second cut at its end; the rest carries on in sync. A take not rolling there is refused with a note. One undo step per switch ("Angle 2 at 0:12"). Re-edit = switch again or the ordinary Alternates controls (Alt+] / Alt+[).
- Takes list, sync results and snap are session-only (`store/musicVideo/takeState.ts`), like wave1/CM-4 state.

### Files
- new `src/renderer/src/store/musicVideo/cmWave2Takes.ts` (pure: `takeEnvelope`, `syncTake`, `snapTime`, `buildAngles`, `switchAngle`)
- new `src/renderer/src/store/musicVideo/takeState.ts` (session state, `syncTakes`, `buildAnglesNow`, `switchAngleNow` = one `store.edit` each, dry run first)
- new `src/renderer/src/components/musicVideo/MusicVideoTakes.tsx` (`TakesToggle`, `TakesControls`)
- `MusicVideoAssists.tsx` (fine energy curve also while Takes shows; mounts toggle + toolbar), `musicVideoAssists.css` (tokens only)
- `test/cmWave2Takes.test.ts`; harness `planning/app/checks/r13-cm-wave2-takes.mjs`
- help: `docs/help/music-video/music-video-assists.md` ("Multicam takes" section, title, limits, privacy), image `docs/help/music-video/images/music-video-takes.png`, music-video README row, OFFLINE-INDEX row, COVERAGE row; `src/shared/offlineHelpPages.generated.ts` and `docs/MAP.md` regenerated
- No App.tsx, shared model, IPC, main, export, native or automation/exposed-commands change.

### Found on the way (outside Owns, not changed)
- `splitClip` (src/shared/montage/edit.ts `structuredCloneClip`) copies `alts` BY REFERENCE: after any Split of a clip with alternates, both halves share one array, so cycling alternates on one half (Alt+]) also changes the other half's stack, and the second half's stacked in points are not moved on by the split. `switchAngle` works around it locally (own copy + in points moved). Fix belongs in shared/montage/edit.ts (deep-copy `alts` and shift each stacked `in` for plain-speed clips) with a test — follow-up for the manager.

### Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/cmWave2Takes.test.ts`: tests 5, pass 5, fail 0 (first run of the switch test failed on the shared-`alts` issue above → local copy; first harness run failed 3/6 because Build angles only stacks takes that cover the whole clip and the harness take B ended early → added the end-of-take cut + a unit test, and made harness take B cover the song).
- `... cmWave2Takes cmWave2 cmWave1 help offlineHelp designCheck designTokens uiLibrary accessibility`: tests 60, pass 60, fail 0.
- `npm run typecheck`: clean. `npm run design:check`: OK. `npm run lint:boundaries`: "ratchet ok". `npm run build`: ok.
- Harness `node planning/app/checks/r13-cm-wave2-takes.mjs` (isolated startFresh, musicStudio on, two ffmpeg-made takes): **6/6 ALL PASS** — takes added; Sync: A "starts 4.98 s into the song", B "2.02 s before the song" (true 5 / -2: 20 ms, under a frame), both clear; Build angles: filler 0-4.97, A from 4.97 at in 0, B stacked at in 6.986 kind take; playhead 12.3 + angle 2 On the beat → cut at 12.5, B in 14.519, A stacked 7.519; Ctrl+Z one step; Light shot.
- Full `npm test` (once, before this last in-Owns commit): tests 5965, pass 5955, fail 0, cancelled 0, skipped 10 (exit 0).

## UI self-review (CM-3, shots vs planning/designs/concept/CombinedV5.png)
Shots: `planning/app/shots/r13-cmwave2-takes-mirage-1366x768.png`, `r13-cmwave2-takes-switched-mirage-1366x768.png`, `r13-cmwave2-takes-light-1366x768.png`.

| Element | Board (CombinedV5) | Ours | Decision |
|---|---|---|---|
| Takes entry | not on the board (CM-3 in the roadmap table only) | **Takes** toggle in the Combined bar after Hits | same pattern as Hits; bar still fits at 1366 (the edit-mode buttons at the far right already wrapped before this change, see the CM-4 shot) |
| Angle lane | "angle lane" idea | toolbar of numbered angle buttons with a sync dot; angles live as clip alternates (stacked-edge badge on the clip) | reuses SE-3 alternates instead of a new lane: no project-format change, re-edit with existing controls |
| Toolbar | — | same card style as the hits toolbar, bottom left | consistent with CM-4; Light theme reads fine |
Remaining polish (not blocking): like the hits toolbar it sits over the bottom of the video clips at M track height; the bar note can wrap to two lines at 1366.

## Next (Status stays ready; nothing left inside this task's Owns)
- **CM-5 Karaoke word timing**: needs word timing inside a lyric line → an additive optional field on `LyricEvent` (`words?: {t,end?,text}[]`, requires-feature stamp) in `src/shared/montage/lyrics.ts` + migrate + lyric ops — a project-format change outside this task's Owns (senior-engineer design per CLAUDE.md). Audio alignment stays unfinished (LYRIC_ANALYSIS_ASSIST, patent gate); safe form = user-initiated even/syllable-weighted split of a line, optional beat snap. Per-section caption styles need the caption render path.
- **CM-6 Vertical/square versions**: 9:16 / 1:1 reframe preview, per-shot override and multi-format export in one job touch the compositor, export job queue and project format (mediaTools.ts says "no crop/reframe engine yet") — senior-engineer design required before code; outside Owns.
- **Manager**: split CM-5 and CM-6 into their own tasks with matching Owns (both need a senior-engineer design note first), plus one small fix task for the shared `splitClip` alternates issue above (Owns `src/shared/montage/edit.ts` + a test). This task's work inside its Owns is complete (CM-3 + CM-4); this agent could not write those follow-up files because planning/queue* is in Must-not-touch. Then mark this task done.
- Optional CM-3 polish (queue-hold): a manual nudge (± frames) for an unsure take; Ctrl K commands for Sync / Build angles / angle 1-9 (shared/commands.ts, outside Owns).

## Worktree
Run 8 (CM-3) committed: the cp1b files listed above, harness check + its 3 shots and json, this report, planning/CODEX-LOG.md, planning/CODEX-TASK.md (STATE). Restored: none. Pre-existing modified planning/* files of others left as found.
Run 7 committed: the files listed above + this report, planning/CODEX-LOG.md, planning/CODEX-TASK.md (STATE). Restored: none. Pre-existing modified planning/* files (runner/manager/other agents: AGENT-PROMPT.md, CURRENT-RULES.md, CODEX-TASK-C.md, app/checks/*, app/shots/* …) were not changed by this agent and are left as found.
