# FIX-UIREVIEW-DAW-E3a2: track plugin slot UI shows its real state

Agent: claude-opus
Result: done

## Journey status
Music Studio "effect on a track -> play -> plug-in crash -> Re-enable" still works end to end (builder harness `daw-e3a2-inserts: 16/16 passed`, review script `uireview-daw-e3a2: 110/110 passed`, all 7 themes x 1366x768 + 1920x1080). No journey stage regressed.

## What / why
Fixes the 4 medium findings of planning/reports/UIREVIEW-DAW-E3a2.md (UI state only; engine/relay untouched) plus lows L2, L3, L4, L6 (L5 resolved as a side effect).

Touched modules: renderer music view (PluginSlotsDialog.tsx, Mixer.tsx insert chips), renderer store (plugins.ts, musicTrackCommands.ts), styles.css (`.mx-chip.crashed`, `.mu-plugslot-crash`, `.mu-plugslot-power`), test/pluginSlotStore.test.ts, docs/help/music/plugins.md (+ its image), review script.

- **M1/M2** (PluginSlotsDialog): the toggle is `selected` only while the slot really processes (`!bypass && !crashed && !over`). A crashed slot, or a not-running slot beyond the 4 hosted ones (when not user-bypassed), shows the toggle off and **disabled**, tooltip/aria-label "Bypassed after a crash: use Re-enable" / "Not running: up to 4 plugins per track". A click can no longer turn a crash into a user bypass (an undo step). Re-enable stays the one way back.
- **L3**: latency ("960 smp") shown only while processing.
- **L4**: crash line is the shared `Notice tone="warn"` (⚠ icon, warn border) containing "Bypassed after a crash" + Re-enable.
- **L2**: `.mu-plugslot-power` min-width: toggle is 50 px on and off (measured: on `w:50`, off `w:50`; before 50/34).
- **M3** (musicTrackCommands): `music.insertPlugin` uses new `pluginTarget()`: selected track, else the first audio/instrument/MIDI/drum track, else the first non-folder track. **Codex decision:** the fallback, not a disabled state: the registry has no disabled-with-reason for this command without adding a new pattern, and a fallback makes the command do what its name says in a fresh song. Master stays reachable from the strip only (unchanged).
- **M4/L6** (plugins.ts + Mixer): `pluginChips()` now returns `{ type, bypass, crashed, idle }` (idle = beyond the hosted limit, counted in chain order like slotPlan.hostedSlots); new `chipTitle()`. A crashed chip gets class `crashed` (warn colour + inset warn bar + ⚠ marker; still crossed out), title "<name>: bypassed after a crash"; a user bypass keeps "<name> (bypassed)". A not-running chip shows off with "<name>: not running (up to 4 plugins per track)"; the "+n" chip names folded crashed / not-running ones ("3 more inserts, 1 not running"). `mixerView.stripChips` (not owned) is unchanged: Mixer looks the extra state up by chip index.

