# REVIEW-1.6.17: code + security review (core editing workflow)

Agent: claude-opus
Result: done (3 HIGH open, queued to `planning/queue/0400z1m-FIX-REVIEW-1.6.17-ml.md`, not fixed here)
Date: 2026-11-19

## Journey status
- No regression found in existing journeys (develop since 1.6.16 prep is small: MX5d plugin GR meter + i18n label moves).
- **New 1.6.17 surfaces are NOT on develop yet.** Generators, credits roll, clip normalize + gate, slow-mo conform, waveform meters, marker export, subclip/sync-lock fixes and cut-to-beat ui2 all sit in lane B's unintegrated commit `146321efc` (parent `8271643da`; `src/shared/montage/{generators,credits,clipLoudness,conform}.ts` do not exist on develop HEAD `6a3676a6a`). Reviewed there, read-only.
- Journey impact if `146321efc` lands as is: **any export with a clip noise gate fails** (H1), **credits edits stop working past ~500 chars of JSON** (H2), **re-exports show stale credits text** (H3).

## Scope and method
- develop: `git diff 1e93f5934..HEAD` (since PREP-1.6.16), 20 source files +346/-54: native plugin-host GR handoff (MX5d), `audioProtocol.sanitizePluginGr`, SourceMonitor/TrimMode/pointEditUi i18n keys, trackMeters, commands.
- lane B: `git diff 8271643da 146321efc -- src` — 45 files +4278/-252.
- claude-opus directly: security (IPC/preload, protected media, migrations/`requires`, FFmpeg argument/filter injection, native RT safety), render.ts generator branch, mix.ts, clipLoudness.ts, MediaLibrary subclip command, command registration.
- One Sonnet sub-review (read-only): preview/export parity of generators, credits, conform, normalize/gate, cut-to-beat, edit.ts. Every HIGH and the mediums marked (v) were re-checked by me in source; others are marked "reviewer".
- No product code changed (the defects are in lane B's unmerged files; lane A must not edit them before integration). No typecheck/test run needed for a report-only commit.

## Checkpoint 1: Depends -> acceptance
| Task | Commit / evidence | Acceptance |
|---|---|---|
| CE-debt | 61e137a22 | met (triage only) |
| FIX-laneb-integration-burnin-slider-cmdmap | 55b0db134 3d21a52cd (lane B) | met |
| FIX-copy-chapter-list-brand-neutral | c2801d5f1.. (lane B) | met |
| FIX-laneb-allowlist-marker-ids | 6322ed182 76186cf71 (lane B) | met |
| FIX-laneb-integration-coverage-allowlist | 6739594ed.. (lane B) | partial; remainder done by FIX-laneb-allowlist-marker-ids |
| FIX-CE-burn-in-review | fab7ca587 (lane B) | met |
| UIREVIEW-CE-burn-in-fix | 5e03efe2e (lane B) | met (PASS, 2 low) |
| CE-help-i18n-extract | 21dc7ed76 | partial; keyboard help -> queue/CE-help-i18n-extractb-keyboard-help.md |
| UIREVIEW-FIX-CE-credits-roll-review | 8f3ee1adc | FAIL (medium: Ctrl K Insert credits disabled, no Media menu entry) -> queue-hold/0400b041c; **still open, see M1** |
| UIREVIEW-CE-burn-in | 349250a61 | FAIL -> fixed by FIX-CE-burn-in-review |
| UIREVIEW-CE-credits-roll | log 810 | FAIL -> fix round done (above) |
| UIREVIEW-CE-waveform-meters | 4fb6d9d82, 2cea91532 | PASS on 2nd round |
| UIREVIEW-CE-generators | reports/UIREVIEW-CE-generators.md | FAIL 1 medium -> FIX-CE-generators-review |
| FIX-CE-generators-review | eedd05c5e (lane B) | met |
| UIREVIEW-CE-generators-2 | ff721cc10 | FAIL 1 medium (Insert* unbound) -> **still open, see M1** |
| R14-cut-beat-K7-ui2 | fbbc30222 (lane B) | met (see M6, reviewer) |
| CE-entry-points-design | log 812 | done (needs owner; build task held queue-hold/3799a21b) |
| FIX-CE-3pt-ui-review | c74f59978 (lane B) | met |
| FIX-CE-sync-lock-review | e7fda67d4 (lane B) | met |
| UIREVIEW-CE-sync-lock-fix | 6e3780a44 | PASS |
| FIX-CE-sync-lock-polish | 05e74ac5d (lane B) | met |
| CE-subclips-ranges1a-FIX-subclip-markers-ui | 3c771ece1 (lane B) | met (L4) |
| UIREVIEW-CE-edit-index | 71b561b78 | FAIL 3 medium -> queue/CE-edit-index1a-FIX-edit-index-ui.md **still queued** |
| CE-generators | a7ca880c5 (lane B) | not met: M1 commands, M2 gradient, M3 HDR, M8 frame folders |
| CE-keyboard-first | c91b2df1b 57e40e28e | met |
| CE-credits-roll | 884228da8 (lane B) | not met: H2, H3, M5 |
| CE-waveform-meters | 45b461d8b (lane B) | met (protected peaks go through main `waveform()`; encrypted `.peaks.mmenc`) |
| CE-slowmo-conform | 87d91a8bc afd52a1ac (lane B) | met (migration keeps sub-0.25 speeds only with `conform`; M7 reviewer) |
| CE-clip-normalize | 6e5246ba6 (lane B) | **not met: H1 export fails with a gate; M4 preview gate is a compressor** |
| CE-burn-in | a3f74df81 + 1.6.16 FIX | met (H1 of 1.6.16 fixed 4df411ff7) |
| CE-marker-export | c6d4c6d58 (lane B) | met |

**Manager: queue order.** `queue/CE-edit-index1a-FIX-edit-index-ui.md` and `queue/CE-help-i18n-extractb-keyboard-help.md` sort AFTER `0400z2-QA-1.6.17` ("C" > "0"), so they will run after QA. Rename them to `0400z1n-…`/`0400z1o-…` if they belong in 1.6.17.

## Security pass (claude-opus)
- **New IPC `audio:measureClip`** (lane B main/index.ts, preload): renderer-supplied path, `in`/`duration` typed and finite-checked; per-sender abort; `measureClipLoudness` runs `runFfmpeg … -f null -`, so nothing is written to disk. Protected (`mmlib:`) inputs go through the central `localArgs` mmenc/lock path in `ffmpeg.ts` (lock mid-job revokes). Same trust model as `preview:waveform`. OK.
- **FFmpeg filter injection:** generator colours pass `cleanHexColor` (`^#[0-9a-f]{6}$`), gradient angle finite-checked, tone hz/level come from constants, gate params are clamped numbers formatted with `toFixed`, `cleanGenerator` is re-applied in render.ts at use time (not trusted from the file). Credits text only reaches FFmpeg as SVG→PNG via sharp with `svgEscape`. No injection found.
- **Project format:** additive optional fields (`generator`, `loudness`, `gate`, `conform`) with new `requires` features `core-edit-generators`, `core-edit-credits`, `core-edit-clip-loudness`, all in `KNOWN_FEATURES`; `normalizeSpeeds` keeps sub-0.25 speeds only when `conform` is set and drops `conform` when the speed is 1. No destructive migration. L1: `requires` is stamped for `loudness` metadata alone (comment says "when a gate is also set").
- **Protected media:** waveform meters use the main `waveform()` (protected peaks encrypted, PCM on stdout); subclips store only times; generators have no media. M8: generator PNG frames (incl. credits text) are written to `renderCacheDir()/gen-seq-*` (or the private dir for protected projects) and never removed.
- **Native MX5d (develop):** GR is read by the host's message thread (`serveUnit`), published as an atomic in the handoff header (zero-init = none, header still ≤128 B static_assert), read by the supervisor poll thread and by the control thread for meters. Nothing on the RT audio thread; untrusted value clamped on both sides (`decodeGr`, `sanitizePluginGr`). OK. L2: the text parse takes up to the first "d", so "Reduction -6 dB" parses as 0 dB, a made-up 0 instead of none.
- Licences/brand: no new dependency (`package.json` diff empty on lane B); no "incognito"; chapter labels made brand-neutral.

## Findings
### HIGH (all queued as H1–H3 in 0400z1m)
- **H1 (v) Clip noise gate breaks the export.** `clipLoudness.ts:107` `ffmpegGateFilter` emits `hold=…`; FFmpeg's `agate` has no `hold` option (checked `artifacts/ffmpeg/src/ffmpeg-9.0.2/libavfilter/af_agate.c`: options include threshold/attack/release, no hold). Any clip with a gate makes the `mix.ts` eventChain fail, so export and Mixer › Normalize fail. Fix: drop `hold` (or emulate it), keep `holdMs` dark in UI/ops until it is real; add a real-FFmpeg test with a gated clip.
- **H2 (v) Credits edits fail past 500 characters.** `oplayer/defs.ts:506,536` caps `generatorJson` at `max: 500`; `store/generators.ts:75` sends the whole spec as JSON (default credits ≈330 chars). A ten-row list is refused, so edits are silently lost. Fix: structured param or a cap that matches `cleanCredits` (500 rows).
- **H3 (v) Re-export shows stale credits.** `generators.ts:167` `generatorKeyPart` for credits keys only mode/timing/row count/background. Editing a name (same row count), speed, columns or fades reuses the cached segment (`segmentGraph.ts:104`). Fix: hash the cleaned spec (`JSON.stringify`), and bump the key version.

### MEDIUM
- **M1 (v) Generator Insert commands are dead.** `media.insertColourBars/SolidMatte/GradientMatte/Countdown/Credits` are defined (`commands.ts:369-373`) and have handlers in `App.tsx:~2299`, but are not in `APP_COMMAND_IDS` (`store/menuItems.ts`, 0 matches), so Ctrl K / menu entries stay disabled (UIREVIEW-CE-generators-2 and UIREVIEW-FIX-CE-credits-roll-review mediums, held by the review cap).
- **M2 (v) Gradients at 90°<angle<270° export as a flat colour.** `generators.ts:195` `t=clip(X/w*cos+Y/h*sin,0,1)` is not centred; at 180° t=0 everywhere. The preview canvas gradient is correct, so preview and export disagree.
- **M3 (v) Generator segments skip HDR conversion.** `render.ts` `prepareGeneratorVideo` graph is `[0:v]format=yuv420p[v]`; the black-filler branch applies `graphicsToOutput(hdrOf(s))`. In an HDR export generator colours are not mapped (and the segment format differs from its neighbours).
- **M4 (v) The preview gate is a compressor.** `preview/audio.ts:274-277` builds a `DynamicsCompressorNode` with ratio 20: it squashes loud signal and leaves the noise, the opposite of `agate`. Fix: real gate (envelope follower → GainNode or AudioWorklet), or mark the gate "export only" in the preview.
- **M5 (reviewer) Credits crawl geometry.** `credits.ts` crawl travel uses stacked line height as the width, and the canvas path lacks the SVG's `translate(padX,0)`, so the crawl differs between preview and export.
- **M6 (reviewer) Cut to beat scene roll.** `cutToBeat.ts` `rollSceneBoundary` moves `right.start` without shifting the right scene's clip-local times and ignores locks; cuts inside the right scene drift.
- **M7 (reviewer) Countdown beeps vs digits.** `audio.ts` `countdownBeeps` uses window-relative time; with a panel offset/scene trim the beeps drift from the numbers.
- **M8 (v) Generator frame folders are never removed.** `render.ts` `prepareGeneratorVideo` writes `gen-seq-*`/`gen-bars-*` PNG folders next to segment files (`renderCacheDir()`, or the private dir) and never deletes them; credits text persists as plain PNGs in the shared cache. Fix: write them under the render's work dir and delete them after the segment encode.

### LOW
- L1 `requires: core-edit-clip-loudness` stamped for measurement metadata alone (older builds refuse projects that only differ by a harmless field).
- L2 MX5d GR text parse (above).
- L3 (reviewer) conform speeds <0.25 may be muted in Chromium preview (`playbackRate` range); preview silent, export has sound.
- L4 `MediaLibrary.tsx` rewires the menu item by matching the label text 'Create subclip from In/Out' (breaks under i18n); Generators toolbar uses raw `<button>` + long `title` instead of the shared Button / InfoTip.
- L5 (reviewer) credits fit mode stops one step short of full travel (`k/n` vs `k/(n-1)`); stale generator `title` after edit; normalize overwrites a manual gain; a speed change does not clear `loudness`; `normalizeSelectedLoudness` applies after an await to refs edited meanwhile.
- L6 (reviewer, uncertain) `songBeats` returns song-time beats; check the offset/trim of the music event.

## Checkpoint 2
- Fixes not made here: all defects are in lane B's unintegrated `146321efc`; lane A must not edit those files before integration (CURRENT-RULES 2026-11-10 12:24).
- Queued: `planning/queue/0400z1m-FIX-REVIEW-1.6.17-ml.md` (Id FIX-REVIEW-1.6.17-ml, already a Depends of QA-1.6.17), runs once `146321efc` is on develop.
- **Manager:** R-1.6.17 must not publish with clip gate (H1) or credits (H2/H3) visible until 0400z1m is done. If it slips, hide the gate controls and the Credits generator for 1.6.17.
- HANDOFF: accepted findings and deferred risks recorded under "REVIEW-1.6.17".

## Deviations
- The task said to queue follow-ups as `3799a91..`, but that prefix sorts after `0400z2-QA-1.6.17`. I used `0400z1m` (parent prefix + letter, matching QA's existing Depends id).

Commits: see `git log` (report-only commit).
