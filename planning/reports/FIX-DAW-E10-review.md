# FIX-DAW-E10-review — comp region focus, Vocal template names, Ctrl K Pitch correction, lows

Agent: claude-opus · Result: done · 2026-11-12

> 2026-11-20 stale re-promotion (Agent: claude-opus, Result: done): all checkpoints already shipped in 4b328a3f3; UIREVIEW-DAW-E10-fix (c17ecc4cd) verified M1–M3 + L1–L4/L6/L7, its N1–N5 polish is held in queue-hold/35851c. Re-checked on develop: `music.clipTune` in src/shared/commands.ts:301, template names in src/shared/music/starter.ts:98-100; `node --import ./test/ts-hooks.mjs --test test/vocalProduction.test.ts test/musicStarter.test.ts` → `tests 19 / pass 19 / fail 0`. No code changed; nothing queued.

## Journey status
Vocal journey (Vocal recording template → takes → comp → change a region's take → pitch-correct the clip) now works end to end with the keyboard as well as the mouse: Up/Down on a comp region can be pressed repeatedly, Delete keeps focus in the panel, and Ctrl K › "Pitch correction…" reaches the group. No earlier stage regressed (full npm test green).

## What changed (touched modules)
| Finding | Fix | Files |
|---|---|---|
| M1 focus lost after Up/Down / Delete | Region rows keyed by `r.start` (stable across a take change); after a keyboard step/remove (and Remove region click) focus is restored by index → previous row → Clear comp in a post-render effect. Row keydown only acts when the row itself is the target. | ArrangementLanes.tsx (TakeLanesPanel) |
| M2 template names | `Lead vocal` (take lane), `Harmony vocal` (take lane), `Backing track` (none); lane ids `lane-lead-vocal` / `lane-harmony-vocal`; label "Vocal recording (3 tracks)" unchanged; help says comping happens on the Lead vocal track itself. Takes heading now "Lead vocal takes". | starter.ts, take-lanes.md, vocalProduction.test.ts |
| M3 Ctrl K | New `music.clipTune` "Pitch correction…" (Edit, needs unlocked + studio:music+combined), App handler `focusClipTune()` opens the group and focuses `insp-clip-tune-scale`; Edit › Music clip menu entry next to "Stretch and pitch…". | commands.ts, focusFields.ts, App.tsx, menuItems.ts, menuModel.ts, command map doc, shortcut snapshot, ui inventory, UI-FEATURE-INVENTORY.md |
| L1 used takes | `.is-used` row: `--accent-soft` fill + 1 px accent inset + weight 600, text "· in comp", Use button name "… (in comp)". | ArrangementLanes.tsx, styles.css (take-lane rules) |
| L2 limit line | Removed the permanent line; the limit is in the group's tooltip ("Snap one voice or instrument at a time to a scale. Formant preservation is not available.") and the help page. | ClipTuneControls.tsx, take-lanes.md |
| L3 Speed label | "Retune speed", title "0 = slow and natural · 100 = instant"; defaults unchanged. | ClipTuneControls.tsx |
| L4 ragged columns | `.take-regions` grid (4 × max-content) with subgrid rows: buttons align (check: region 1 and 2 lefts `[205,322,414]` both). | styles.css, ArrangementLanes.tsx |
| L5 | Nothing beyond L4 (as the task says). | — |
| L6 help image | docs/help/music/images/pitch-correction.png from `fix-e10-tune-mirage-1366x768.png` via `npm run help:shot`. | take-lanes.md |
| L7 takes notice | Shown only when the project has take lanes AND at least one take. | MusicWorkspace.tsx |

## Deviations (Codex decision)
- Ctrl K focus helper lives in `focusFields.ts` + the App command handler (the existing `music.clipStretch` pattern), not in MusicInspector.tsx; MusicInspector is untouched. Reason: same pattern as the sibling, keeps Music Studio out of the startup bundle.
- L7 needed a one-condition change in MusicWorkspace.tsx (not in Owns); the task's own L7 item requires it.
- Menu entry added (Edit › Music clip) for parity with "Stretch and pitch…"; uxMusicAddAudioVisible/studioNav tests and the shortcut snapshot updated accordingly.
- Shots of this fix use the prefix `fix-e10-` so the review shots `uirev-e10-` stay for comparison.

## Tests (verbatim)
- `npm run typecheck` → `tsc --noEmit` (no errors).
- `node --import ./test/ts-hooks.mjs --test test/vocalProduction.test.ts test/musicStarter.test.ts test/studioNav.test.ts test/uxMusicAddAudioVisible.test.ts test/shortcutSnapshot.test.ts` → `ℹ tests 39 ℹ pass 39 ℹ fail 0`.
- `npm run ui:inventory` → `{"commands":244,"menuEntries":180,...} inventory complete: no missing menu items or shortcuts`.
- Full suite, first run: 1 failure `✖ the command map document lists every command id … music.clipTune missing from the command map` → fixed by adding the row to docs/spec/2026-11-03-ui-command-map.md; `test/commands.test.ts` then 22/22 pass.
- Full suite rerun: `ℹ tests 4278 ℹ suites 3 ℹ pass 4275 ℹ fail 0 ℹ cancelled 0 ℹ skipped 3`.
- `npm run build` → ok (`✓ built in 1.43s` renderer). `npm run docs:map` → `Generated docs/MAP.md (1883 inventoried files).`

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs` → `"pass": true` (second run; the first run reported `"m2": false` only because the check compared track headers that append the "audio" badge — check fixed to compare mixer strip names). Key output:
- M1: `"focusAfterDown1": "comp-region-trk-1-0"`, `"afterDown1": ["tk3","tk2"]`, `"focusAfterDown2": "comp-region-trk-1-0"`, `"afterDown2": ["tk1","tk2"]`, `"focusAfterDelete": "comp-region-trk-1-0"`, `"afterDelete": ["tk1"]`, `"m1": true`.
- M2: `"vocalStrips": ["","Lead vocal","Harmony vocal","Backing track","Master","",""]`, `"takesNoticeOnEmptyVocal": false`, `"vocalTakesHeading": ["Lead vocal takes"]`, `"m2": true`.
- M3: `"cmdTune": {"found": true, "text": "Pitch correction…Edit", "enabled": true, "groupOpen": true, "focus": "insp-clip-tune-scale"}`, `"m3": true`.
- L1: `"take-tk1:1:600:color(srgb 1 0.309804 0.603922 / 0.18):Use take 1 in the comp (in comp)"`, unused `"take-tk3:0:400:rgba(0, 0, 0, 0):Use take 3 in the comp"`.
- L2/L3: `"tuneLimitLineGone": true`, `"tuneGroupTooltip": "Snap one voice or instrument at a time to a scale. Formant preservation is not available."`, `"tuneSpeedTitle": "0 = slow and natural · 100 = instant"`, tuneNames `["Scale","Key","Amount (%)","Retune speed","Apply pitch correction","Remove correction"]`.
- L4: `"regionAlign": [[205,322,414],[205,322,414]]`, `"regionAligned": true`.
- Shots (7 themes × 1366x768/1440x900): `planning/app/shots/fix-e10-takes-<theme>-<size>.png`, `fix-e10-tune-<theme>-<size>.png`, plus `fix-e10-takes-focus-mirage-1366x768.png`, `fix-e10-newmusic-vocal-mirage-1366x768.png`, `fix-e10-vocal-project-mirage-1366x768.png`. Read: takes-hc-1366x768 (used takes highlighted, aligned buttons), tune-light-1440x900 (Retune speed, no limit line), vocal-project-mirage-1366x768 (strips "Lead v…", "Harmo…", "Backin…" distinct; no takes notice).

## Difference table vs review
| # | Review | Now |
|---|---|---|
| M1 | focus → BODY after one ArrowDown | focus stays on region row across two presses; Delete → region row |
| M2 | "Lead v…" twice, "takes takes", empty comp track | three distinct names, two take lanes, heading "Lead vocal takes" |
| M3 | "No matching command" | "Pitch correction…" enabled, focuses Scale |
| L1–L4, L6, L7 | see table above | fixed |
| L5 | acceptable | unchanged (as specified) |

## Follow-ups
None queued (task: review 35851b-UIREVIEW-DAW-E10-fix.md is already queued).
