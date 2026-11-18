# REVIEW-1.6.14: Pro DAW advanced (part 2), full review

Agent: claude-opus
Result: done
Date: 2026-11-18

## Scope and prerequisites (checkpoint 1)
- **Dependencies proved:** R-release-1.6.13 (`planning/reports/RELEASE-1.6.13.md`, QA sha `ba5af79ad`, QA-1.6.13 done). Every
  1.6.14 feature report says `Result: done`: R14x-sample-pencil-and-record-safe, R14xa/R14xab/R14xabc record-on-signal,
  R12b-scale-aware-piano-roll, R12b-multi-clip-midi-edit, R14x-synced-preview-and-note-repeat, R14xb/R14xbb note repeat,
  R12b-inactive-tracks(-polish), R14x-automation-follows-clips-and-write-selection, R12b-snap-to-transients(-peaks-ingest),
  R12b-disk-streaming-sampler.
- **Exact diff:** the 1.6.14 feature code mostly landed before `f782839b2` (the end of the REVIEW-1.6.13 range). It came through
  lane-b integrations and the disk-streaming commits `cc129ee4f..33adb5fd8`. Earlier reviews covered only part of it:
  - REVIEW-1.6.12-full (`c2f10889c..31b3e9fd5`, native/main/shared) reviewed the disk-streaming native and main code and the
    R14xa native record-on-signal.
  - REVIEW-1.6.13 reviewed the R14xab wiring and the R14xb native repeater.
  - Neither one read the **renderer and shared feature logic** of the 1.6.14 features. That is the main subject of this review.
- **New since `f782839b2` in main/preload/shared/native** (`git diff --stat f782839b2 HEAD -- src/main src/preload src/shared native/src`,
  13 files, +513/-18): R14xbb `audio:noteRepeat:set` (audioIpc, preload, audioProtocol `noteRepeatSet` validator, shared
  noteRepeat payload helpers), FIX-REVIEW-1.6.13-ml (`mainProtected`, musicAnalysis restore, store sealing). The rest is
  1.6.16 work, which is out of scope but read for format safety: `setClipAnchor` is lock-checked and additive.
- Anticipative processing and audio-to-MIDI were moved out of 1.6.14 (manager note) and were not reviewed.

## Verdict
**No critical or high findings.** 5 medium and 4 low findings. Every 1.6.14 feature is behind a Labs flag that defaults to off
(`src/shared/flags.ts` rows 51-171), and none of the findings loses data on disk or weakens security. Each medium is a wrong
result in a Labs feature, and every such edit can be undone. QA-1.6.14 may proceed after the combined fix task (or with
these findings listed as known Labs issues, if the manager prefers).

The medium and low findings go into one combined fix task: `planning/queue-hold/3802z1m-FIX-REVIEW-1.6.14-ml.md`
(Status: ready). I wrote it to queue-hold because this task must not touch `planning/queue`. **Manager: move it into queue/ so it
runs before QA-1.6.14.** There are no critical or high findings, so there is no `3802z1a+` task.

## Findings

