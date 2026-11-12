# UX-export-normal-and-advanced (3511b) — report

Agent: claude-opus
Result: done — design stage + goal model (session 1) and backend-registry wiring (session 2) done; the UI build is the already-queued follow-up `planning/queue/3511c-UX-export-normal-and-advanced-build.md` (+ review `3511c1-UIREVIEW-UX-export-normal-and-advanced-build.md`), which waits for a PASS SIGNOFF.

## Session 2 (2026-11-11): resolve goals through the 3495u2 backend registry
The task was re-promoted with `Depends: 3495u2` (the codec backend registry, now done). What changed:
- `src/shared/exportGoals.ts`: `goalCapabilities()` offers a format only when the build profile's codec switch allows it AND `formatBackends(f, ctx)` resolves both its video and audio codec to an implemented backend allowed in that profile on that OS and present on this machine. The registry's reason becomes the one-line reason ("H.264 isn't included in this build.", "…no encoder for it was found on this computer."). New optional `backends: { profile, os, present }`; default = active build profile, Windows, no probe (so private builds behave exactly as before; checked by test).
- Public-safe Windows has no H.264/HEVC/AAC/Edit master, so without a fallback almost every goal would vanish. **Codec decision:** WebM · VP9 + Opus added as the LAST fallback only where it really works (YouTube, Computer, Best quality, Archive), with its own "why" sentence; Vertical/Square/Phone/TV/Another editor stay hidden with the reason (WebM is not reliable there). Private builds never reach the VP9 fallback while H.264 is offered and verified/assumed.
- Fallback wording is now honest about the cause: "… isn't included in this build" vs "… isn't ready on this PC" (`VideoRecipe.fallbackNotInBuild`).
- No ExportRequest/RenderRequest/preset/default/pipeline change; renderer does not use the module yet (3511c). Spec `planning/design/EXPORT-DIALOG.md` and 3511c manager decision 1 updated.
- Tests (real output): `node --import ./test/ts-hooks.mjs --test test/exportGoals.test.ts test/codecBackends.test.ts` → `ℹ tests 31 · ℹ pass 31 · ℹ fail 0` (exportGoals 12: one expectation rewritten — the old "public-safe falls back to H.264" was wrong under the registry; 2 new registry tests). `npm run typecheck`: clean. Full `npm test`: `ℹ tests 3689 · ℹ pass 3686 · ℹ fail 0 · ℹ cancelled 0 · ℹ skipped 3`. `npm run build`: ok. `npm run docs:map` + `docs:map:check`: "docs/MAP.md is current."
- Touched modules: core `src/shared/exportGoals.ts`, tests, docs/MAP.md, planning (spec, report, 3511c, task, log). No UI changed, so no screenshots/board comparison this session.

## Journey status
No journey stage changed: no product UI changed in this task. Export journey still works as before (existing dialog untouched).

## What and why
The task is "mockups first → manager SIGNOFF → build". Its `Depends: 3514d` (backend registry) is not met: 3514d was superseded (`planning/_to_delete/3514d-superseded-ui-only-profile.md`) and is not in any queue, so waiting would never end.
**Codex decision:** the app already knows what is available and verified on this PC (per-format test encodes `FormatTest` + build profile `exportCodecs()`), so the goal model resolves through that now; a future registry only has to produce the same `GoalCapabilities` value. This keeps the "only verified paths, never licensing assumptions" rule. The design stage and pure model were done; the UI build waits for SIGNOFF in 3511c.

Delivered:
1. `src/shared/exportGoals.ts` (new, pure, src/shared contract respected: no Electron/Node/UI): goal catalogue (Share online, Play anywhere, Another editor, Best quality, Archive, Audio only, Stems, Mix), studio card order (Video / Music / Music Video), `goalCapabilities()` from format tests + build profile, `resolveVideoGoal` / `resolveAudioGoal` (offered + verified only, ordered fallback HEVC→H.264, "still checking", one-line reasons), `goalChoices()` (unavailable goals hidden with reason), `videoRecipePatch()` (existing RenderSettings fields only), `matchesVideoRecipe` / `recognizeVideoGoal()` (Custom-settings detection with last-choice hint), `videoSummary` / `audioSummary` / `whyThis()`.
2. `test/exportGoals.test.ts` (new): 10 tests — verified-only resolution, public-safe never offers HEVC, unverified fallback + unavailable reason, untested H.264 honest wording, checking state, studio order, audio goals need the music engine, view sync / Custom detection (HDR, custom audio, fps), recognition hint, summary line.
3. Spec `planning/design/EXPORT-DIALOG.md`: both views, sync rules, Advanced section table mapping each control to an existing field (pipeline-needing controls hidden, never faked), a11y/keyboard path, themes, protected vs flexible, decisions.
4. Boards `planning/mockups/export-normal-advanced/` (01-normal.html, 02-advanced.html, mockup.css, boards.js, INDEX.md, SIGNOFF.md): switch every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast), 1280×800 / 1920×1080, Video / Music / Music Video, and states (recommended, Why this?, Custom, unverified goal, checking, keyboard focus; Advanced sections + technical summary).
5. Follow-ups: 3511c build (manager decisions listed), 3511c1 UI review.

Touched modules: core (`src/shared/exportGoals.ts` new), tests, docs/MAP.md (regenerated), planning only otherwise. No ExportRequest/RenderRequest/preset/default/pipeline change.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exportGoals.test.ts`: `ℹ tests 10 · ℹ pass 10 · ℹ fail 0`
- `npm run typecheck`: clean (`tsc --noEmit`, no output) — first run caught 3 TS2783 errors in the test, fixed.
- Full `npm test`: `ℹ tests 3446 · ℹ pass 3445 · ℹ fail 0 · ℹ cancelled 0 · ℹ skipped 1`
- `npm run docs:map` then `npm run docs:map:check`: "docs/MAP.md is current."
- `npm run build`: not run (no renderer/CSS/main change; only a new unused shared module).

## In-app / screenshots
None: no app UI changed. PNG capture of the boards with headless Edge was **refused** in this session (dontAsk); boards are HTML (same as the accent-branding precedent). The build task shoots the real app in all themes. Board vs app self-check table: not applicable until 3511c builds the screen.

## Deviations
- Built on unmet `Depends: 3514d` for the pure model only (reason above).
- No PNG boards (refused command); no concept-canvas board was published, so the canvas/INDEX count rule is not affected.
- qa-engineer / senior-engineer not run: no stage end and no new architecture (pure module inside the existing export model).

## Not done (in 3511c)
UI build (Normal/Advanced components, Music route, view memory key), a11y tests, harness shots in all themes, help page, UI inventory entries.

## Manager
- CODEX-TASK.md Status was changed to `held` by someone else during this session (no runner log line or note). I left it held and did not set done; verified work is committed. 3511c depends on this task + a PASS SIGNOFF, so it will not start early.
- SIGNOFF needed: planning/mockups/export-normal-advanced/SIGNOFF.md.
- 3554m (lane B) keeps Library + export queue only; the dialog is owned by 3511b/3511c.
- docs/MAP.md was already dirty on entry (stale counts); regenerated and committed with this task's files.
- Dirty on entry and NOT committed by me: many planning/* files and shots from other sessions (see git status), incl. deleted planning/ALERT-A-stray-thumbRefreshBus.md.