## Commits
- see CODEX-LOG line / Output (single commit "FIX-UIREVIEW-DAW-E3a2 ...").

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/pluginSlotStore.test.ts`: tests 4, pass 4, fail 0 (new test: crash vs user bypass, idle beyond the limit, chip titles incl. "+n").
- `npm run typecheck`: ok (no output errors).
- `npm test`: tests 3966, pass 3963, fail 0, skipped 3 (covers the registry set: commands, shortcutSnapshot, uiReachability, commandOrganisation).
- `npm run build`: ok. `npm run docs:map`: "Generated docs/MAP.md (1752 inventoried files)". `npm run lint:boundaries`: same pre-existing WARNs, "ratchet ok".

## In-app checks (hw.ps1 check, isolated startFresh MM_DATA, test stub only)
- `planning/app/checks/uireview-daw-e3a2-themes.mjs` -> `uireview-daw-e3a2: 110/110 passed` (was 98/100). New checks, both sizes:
  - `M1 crashed toggle not active, no latency [{"pressed":"false","disabled":true,"title":"Bypassed after a crash: use Re-enable","w":50,"lat":false}]`
  - `L4 crash line is the shared Notice`
  - `M4 crashed chip cue + title "MirageStubGain: bypassed after a crash"`; strip-crashed per theme: colour rgb(224,160,48) mirage/studio/hardware/hc, rgb(154,91,0) light, rgb(240,185,74) gray/pink.
  - `L2 toggle same width on/off {"on":{"pressed":"true",...,"w":50,"lat":true},"off":{"pressed":"false","disabled":false,...,"w":50,"lat":false}}`
  - `M2 not-running toggle not active`: slots 1-4 pressed true, slot 5 `{"pressed":"false","disabled":true,"title":"Not running: up to 4 plugins per track","w":50,"lat":false}`
  - `L6 chips with 5 slots name the idle one`: "+3" title "3 more inserts, 1 not running"
  - `Ctrl K Insert plugin opens the dialog "Plugins on Audio 1"` (was FAIL at both sizes).
- `planning/app/checks/daw-e3a2-inserts.mjs` -> `daw-e3a2-inserts: 16/16 passed`.
- Shots: planning/app/shots/fix-daw-e3a2-{ready,strip-ready,crashed,strip-crashed,overflow}-<7 themes>-<1366x768|1920x1080>.png, plus mirage-only strip-empty, dialog-empty, ctrlk, userbypass, strip-overflow. The script now writes `fix-daw-e3a2-*` (SHOT_PREFIX overrides).
- Images read myself: MixerV1.png (board), fix-daw-e3a2-crashed-mirage-1366x768, -crashed-light-1366x768, -crashed-hc-1366x768, -overflow-mirage-1366x768; before: uireview-daw-e3a2-crashed-mirage-1366x768.

## Difference table (element | before | after | status)
| # | Element | Before | After | Status |
|---|---|---|---|---|
| M1 | Slot toggle after a crash | Green "● ✓" Active, tooltip "Active: click to bypass", click = user bypass | Grey "●", disabled, label "Bypassed after a crash: use Re-enable"; crash Notice with Re-enable below | fixed |
| M2 | Toggle on the 5th (not running) slot | Green Active | Grey, disabled, "Not running: up to 4 plugins per track"; note line kept | fixed |
| M3 | Ctrl K Insert plugin with no selection | Did nothing (harness FAIL x2) | Opens "Plugins on Audio 1" (first audio/instrument track) | fixed |
| M4 | Strip chip of a crashed plugin | Same as user bypass, "(bypassed)" | Warn colour + ⚠ + warn bar, crossed out, "<name>: bypassed after a crash"; user bypass unchanged | fixed |
| L1 | Chip width / name truncation vs MixerV1 rows | 52 px "Mirage..." | unchanged | Not done (visual polish) |
| L2 | Toggle width | 50 / 34 px | 50 / 50 px | fixed |
| L3 | Latency text while not processing | "960 smp" stale | hidden unless processing | fixed |
| L4 | Crash line component | plain amber text | shared Notice tone warn (⚠, border) | fixed |
| L5 | Tooltip over the crash line | Toggle tooltip covered "Bypassed after a crash" | Toggle is disabled while crashed, so no hover/focus tooltip over the line (crashed shots show none) | fixed (side effect) |
| L6 | "+n" chip with a not-running slot | "3 more inserts" | "3 more inserts, 1 not running" | fixed (tooltip only; no visible mark on "+n") |
| board | MixerV1 insert rows | tinted rows, readable names | strip layout unchanged by this task | unchanged (L1) |

All 7 themes: crashed Notice readable (light: amber on cream with dark text; hc: white text, amber border), grey toggle visible against the slot panel in mirage/light/hc.

## Deviations
- `docs/help/music/images/plugins-slot-crash.png` replaced (via `npm run help:shot`) with fix-daw-e3a2-crashed-mirage-1366x768.png so the help picture matches the new look; the image sits next to the owned help page but is not listed in Owns.
- `test/fixtures/ui-feature-inventory.json` not changed (no new feature/command; npm test passed with the existing inventory).
- Note: the disabled toggle shows no hover tooltip (disabled controls get no pointer/focus events); its reason is in its aria-label and in the visible line right under it (crash Notice / "Not running" note).

## Not done (visual polish, no new review per the review-loop cap)
- L1: insert chips 52 px and truncated ("Mirage...") vs the board's full-width tinted rows.
- L6 visible cue: the "+n" chip has no visible mark when a folded slot is crashed/not running (the crashed one does tint "+n" with the warn colour; not-running is tooltip only).
- Master chain is not reachable from Ctrl K "Insert plugin..." (strip only), unchanged.

## Follow-ups
None queued (manager decision: one fix round; items above go to queue-hold visual polish).

## Pre-existing dirty paths (not mine, not committed)
Many planning/ files were modified/deleted before this session (planning/CODEX-LOG-C.md, CODEX-TASK-C.md, CURRENT-RULES.md, MANAGER-DECISIONS/*, adr/*, app/cdp.mjs, app/checks/{qa-ui-harness,ux-estimate-ai-shots,ux-track-groups}.mjs, app/eval-target.mjs, app/shot-target.mjs, app/shots/*, reports/* other than this one, test/j2kProbe.scratch.test.ts untracked).
