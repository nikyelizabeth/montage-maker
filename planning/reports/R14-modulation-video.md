# R14-modulation-video — report
Agent: claude-opus
Result: done (cp1 done; cp2 help + shots needs UI + preview/export wiring, moved to follow-up planning/queue/4001b-R14-modulation-video-b.md with review 4001b1-UIREVIEW-R14-modulation-video-b.md)

## Run 8 (2026-11-18, claude-opus) — closing
- `npm run lint:boundaries`: now passes (WARN lines only; ends "UI layers: 404 allowlisted-or-new hits in 84 file/rule entries; ratchet ok."). The stray staged src/renderer/src/musicVideo/ files are gone from the index, so the runner autocheck failure is resolved; no code change needed.
- Codex decision: the task's Must-not-touch lists planning/queue, but CURRENT-RULES "Finishing a task" requires the agent to write the follow-up itself (and there is no "Manager stop" section). I wrote only the two follow-up files (4001b build task + 4001b1 UI review, prefix from source queue file 4001a), nothing else under planning/queue.
- Working tree had many pre-existing dirty planning/ paths (shots, queue deletions, reports) from other sessions; not touched, not committed.

## What / why
Music-driven visual modulation, model and evaluation (checkpoint 1). The EP-2 modulators of the music section (LFO, step sequence, envelope, MIDI source) can now be bound to picture settings of a video layer, read on the Combined transport clock.

- New pure module `src/shared/music/visualModulation.ts`:
  - `VISUAL_PROPS`: opacity, scale, positionX/Y (frame fractions), rotation (deg), brightness, contrast, saturation, blur (px), each with range, neutral value and unit.
  - `VisualModBinding` { modulator, layer (video layer id or `output`), prop, depth, curve?, min?, max?, base? }, stored as the optional, additive `visualModulation` list on the music section. `visualModulationProblem` validates it (cap 64, no duplicate modulator+layer+prop, safe ids). `readVisualModulation` returns none for an unreadable list and never rewrites it.
  - `prepareVisualModulation(section, fps, sync)` builds the sources once with the EP-2 `prepareModulator`. `at(frame)` returns layer -> values. A frame becomes the master sample through the transport contract (`videoFrameToMusicSample` with the SyncModel offset). The sample is clamped to the same baked range the audio lanes use (`modulationEnd`), so past the song end the last value holds, as in audio.
  - Combine rule is the audio one in normalised 0..1: clamp(tightest min/max, base-or-neutral + sum depth * response(out)).
  - Notices: missing modulator, audio follower (it needs the live signal, so pictures can't use it yet), switched off, empty song. Other bindings keep playing.
- Preview/export parity by construction: every source is a pure function of project data and the frame number (no wall clock, no audio signal). The test checks that two independent preparations agree on 200 frames.
- Ships dark: no preview, export or UI code reads the list yet, so no user-visible change and no new command or automation id. No RT, IPC, native, protected-media or project-migration change.

## Commits
- see CODEX-LOG line (this commit): visualModulation.ts + test + MAP + report/STATE.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts`: tests 9, pass 9, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `npm run docs:map`: Generated docs/MAP.md (2548 inventoried files).
- Full `npm test` (once): tests 5918, pass 5907, fail 1, skipped 10. The one failure is `✖ repository UI layer allowlist is current (ratchet passes on the real tree)`: added = src/renderer/src/musicVideo/assistState.ts, cmWave1.ts, MusicVideoAssists.tsx ("renderer file is outside a known layer folder"). These are the stray files already listed for the Manager to delete in earlier runs; they are not this task's files.

## Manager: delete (pre-existing, not from this task)
- src/renderer/src/musicVideo/ (stray; unstage + delete), which makes the full suite green again.
- `npm run build`: not run (no UI/build change).

## Autocheck lint:boundaries FAIL (2026-11-18T00:53:55), run 2
- Re-ran `npm run lint:boundaries` (exit 1). The only FAIL lines are the three new layer violations for `src/renderer/src/musicVideo/assistState.ts`, `cmWave1.ts` and `MusicVideoAssists.tsx`. `git status` shows them as `A` (staged, never committed). Commit 88a5359 does not contain them; everything else is WARN only.
- I can't fix this within the rules: agents may not delete or move files, and moving them into a layer folder would mean finishing someone else's R13-CM-wave1 work outside Owns. Manager: unstage + delete `src/renderer/src/musicVideo/` (or move it to planning/_to_delete/). After that lint:boundaries and the full-suite ratchet test pass.
- This commit is limited to this task's planning files (pathspec commit), so none of the stray staged files are committed.

## Run 3 (2026-11-18)
- `npm run lint:boundaries`: exit 1; the only FAIL lines are the same three `src/renderer/src/musicVideo/` layer violations (assistState.ts, cmWave1.ts, MusicVideoAssists.tsx). Nothing changed since run 2.
- Agents can't fix this, and each note commit re-triggers the autocheck, so further runs of this task only add noise. Manager: delete the stray folder (it is staged, never committed), file R14-modulation-video-b from the block below, and close this task.

## Checkpoint 2 (help + shots + COVERAGE): not done, on purpose
There is no UI and no preview/export path that reads the bindings yet, so there's nothing to screenshot. A help page describing a control that does not exist would be untruthful. `docs/help/music-video/music-driven-visuals.md` stays the honest "Not available yet" stub. `docs/help/COVERAGE.md` is outside Owns (and has staged edits from another session), so it stays unchanged.

## Follow-up (Manager: file as a queue task; this task's Must-not-touch covers planning/queue*)
```
Status: ready
Model: opus
Agents: claude-opus
Id: R14-modulation-video-b
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-modulation-video
Owns: src/shared/music/model.ts (setVisualModulation command only), src/shared/**/visualMod*, src/renderer/**/combined/**/modulat*, the Music Video preview compositor apply point, the export filter-graph apply point, test/**/modulationVideo*, docs/help/music-video/music-driven-visuals.md, docs/help/COVERAGE.md, docs/help/OFFLINE-INDEX.md, planning/app/checks/r14-modulation-video.mjs
Patent: none known
Checkpoints:
1. `setVisualModulation` music command (one undo step; validates with visualModulationProblem; empty list removes the key). Done when model test PASS.
2. Preview + export read prepareVisualModulation(...).at(frame) per frame and apply opacity/scale/position/rotation/colour/blur to the layer; parity test (preview frame value == export filter value on N frames). Done when the parity test passes.
3. UI behind a Labs flag: "Modulate picture" in the Modulation dialog / clip inspector (shared components, Ctrl K command), notices shown. Done when harness passAll 1366+1440 in all themes.
4. Help page music-driven-visuals.md + real shots + COVERAGE + offline help. Done when COVERAGE updated.
Manager decisions: audio follower for pictures stays out until an engine-side envelope feed exists (notice explains).
```

## Decisions
- Stored on the music section next to `modulators` (the bindings name modulators by id; one project, no second store). The field is optional and additive, and unknown data is kept.
- Neutral values per property (opacity 1, scale 1, ...) act as the centre when `base` is absent, so a binding with depth 0 leaves the picture unchanged.
- Bindings use the same audio point cap (`MOD_LANE_POINTS`), so a picture reacts to exactly the envelope/step events the audio hears.

