# R14-fit-to-length-ui: "Fit to length" dialog, entry points, commands, help

Agent: claude-opus
Result: done
Journey status: a new journey stage works end to end in the real app: "my song is longer than my video → make the song end with the video". It works in Music Studio (audio clip right-click "Fit to length…") and in Video (Ctrl K / soundtrack piece right-click "Fit music to video…"). Harness 15/15 in 7 themes + 150 %. No existing journey regressed; see the full npm test results below.

## Touched modules (contracts read: docs/MAP.md, src/renderer/README.md)
- **core (src/shared):**
  - `music/fitToLength.ts`: additive `rescalePlan` only. The planner rules are untouched (PATENT-CHECKLIST section E form).
  - `commands.ts`: 2 new commands.
  - `commandOrganisation.ts`: 2 surface rows.
  - `offlineHelpPages.generated.ts`: regenerated.
- **ui (src/renderer):**
  - New model `store/fitToLength.ts`: m:ss parsing and the variation wording, entry targets with disabled reasons, apply (one undo), and preview (no undo step, exact restore). No JSX, no window.api.
  - New view `components/music/FitToLengthDialog.tsx` + `.css`, using only tokens. It reuses the shared Dialog, Button, ChoiceCards, SegmentedControl, TextField and InfoTip.
  - `Arrangement.tsx` and `TimelineView.tsx` each get one menu entry, one command handler and one dialog mount.
- **tests:**
  - `fitToLengthApply.test.ts`: +1 test.
  - New `fitToLengthDialog.test.tsx`.
  - `studioNav.test.ts`: +1 id in the "working DAW commands" list.
  - Fixtures: `shortcut-snapshot.json` (+2 ids), `ui-feature-inventory.json` (regenerated).
- **docs:**
  - New page `help/music/fit-to-length.md` + `images/fit-to-length.png`.
  - Rows in COVERAGE and OFFLINE-INDEX, and in `spec/2026-11-03-ui-command-map.md`.
  - `automation/exposed-commands.json`: +2 ids in registry order, `_note` kept.

## Checkpoints
| cp | Commit | Done when / evidence |
|---|---|---|
| 1 | 2295d4b61 | `rescalePlan(plan, rate, sourceLength?)` rounds seams and the target to samples and keeps the crossfade and end fade in time. Test: a 44.1 kHz plan applied to a 48 kHz section has every seam on its 48 kHz bar start within ±1 sample. `fitPlanCommand` accepts it, the pieces render exactly `renderFit`, and the unscaled plan is refused for its sample rate. |
| 2 | 14d9185d9 | Dialog. Target is typed m:ss (validated, 0.5 s–6 h) or End of the video. "Find variations" calls `fitMusic`. Up to 4 variations as ChoiceCards: label, length, and ending (Ends exactly / Fades out / N s silence). Each join has "◀ beat" / "beat ▶" (`nudgeSeam` on the stored beats, disabled when impossible). "Keep this part" is a bar strip: click-drag across bars snaps to whole bars and sends the parts as pins on the next Find; clicking a kept part removes it. There is no clip edge-drag and there are no sliders. The dialog shows busy and error states. Component test passes. |
| 3 | 14d9185d9 | Preview. Play applies the variation as a transient edit (`record:false, keepHistory, silent`) and plays from 4 s before the first join, through the Music transport or the montage preview. Stop, Cancel, close and Apply restore the exact previous value first. Store tests: after preview + cancel, `project.music` / `arrangement.music` is the same object and the project deep-equals its state before; the undo label is unchanged. Apply leaves one undo step "Fit to length", and undo restores the original. Covered for both paths. |
| 4 | 14d9185d9 + this commit | Commands `music.fitToLength` (Music Studio clip, Ctrl K) and `timeline.fitMusicToVideo` (Video, Ctrl K). Each has one context-menu entry, disabled with its reason as the tooltip. The command snapshot, inventory, command map and automation allow-list are updated. The harness opens the dialog from both entry points. |
| 5 | this commit | Help page with the rules in plain words (phrases, same chord and level, intro/outro kept, keep a part, endings, move a join, undo, limits), plus COVERAGE and OFFLINE-INDEX rows. Offline help regenerated. Real shots in every theme + 150 %, read by me. Full npm test + build: see below. |

Fix made during cp5 (real-app finding): two TimelineViews register the same commands and the last registration wins. The read-only one returned silently, so Ctrl K did nothing. The handler now opens the dialog in any timeline. The apply still goes through `musicEditRefusal` in the store. Also from reading the shots:
- The InfoTip took the initial focus and covered the variations, so focus now goes to the target field or Find.
- The scrim's `place-content: center` shrank the L dialog, so it now has an explicit width that stays inside the window.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test` on these files: 83/83 pass.
  - fitToLengthDialog, fitToLengthApply, commands, automation, uiReachability, studioNav.
  - Then fitToLengthDialog + shortcutSnapshot + ui/qaUi: 19/19 pass.
- `npm run typecheck`: clean before every commit.
- Full `npm test`:
  - cp1: tests 6058, pass 6048, fail 0, skipped 10.
  - cp2-4: tests 6063, pass 6052, fail 1, skipped 10.
  - The 1 failure is `repository UI layer allowlist is current (ratchet passes on the real tree)`. It is caused only by an UNTRACKED stray file I created by mistake and cannot delete (see "Manager: delete"). Committed code has no new layer violation; `lint:boundaries` names only that file.
  - Final run (after the cp5 fixes): tests 6063, pass 6052, fail 1, skipped 10. The only failure is the same stray-file ratchet.
