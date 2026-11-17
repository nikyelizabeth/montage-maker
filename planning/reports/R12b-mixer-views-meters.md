# R12b-mixer-views-meters — meter-bridge LUFS block + custom mixer views

Agent: claude-opus
Result: done
Release: 1.6.12 · Lane A · Size medium

## What and why
1. **Meter-bridge loudness card** (cp1) beside the Master strip in the mixer board: M / S / I LUFS, LRA, true peak (louder channel), three bars (M, S, I) and a delta line against a target (-14 streaming default, -16 podcast, -23 broadcast; ±1 LU = on target; TP above the -1 dBTP ceiling turns red). Readings come only from the engine's master analysis (MT1 `loudness` in `meters` events; MT2 scopes on the same tap). Nothing invented: without a reading every value is "—" and the bottom line shows the target. **Measure** runs the existing `music.masteringScopes` command, so the Scopes switch in Tools stays the one owner of the analysis (no second tap state). Editor window only for Measure; the view window shows the readings.
2. **Saved mixer views** (cp2): a **Views** menu in the mixer header (same DetailsMenu/mixsnap pattern as Snapshots): name + Save view (same name replaces in place), Show / Rename / Delete, up to 12. A view keeps strip width, fader height, hidden strips, collapsed folders, folded strips, meter type and whether the loudness card shows. The Views button names the view the mixer currently matches. Also hosts the card's Loudness block checkbox + Target select.
   - Per-profile view preference (localStorage, like the meter options), never in the project; recall changes no track/level/export; unknown strip ids are dropped on recall (pruneView).
   - Protected project: the saved view keeps the layout only (no strip ids written to plain profile storage). Decision: safest option, recorded in help Limits.

## Files
- `src/shared/mixerViewLoudness.ts` — `loudnessBridge(reading, target)`, targets, `bridgeNumber`, `targetWord` (pure).
- `src/shared/mixerViewPresets.ts` — sanitize / save / rename / delete / recall / `viewMatches` / `viewToggles` (pure).
- `src/renderer/src/components/music/mixerViews.tsx` — profile store, `MixerLoudnessBlock`, `MixerViewsMenu`.
- `src/renderer/src/components/music/Mixer.tsx` (+3 lines wiring), `mixer.css` (card styles, tokens only).
- Tests `test/mixerViewLoudness.test.ts`, `test/mixerViewPresets.test.ts`.
- Help `docs/help/music/mixer-views.md` + images `mixer-loudness.png`, `mixer-views.png`; one line each in `docs/help/README.md` and `docs/help/COVERAGE.md` (outside Owns, required by the task's binding rule "docs/help + COVERAGE"); offline help regenerated (`src/shared/offlineHelpPages.generated.ts`).
- Harness `planning/app/checks/mixer-views-meters.mjs`.
- No new command ids, no automation exposure change, no store/ or MasteringPanel edits (kept inside Owns: view applied through the existing mixerView store setters).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/mixerViewLoudness.test.ts test/mixerViewPresets.test.ts test/menuDismiss.test.ts test/designCheck.test.ts test/meterBridge.test.ts test/loudnessProtocol.test.ts` → `tests 29 pass 29 fail 0`.
  Fixtures: steady sine at -23 LUFS (M = S = I, LRA 0) → "-23.0 LUFS", "±0.0 LU" on target for broadcast, "-9.0 LU" under for streaming; loud master (I -12.76, TP R -0.58) → "-12.8 LUFS", "+1.2 LU" over, TP over ceiling; ±1 LU edges follow the shown rounding; null / analysis off / unmeasured fields → "—".
- `npm run typecheck` → clean.
- `npm run build` → ok.
- Harness `planning/hw.ps1 check planning/app/checks/mixer-views-meters.mjs` (null device, generated multi-tone WAV) → **16/16 passed**: card "—" before; Measure turns the Scopes switch on; live card M -10.4 / S -10.4 / I -10.4 / LRA 0.0 / TP -6.9, "+3.6 LU" = I - (-14); card integrated equals the Mastering panel's "Integrated -10.4 LUFS"; save "Tracking" (narrow, K-14, card off) stored and active; change back; Show restores narrow + K-14 + card hidden, button "Tracking ▾", fader still 0.0 dB; Delete removes it.
- Full `npm test` (once, before the last commit): `tests 5576 pass 5568 fail 0 skipped 8`.

## Screenshots
`planning/app/shots/mixer-loudness-{mirage,light,hc}-1366x768.png`, `planning/app/shots/mixer-views-menu-{mirage,light,hc}-1366x768.png`.

## UI self-review
No mockup exists for this card or menu (DAW-GAPS.md only lists LUFS M/S/I, TP, LRA and the -14/-16/-23 targets); compared against the existing mixer strips and the Snapshots menu.

| Aspect | Result |
| --- | --- |
| Card surface | Same strip card (panel-2, border, 8 px radius, 4 px top band in accent) as Master; fits the docked board at 72 px, 96 px undocked |
| Values | Tabular numbers in a 2-column grid, unit named by the "LUFS" title + "?" tip; fits at 72 px with "-10.4" values |
| States | "—" before a reading; delta line border green on target, warn colour over/under; TP red above ceiling |
| Themes | Mirage, Light, High contrast read: legible, no clipping; HC "?" icon sits tight against "LUFS" (minor) |
| Docked width | The card takes one strip slot: at 1366x768 three track strips + Master + card show, the fourth scrolls (whole-strips fit still works) |
| Views menu | Same layout as Snapshots (field + button row, list rows Show/Rename/Delete, status line); opaque panel inside the window in all 3 themes |
| Accessibility | Card: section label + one sr-only sentence with every value and the target state; visual rows aria-hidden; Measure is a real button with a title |

## Follow-ups (not queued; small)
- Ctrl K commands for "Mixer views…" and "Loudness card" (needs commands.ts / organisation / inventory fixtures outside this task's Owns) — listed in help Limits.
- HC: one or two px more gap between "LUFS" and the "?" icon.

## Decisions
- One analysis owner: the card does not keep its own tap state; Measure runs `music.masteringScopes`.
- Protected projects: views keep layout only.
- Card shown by default (owner can hide it per profile; saved views carry the choice).