| # | Sev | Area | Finding | Evidence | Fix |
|---|-----|------|---------|----------|-----|
| M1 | medium | note repeat engine wiring (R14xbb) | The track number sent to the engine does not match the live instrument host's numbering. `liveInstrumentWireTrack` gives the selected track its 1-based index among **all** MIDI/instrument/drum tracks. The host numbers only tracks that **have MIDI clips and are not muted** (`buildInstrumentScore`, `out.length + 1`). If an earlier instrument track has no clips or is muted, or the selected track has no clips yet (the usual case when playing pads into a new drum track), the repeater targets another track or none at all. Because `enginePath` is true, the host-timer fallback is turned off too, so holding a pad plays one note with no repeats, or the repeats sound on the wrong instrument. `enginePathActive` also stays true after an engine restart or a host retire/rebuild, because nothing republishes on those events. | `src/shared/music/noteRepeat.ts:304-313` vs `src/shared/music/instrumentScore.ts:43-49` (used live by `src/main/instrumentLive.ts:165`); native match `NoteRepeat.h:149,161` (`e.track != settings.track`); republish only on settings/Labs/track/tempo (`LowerPanel.tsx:81-83`) | Let main resolve the wire track from the live host's own map (renderer sends the track **id**; main looks it up in the started host's `wire` map and replies `enginePath:false` if it is absent). Republish when the host starts or the service restarts. Add a test with a clip-less first instrument track. |
| M2 | medium | inactive tracks | If a MIDI/instrument/drum track that has MIDI clips is marked inactive, **all** instrument playback and every render/bounce fail. `withoutInactiveTracks` removes the track but leaves its clips in `section.midi.clips`. `buildInstrumentScore` then refuses the whole score ("MIDI clip references a track that is not a MIDI/instrument/drum track"), so live instruments stop and `audio:render:start` returns an error. It fails loudly and nothing is lost, but the feature promises that inactive = absent. | `src/shared/music/inactiveTracks.ts:37-48` (no `midi` filtering); `src/shared/music/instrumentScore.ts:56`; callers `audioPlaybackIpc.ts:528,580,624`, `instrumentLive.ts:165` | In `withoutInactiveTracks`, also drop the `midi.clips` whose `trackId` is in `gone` (keep the input unchanged). Add a test: an inactive instrument track with a clip, then `buildInstrumentScore` on the result is ok and has one fewer wire track. |
| M3 | medium | automation follows clips | A grouped or multi-clip move (a `batch` of `moveClip`) builds each clip's follow plan against the **original** section, then runs all the plans in one sequence. Example: adjacent clips A [0,1 s) with a point at 0 and B [1 s,2 s) with a point at 1 s, both moved +1 s. A's plan sees B's point at 1 s as a collision and removes it, then moves 0 → 1 s. B's plan then moves "the point at 1 s" (now A's) to 2 s. The result is one point at 2 s with A's value: B's value is lost and A's point is in the wrong place. No error is shown (undo restores it). Points that sit on clip boundaries are common, so this case is common too. | `src/shared/music/automationFollow.ts:343-366` (`expandOne` per command against `section`), `:101-118` (collision removal ignores other clips' moved sets); `automationOps.ts:89-95` | Merge per-curve plans across the whole batch: collect every moved position per curve, call `planAutomationMove` once per curve with the union (same delta), or plan each command against the section after the previous commands ran. Add a test with two adjacent clips that have boundary points. |
| M4 | medium | write automation to selection | The range writes add points only **at** the range edges (lo/hi) and add no guard points just outside them. The curve outside the selection therefore changes. **Relative write:** the segment from the previous point to lo now ramps to the bumped value, and with no later point the bumped value is held after the range to the end of the lane. Example: a +3 dB trim of 20-30 s on a lane whose last point is at 10 s leaves the rest of the song +3 dB. **Write current / snapshot:** the same ramp happens into the range, and after it the written value is held. | `src/shared/music/automationWriteSelection.ts:86-136` (`planWriteCurrentValue`), `:210-242` (`planRelativeWrite`) | Before writing, add guard points with the current curve value at `lo-1` and `hi+1` (when the curve is not already flat there, and only where those positions are free), the same way the existing touch/latch record path keeps edges. Add tests asserting `automationAtSample` outside the range is unchanged. |
| M5 | medium | synced sample preview | Tempo sync stretches the wrong way. E9 `ratio` is **output length / base length** (`clipStretch.ts:6`, `stretchDsp.ts:53`), but `ratioFromBpms` returns `projectBpm / sourceBpm`. A 100 BPM loop in a 150 BPM project gets ratio 1.5 (50 % longer) and is heard at about 67 BPM instead of 150. The unit test asserts the inverted value (`ratioFromBpms(100,150) === 1.5`). This affects only the audition (no project change). | `src/shared/music/samplePreview.ts:84-88`, `:150-154` → `store/samplePreview.ts:152-166` (`derive.stretch` with `plan.settings`); `test/samplePreview.test.ts:28-33,77` | `ratio = sourceBpm / projectBpm` (clamped). Fix the tests and check the summary text. Add one listening/length check: a 2 s loop at 100 → 150 BPM renders about 1.333 s. |
| L1 | low | note repeat IPC | `validateRequest({ type: 'noteRepeatSet', id: 1, ...body })` spreads the renderer body **after** `type`/`id`, so a body with its own `type` changes which validator runs. It cannot be exploited today: the request that is sent is rebuilt field by field with `type: 'noteRepeatSet'`, and native re-checks it. But the cast `req as Extract<…noteRepeatSet>` is then unsound. | `src/main/audioIpc.ts:619` | Spread first: `{ ...body, type: 'noteRepeatSet', id: 1 }`, or refuse a body that has `type`/`id`. |
| L2 | low | note repeat pads | If `enginePathActive` flips between pad down and pad up (a publish reply lands, or Labs/settings change), the pad-up path changes. Down sent through `engine` (a plain note-on), then up through `host-timer`, only stops the scheduler and never sends note-off, which leaves a stuck note. | `src/renderer/src/store/noteRepeat.ts:155-178` | Remember the path per held pitch at pad down and use it at pad up. |
| L3 | low | note repeat (renderer) | `window.__mmNoteRepeat` (get/set/publish) is installed in production builds, not only in test-hook builds. It is renderer-only and adds no new IPC power, but it is test surface in shipped code. | `src/renderer/src/store/noteRepeat.ts:180-195` | Install it only when test hooks are on (same gate as the other harness globals). |
| L4 | low | inactive tracks (docs/comment) | The module header says "nothing is loaded for it". Hosted plug-in slots of an inactive track are still synced and loaded, because `pluginSlots.sync(m.section)` gets the unfiltered section. This matches the R12b-inactive-tracks report ("no native unload"), but the comment (and the help page, if it says the same) overclaims. | `src/main/audioPlaybackIpc.ts:559-560`; `src/shared/music/inactiveTracks.ts:2-4` | Either sync slots from the filtered section (slots of inactive tracks get closed and reopen on reactivate), or correct the comment and help text to "not played or rendered; hosted plug-ins stay loaded". |

## Checked and clean
- **Record-safe / record-on-signal (R14xa/ab/abc + FIX-REVIEW-1.6.13-ml).** REVIEW-1.6.13 M1 is fixed:
  `pushArmedRecordSettings` sends `recordSafe` to an already-armed strip after a change and after undo/redo (fingerprint
  subscription), and native disarms when it is turned on (`Main.cpp:5735-5743`). L2 is fixed: `recordOnSignal` is left out mid-take
  (`musicRecord.ts:51-58,74-79`). Native keeps record-safe per strip (`RecEngine.h:131-146`), so the plain `{armed}` arm in
  RecordInputs is still refused for a safe strip. The rec-strip ordinal is the same audio-track index on every arm path.
- **Note repeat RT/native (R14xb) and protocol.** The `noteRepeatSet` TS validator matches native `mmrepeat::valid` (rate list,
  swing 0..100, gate 1..100, velocity 1..127, bpm 1..999, track ≠ 0 when enabled). Strict field list. The IPC never starts the
  service (status `ready` only). With no active instrument host it sends `enabled:false`. Protocol 42, new request only.
- **Sample pencil.** It is stored as an offline history step and the original audio is never written. Strokes are validated
  (≤64 per step, ≤48 000 samples, finite values in [-1, 1], channel -1..7) on the shared offline-op path that also validates
  project files on open (`offlineProcess.ts:72`). Playback and export share `renderHistory`, so they agree.
- **Multi-clip MIDI edit.** One `batch` (one undo). A stale or duplicated ref refuses the whole edit. Each clip goes through
  `validateMidiData`. The visible-note list is capped at 1024 and checks the viewport geometry.
- **Scale-aware piano roll / snap to transients.** These are pure control-plane helpers. Transient lists are capped
  (`MAX_TRANSIENTS` 100 000), non-finite values are dropped, and detection is deterministic. Snap is user-initiated (the snap
  menu choice, with no automatic moves), which is the PATENT-CHECKLIST section-E form.
- **Inactive tracks (apart from M2/L4).** Only the flag changes and reactivating restores it exactly. Bulk = one batch. Parent
  cycles are bounded. Sends to removed returns are dropped. Arming an inactive track is refused. Live and render both filter.
- **Disk-streaming sampler.** REVIEW-1.6.12-full M4 is fixed: pool creation that throws `bad_alloc`/`system_error` becomes an error
  reply (`SampleStreamBroker.h:61-81`). L3 is fixed: prefetch is capped at `kMaxPrefetchBlocks = 64` (`SampleStream.h:37,235-240`).
  Protected samples stay RAM-resident, and the MMENC2 cache is still an owner decision (unchanged, safe default).
- **REVIEW-1.6.13 fixes.** M2 `mainProtected` is ORed into both store handlers (`index.ts:2409-2411`). The L5 preload comment
  is fixed.
- **Automation allow-list.** Nothing changed since the 1.6.13 QA sha (`git diff ba5af79ad HEAD --stat -- docs/automation/exposed-commands.json`
  is empty). The exposed `labs.*` ids (`samplePencil`, `recordSafe`, `inactiveTracks`, `syncedSamplePreview`,
  `noteRepeat`, `automationFollow`, `automationWriteSelection`) only move focus to a control (`focusFields.ts`). They change
  no state and are acceptable.
- **Preload/IPC additions.** There is one addition, `audio.noteRepeatSet`, and it goes through the `noteRepeatSet` validator.
  Main and preload added no new paths, file access or window surface.
- **Project format.** Additive only: the optional `inactive`, `recordSafe`, `recordOnSignal` track fields, the `samplePencil` offline op,
  optional clip `musicalKey`, and (1.6.16) `setClipAnchor`. No migration, and no requires-feature bump needed.
- **Licensing/brands.** No new dependencies. No brand names in `docs/help` (grep for Pro Tools/Logic/Ableton/Cubase/FL Studio/
  Maschine/MPC/Melodyne/Bitwig/Kontakt/ProRes/Time Warp/Chord Track: none). In `src`, "Pro Tools" and "Ableton" appear only in code
  comments (`musicViewMode.ts:10,32`, `tempoSync.ts:2-3`, the latter a licence note).

## Tests
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- Targeted run of 13 files: `node --import ./test/ts-hooks.mjs --test test/scales.test.ts test/multiClipMidiEdit.test.ts
  test/scaleAwarePianoRoll.test.ts test/snapToTransients.test.ts test/automationFollow.test.ts test/automationWriteSelection.test.ts
  test/inactiveTracks.test.ts test/recordSafe.test.ts test/samplePencil.test.ts test/samplePreview.test.ts
  test/recordOnSignalWiring.test.ts test/noteRepeat.test.ts test/sampleStreamNative.test.ts` → `tests 92, pass 92, fail 0`
  (it includes the real native sample-stream test). These pass because none of them covers the M1-M5 cases. The fix task adds those tests.
- Full `npm test` (once, before the commit): `tests 5925, pass 5915, fail 0, cancelled 0, skipped 10`.
- No product code was changed (review task). M1-M5 were confirmed by reading the code paths cited above. M3 and M5 were also
  traced by hand through `automationOps.ts` and `clipStretch.ts`.

## Follow-ups
- `planning/queue-hold/3802z1m-FIX-REVIEW-1.6.14-ml.md` (Status: ready): M1-M5 + L1-L4 in one task. **Manager: move to queue/**
  (I could not write it there because of Must-not-touch).

## Decisions
- I rated the five mediums medium and not high: each is in a Labs feature that defaults to off. M2 fails loudly and can be
  reversed. M3 and M4 change automation only through an undoable edit. M5 affects only an audition. None is a data-loss,
  security, rendering-parity or recording-loss bug in default-on code.