- `npm run build`: ok before each commit.
- `npm run lint:boundaries`: FAIL, only `src/renderer/src/music/fitToLengthText.ts: renderer file is outside a known layer folder` (the untracked stray file).

## In-app harness (`planning/hw.ps1 check planning/app/checks/claude-fit-to-length.mjs <theme> [dpr]`, 1366x768)
The check uses a real Library song (44.1 kHz, 48 s, 120 bpm, phrases C C F F C C), a 32 s video, and real worker analysis.
- Results: mirage 15/15, studio 15/15, hardware 15/15, light 15/15, gray 15/15, pink 15/15, hc 15/15, mirage 150 % 15/15.
- Checks:
  - The menu entry is enabled.
  - With a video, the dialog opens on "End of the video 0:32". Typed 0:40 gives "1 cut 0:40 · Ends exactly" plus 2 more variations.
  - The join row and the 23-bar strip are shown, and the dialog stays inside the window.
  - Apply turns 1 clip into 2, and Ctrl+Z (one step) brings back 1.
  - In Video, Ctrl K "Fit music to video…" opens the dialog with "Video length 0:32" and variations. Cancel closes it.
- Shots in `planning/app/shots/`: `fit-to-length-{menu-,video-,}<theme>[-150]-1366x768.png` and results JSON. I read mirage (music + video), light, hc, mirage-150 and pink video. All are readable; the selected card and the focus ring are visible in every theme I looked at.
- Help image: `docs/help/music/images/fit-to-length.png` (mirage).

## Self-check (no board; against ux-guidelines, neighbouring dialogs, PATENT section E)
| element | expected | app | status |
|---|---|---|---|
| name | "Fit to length" / "Fit music to video…" | same | ok |
| target | typed or video length; no clip edge-drag | Length / End of the video segmented + m:ss field | ok |
| sliders | none (no timbre/harmony/segment) | none | ok |
| explanation | behind "i" / help page, no paragraphs | InfoTip in the header | ok (initial-focus pop-open fixed) |
| variations | ≤4 with label, length, ending | ChoiceCards | ok |
| width at 1366 and 150 % | inside the window | 618 px wide, inside | ok (fixed) |
| preview/cancel | project unchanged | store test, same object | ok |
| undo | one step | store test + harness Ctrl+Z | ok |
| Play in harness | not exercised in the app (needs the audio engine) | unit-tested store path only | untested in app |

## Decisions (Codex decision)
- Command id `timeline.fitMusicToVideo` instead of `video.fitMusicToVideo`. There is no `video.` owner rule in commandOrganisation, and the soundtrack menu's other commands are `timeline.*`.
- The Music Studio clip context menu used to open only when a Labs clip flag was on. It now always opens for audio clips, so that Fit to length is reachable; the Labs entries still appear only with their flags.
- Music Studio clips find their Library item by matching the source `ref` to the Library asset `src`. A clip whose sound is not from the Library gets a disabled entry with the reason.
- Quick montage: when the soundtrack is one piece, the piece's range is fitted; when it is several pieces of the same song (already fitted), the whole song is fitted. Several songs means the entry is disabled with the reason.
- Preview uses a transient project edit (no history step, not dirty) that is restored exactly. The alternative audition path does not exist for edited songs.

## Deviations
- Files edited outside `Owns` because the new commands require them in their list tests: `test/studioNav.test.ts` (1 id), `test/fixtures/shortcut-snapshot.json`, `docs/automation/exposed-commands.json`, and `docs/spec/2026-11-03-ui-command-map.md` (1 row). Each is one row.
- `docs/help/music/README.md` does not exist; the page is indexed in OFFLINE-INDEX and COVERAGE instead.
- `planning/reports/UI-FEATURE-INVENTORY.md` was already dirty with other sessions' changes on entry, so I did not add a row there (I must not commit their changes). The regenerated `test/fixtures/ui-feature-inventory.json` lists both commands. Follow-up: the manager or the next session adds the row.
- Task text asked for full npm test before EACH commit: done. Both runs failed only on the stray-file ratchet described above.

## Manager: delete
- `src/renderer/src/music/` (the untracked `fitToLengthText.ts`, which I created by mistake; its content now lives in `store/fitToLength.ts`). `rm` and `git clean` were refused. Until it is deleted, `npm run lint:boundaries` and the test "repository UI layer allowlist is current" fail on every lane A run, and docs/MAP.md counts it (ui 607 vs 606). The details are also in `planning/ALERT-A-stray-renderer-music-folder.md`.
- Runner autocheck 2026-11-18T19:04 (log planning/logs/autocheck-A-20261118-190416.log): typecheck exit 0; lint:boundaries exit 1 with the single FAIL `new layer violation src/renderer/src/music/fitToLengthText.ts`. Re-checked (Agent: claude-opus): `git status` shows it untracked (`?? src/renderer/src/music/fitToLengthText.ts`), Grep finds no import of it, and `scripts/module-areas.mjs` `inventory()` walks the filesystem, so no committed change can fix it (the allowlist may not grow). `rm` refused again. Task Status stays `ready` until the manager deletes the folder and lint:boundaries passes.

## Follow-ups
- The UI review `planning/queue/0200a6b1-UIREVIEW-R14-fit-to-length-ui.md` is already queued; no new review was queued.
- Play was not exercised in the harness (it needs the real audio engine). It is a candidate for the review to try by ear.

## Dirty paths on entry (not mine, not committed)
Runner and lane files: `planning/app/checks/ux-export-versions.mjs`, many `planning/app/shots/*`, queue/queue-b deletions, and several `planning/reports/*.md`, including UI-FEATURE-INVENTORY.md.
