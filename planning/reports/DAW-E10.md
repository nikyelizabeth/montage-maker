# DAW-E10 vocal production basics (report)

Agent: Claude · Result: done (UI review 35851-UIREVIEW-DAW-E10 queued) · 2026-11-12

## Journey status
Music Studio vocal journey gains: record or import takes → Takes panel → Use takes → change the take of one comp region (mouse or keyboard) or remove a region → select the audio clip → Clip › Pitch correction → Apply (one undo step). No existing stage regressed (full npm test 0 fail; the existing Takes panel check path still passes).

## What and why
- **Comp regions** (pure, `src/shared/music/comping.ts`): `picksWithoutRange` (unpick), `regionAt`, `stepTake` (next/previous take of the lane that covers the whole region, wraps). Store `unpickRangeCommand` (`store/musicEdits.ts`) = one `setComp` step, or `clearComp` when no region is left. UI: `TakeLanesPanel` (`ArrangementLanes.tsx`) lists the regions with Previous take / Next take / Remove region; keyboard: Tab to a region, Up/Down change the take, Delete removes it. Reuses the C4 data and `setComp` (no model change, no new IPC).
- **Pitch correction** (`src/shared/music/pitchCorrect.ts`, pure): YIN pitch track (about 10 ms hop), snap to chromatic / major / minor in a key, Amount 0–100 %, Speed 0–100 (one-pole smoothing, 0 = about 400 ms), correction curve cut into runs within 6 cents, each run shifted by the DAW-E9 processor (`runStretch`, identity map) and joined with 480-sample crossfades. A run below 0.005 st is copied unchanged, so amount 0 returns the input bit for bit. Unvoiced and silent frames are not corrected; input arrays are never modified.
- **Codex decision (integration):** pitch correction is an optional `tune` field of the DAW-E9 `StretchSettings` (`clipStretch.ts`), not a second pipeline: the existing `planStretch` / cache key / `setClipStretch` command / `audio:derive:stretch` IPC / protected-destination rules apply unchanged. `tune` is stored and keyed only when amount > 0 (`activeTune`), so settings without it keep the exact E9 key (existing renders stay cached). Order: correct the original range first, then stretch (`stretchAudio.ts`). Remove stretch keeps the tune and Remove correction keeps the stretch (the Apply stretch row passes `tune` through).
- **Formant:** the shipped backend reports `formantPreserving: false`, so the control is hidden and the limit is stated in the group ("One voice or instrument at a time; formant preservation is not available.") and in the help.
- **Vocal template:** `template('vocal')` in `starter.ts` ("Vocal recording (3 tracks)"): Lead vocal takes + Lead vocal comp (each with an empty take lane) + Backing; data only, no audio. **Deviation:** no "pitch-correct insert slot": pitch correction is a clip render setting, not an insert effect, so an empty insert slot would be an inert control. Recorded here and in the help.
- Not in 1.6.11 (matrix row G updated): harmonies, de-essing, dialogue cleanup, breath/silence detection, note-level editing, formant.

Touched modules: core (shared/music/comping.ts, pitchCorrect.ts, clipStretch.ts, starter.ts, i18nCatalogue.ts), services (main/stretchAudio.ts), bridge (preload type only), ui (ArrangementLanes.tsx, ClipTuneControls.tsx, ClipStretchControls.tsx, MusicInspector.tsx, store/musicEdits.ts), tests, docs, check script.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/vocalProduction.test.ts`: 9/9 pass: comp pick then unpick region lists; stepping wraps and skips non-covering takes; scale snapping; YIN 220 Hz within 1 cent; **440 Hz +30 cents → 440 Hz within 5 cents at amount 100 %** (length equal, source arrays untouched = source hash unchanged); **amount 0 → identical samples**, amount 50 % ≈ +15 cents; C♯ in C major → D, silence stays silent; tune key unchanged when inactive / changes when active / refusals; vocal template is a valid project.
- `clipStretch` 7/7 (unchanged, E9 render and protected-profile tests still pass with the new field), `musicStarter` 10/10 (expectation updated: the template list now includes the vocal template).
- `npm run typecheck` ok; `npm run build` ok; `npm run ui:inventory` complete; `npm run docs:map` regenerated.
- Full `npm test`: `ℹ tests 4277 · pass 4274 · fail 0 · cancelled 0 · skipped 3`.

## In-app check
`planning/hw.ps1 check planning/app/checks/daw-e10-comp.mjs` (1920x1080, Mirage, isolated profile, saved file seeded with a lane and three takes as a recording would store them): `afterPicks ["tk1","tk2"]`, after Next take on region 1 `["tk3","tk2"]` (`"2 comp region(s), 0 crossfade(s)"`), after Delete on region 2 `["tk3"]`, `"pass": true`. Screenshot planning/app/shots/daw-e10-comp.png → docs/help/music/images/comp-regions.png.

## Mockup self-check
No board exists for these controls. Compared with the neighbouring Takes panel and Stretch group in the shot: element | expected | app | status — region rows | same Button + list style as take rows | same | ok; Pitch correction group | same InspectorGroup/Select/TextField as Stretch & pitch | same | ok but NOT shot (Clip tab group not captured in the check) and only Mirage was shot → left to the UI review (35851); region list is dense at 1920x1080 (two rows with three buttons each) | ok.

## Readiness check (Track B)
- Licence: own code only; nothing bundled.
- RT safety: no change to the native engine or audio thread; the correction runs in the main-process job with event-loop yields.
- Data: originals never written; optional validated `tune` field (scale/key/amount/speed ranges), unknown keys kept; older builds keep `stretch.tune` as an unknown key and play the derived source.
- Security: derived audio uses the E9 destination (encrypted for protected profiles); no new IPC, no paths logged.
- Limits: tested on synthetic sines only (no real vocal corpus on this PC); quality on real voices is untested. Whole-clip correction runs the shifter once per run of the correction curve (cost scales with how often the target note changes).

## Follow-ups / not done
- 35851-UIREVIEW-DAW-E10 queued (all themes, Pitch correction group shots, 1366x768).
- No Ctrl K command for comp region step/remove or pitch correction yet (UI review to judge).
- Real-voice quality measurement; formant preservation and the other vocal items remain planned (matrix row G).
- HANDOFF/CHECKLIST not edited (no stage boundary).
