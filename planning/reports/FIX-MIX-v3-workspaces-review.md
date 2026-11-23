# FIX-MIX-v3-workspaces-review

Agent: claude-opus
Result: done
Release: mixer-v3
Fixes: planning/reports/UIREVIEW-MIX-v3-workspaces.md (2 medium + lows #3, #4, #7)

## Journey status
Music Studio › Mix page console workspaces: no journey stage regressed. Layout/view state only: no level, route, sound or project change (switcher test still proves the project JSON and undo depth are unchanged).

## What / why (before → after)

| # | Item | Before | After | Proof |
|---|---|---|---|---|
| 1 (medium) | Esc in Live | Esc left the whole Live workspace (back to the previous one): large M/S/R, scenes, banks gone | `ConsoleState.focus` added (pure model). `pickConsole('live')` turns focus on; `leaveFocus` turns focus off and keeps `id: 'live'`; a second Esc does nothing; picking Live again turns focus back on. Banner shows only while focus is on. | model test (`leaveFocus(live)` → `{id:'live', focus:false}`, second call returns same object); component test: after Esc `.mx-big` + Live panel stay, Add row visible, second Esc keeps Live |
| 2 (medium) | Esc with VCA spill open in Live focus | One Esc closed the spill **and** left Live (both window listeners, no preventDefault) | Spill Esc listener now registers in the **capture** phase (so it runs before the focus listener, which is registered earlier on window) and calls `preventDefault()`; the focus handler already skips `defaultPrevented`. Note: preventDefault alone would not have worked: window bubble listeners run in registration order and the focus listener is registered first. | component test: spill open + focus → first Esc closes the spill only (console 'live', focus on), next Esc exits focus |
| 3 (low) | Channel list preference | Every switch forced `setChannelNavOpen(layout.nav)`, overwriting the user's choice | Pure `navOnSwitch(from, to, open, saved)`: entering Live/Vocal opens the list and remembers the user's value; leaving restores it; all other switches leave it alone (memory only, no new storage key) | model test (4 cases) + component test: open list → Mastering → Mixing stays open; closed list → Live (open) → Mixing (closed again) |
| 4 (low) | Overview row in focus | `MixerOverview` hidden in focus | Overview always shown on the Mix page; focus hides the Add row only; banner text "Add row hidden · Esc exits focus · audio unchanged" | Live test asserts `mixer-overview` present in focus |
| 7 (low) | Rec armed readout | missing | Recording panel shows `Rec armed ×N` (`role="status"`, read-only). Count = armed tracks in the recorder status (`useRecStrips`, existing subscription; 0 when the recorder is not available). Passed to `ConsolePanel` as `armed`. | test renders ConsolePanel with armed=2 → "Rec armed ×2", role status |
| 6 | Help | "Esc … goes back to the workspace you came from"; "switching back turns the channel list off" | docs/help/music/mixer-views.md: Esc exits focus and stays in Live, Live again re-enters focus, spill-first Esc order, channel list restore rule, Rec armed ×N | — |

Not changed (reviewer rated acceptable or out of scope): #5 switcher order, #6 fullscreen, #8–#10, #11 1366 header wrap (unverifiable while harness paused).

## Touched modules
- `src/renderer/src/components/music/mixerConsoleModel.ts` — `ConsoleState.focus`, `initialConsoleState`, `pickConsole`, `leaveFocus`, `navOnSwitch`
- `src/renderer/src/components/music/mixerConsole.tsx` — store uses the above, `savedNav` memory, Esc gate on `state.focus`, banner, Rec armed readout
- `src/renderer/src/components/music/Mixer.tsx` — `focusOn` (Add row), overview ungated, spill Esc capture + preventDefault, `armedCount`
- `test/mixerV3Workspaces.test.tsx`, `docs/help/music/mixer-views.md`, `docs/MAP.md` (regenerated)
No new commands, no project format change, no native, no baselines.

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Workspaces.test.tsx test/mixerV3Nav.test.tsx` → `ℹ tests 17 ℹ pass 17 ℹ fail 0`
- Rule 8 UI gate set + the two files: `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/mixerV3Workspaces.test.tsx test/mixerV3Nav.test.tsx` → `ℹ tests 130 ℹ pass 130 ℹ fail 0`
- `npm run docs:map:check` was stale → `npm run docs:map` "Generated docs/MAP.md (3243 inventoried files)".
- Full `npm test` / build not run: the task's Tests line lists typecheck + these files + the rule 8 set (task text wins per CLAUDE.md).

## In-app
Harness paused (planning/NO-APP-HARNESS). `npm run mockup:shoot` does not cover the live Mix page, so no shots. #11 (1366 header wrap) stays for the next harness run.

## Deviations / decisions
- Codex decision: did NOT create `planning/queue/2160a06bb-UIREVIEW-MIX-v3-workspaces-fix.md`. The re-review already exists as `planning/queue/2160a06c-UIREVIEW-MIX-v3-workspaces-b.md` (Depends: FIX-MIX-v3-workspaces-review, review-loop cap noted). A second review file would double-review the same fix.
- Codex decision: picking Live while already in Live with focus off turns focus back on (otherwise there is no way back into focus except leaving and re-entering).
- Dirty paths on entry (not mine, not committed): docs/HEALTH.md, planning/app/checks/*, planning/app/shots/*, test/ui/baselines/* (many), src/renderer/src/components/nodecomp/nodeEdit.ts, src/renderer/src/styles.css, and other planning files.

## Follow-ups
- Next harness run: 1366×768 Mix header with ConsoleSwitcher + snapshot pills (review #11); Live focus on/off and Recording shots.
