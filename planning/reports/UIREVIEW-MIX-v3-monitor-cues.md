# UIREVIEW-MIX-v3-monitor-cues

Agent: claude-opus
Result: done
Verdict: **PASS**. No high or medium differences. Five low items, listed below for the manager. They don't need a FIX round.

Harness paused (planning/NO-APP-HARNESS): there are no app shots. The builder's report also has none. I read both boards (MixerV3.png, MixerV3-recording.png) as images and judged the app from the code:
- `src/renderer/src/components/music/MonitorBar.tsx`
- `monitorBarModel.ts`
- `mixer.css:369-377` (`.mx-monbar*`)
- `Mixer.tsx:1184` (mount) and `Mixer.tsx:1292-1300` (Set up… target)
- `src/shared/commands.ts:402-410`
- `store/musicShortcuts.ts:54-57`
- `docs/help/music/monitoring.md:7-18`

I did not re-run tests. Test evidence is quoted from the builder's report: typecheck clean, mixerV3MonitorBar 7/7, gate set 169/169, full `npm test` 7510 tests with 0 failures, build ok.

## Difference table

| Element | Board | App (code) | Difference | Severity |
|---|---|---|---|---|
| Bar position | Own row under the Mix sub-bar, above the Overview chips | `<MonitorBar/>` mounted between the sub-bar `</div>` and `<MixerOverview/>` (`Mixer.tsx:1184-1185`) | none | — |
| MONITOR caption | "MONITOR" small caps | `.mx-cap` "Monitor" (cap style), weight 600 | none | — |
| Speaker sets | "A · Studio" / "B · Alt" segmented | Shared `SegmentedControl` "A · Main" / "B · Alt" | Label "Main" vs "Studio". It follows the app's existing set names and is recorded in DESIGN-DECISIONS. | low |
| Dim / Mono / Mute | Toggle buttons | Shared `Button` toggles, `selected` state, Mute warn tone, monitoring-only tooltips | none | — |
| Bass mono | Button between Mono and Mute | Not drawn | MISSING-with-reason: the monitor section has no bass-mono switch, and showing a fake control is forbidden. Needs engine support first. | low |
| Out + device | "Out  Scarlett Solo 3rd gen · 1–2" | "Out" + ghost button: ASIO driver name, or the driver type for WASAPI (ids are opaque), plus pair and kHz. Shows "No device open" (muted) / "Device lost" (danger). Click runs `music.deviceSetup`. | Adds the sample rate. WASAPI shows the type, not the device name. Both are honest. | low |
| Cue 1–4 + level | Four pills + one slider | Four `Button` pills (selected = edited cue) + shared `Slider` (-60…+12 dB, reset 0, dB readout, visually hidden label) | none | — |
| Talkback | "Talkback"; Recording board: filled pink "Talkback · ON" | Same text. `selected` accent when on. Disabled when no mic is chosen, with the reason on the wrapper tooltip. A momentary talk is released on blur/hidden. | Fill colour comes from the shared `selected` token, not a raw pink. Correct per the design system. | — |
| LUFS · TP readout (right end of bar) | "-14.6 LUFS · TP -1.2" + record dot | Not on the bar | Out of scope (master loudness slice, Top-30 #11). Loudness is already elsewhere on the page per the earlier VCA/master slices. | low |
| Recording workspace pill + "Headphone mixes · Talkback" dock box, Recording console (Input monitor, Punch, Countdown) | CONSOLE › Recording dock | Not built | MISSING-with-reason: console workspaces are Top-30 item 9. The cue and talkback chrome both boards draw on the bar is present. | — (separate task) |
| Set up… | Not on board | Ghost button that opens Mixer › Tools, where `MonitorPanel` is the second section | Extra but justified: it keeps setup in one place with no duplicate controls. It opens Tools but does not scroll or focus the Monitoring section. | low |
| Monitoring dock "Everyday" row (board 1) | A/B/Dim/Mono/Mute/AFL/PFL + Cue 1–4 | Existing Tools › Monitoring panel, unchanged | The board itself duplicates these controls between the bar and the dock. The app does the same, and both stay in sync through `MONITOR_CHANGED_EVENT`. | — |

## UX checks
- **Duplicate controls**: the bar and Tools › Monitoring drive one state in main, and their replies are broadcast so both views agree. The board draws the same duplication, so I don't count it against this slice. One note (low): the bar's Dim/Mono/Mute/Talkback call `patchMonitor`/`toggleTalkback` directly. They do not use `runCommand('music.monitorDim'|'monitorMono'|'monitorMute'|'talkback')`, which already exist (`commands.ts:402-410`, `musicShortcuts.ts:54-57`). The behaviour is the same (same store and IPC), but the tooltips don't show the user's assigned shortcut. Routing the buttons through the registry would match "one command = one implementation" more closely.
- **Priority tier**: everyday monitoring is Primary (always visible on the Mix page). Trims, cue sends, talkback mic and solo mode are Advanced (Tools). This is correct.
- **Labels**: clear, and the tooltips say "monitoring only". Talkback says why it is disabled. Cue tooltips show the output pair.
- **Command registry**: `music.monitorSpeakers` is added as held with no shortcut. The other bar actions already have commands. OK.
- **Clutter / 1366×768**: about 12 controls on one row. `.mx-monbar` uses `flex-wrap: wrap`, so at 1366 px it may wrap to two rows rather than clip. That is acceptable, but it can't be verified with the harness paused (low).
- **Keyboard / focus**: `role="toolbar"` + `aria-label="Monitoring"`. All controls are shared `Button`/`SegmentedControl`/`Slider`, so they get the shared focus ring. Cue pills are grouped (`role="group"`). No raw `<button>`/`<input>`.
- **Theme tokens**: only tokens (`--panel`, `--border`, `--danger`, `--muted`, spacing vars). No raw colours.
- **Help**: `docs/help/music/monitoring.md` has a "Monitoring bar (Mix page)" section covering every control, the Ctrl K command, visibility and "never starts the audio engine". Help screenshot is pending (harness paused).
- **Safety**: device readout comes only from the passive `audio:state` broadcast, so mounting the bar never starts the audio service. The bar is hidden when monitoring is unavailable (musicStudio gate). It is main window only.
- **Clip content rule**: not affected (the mixer has no clips).

## Low items for the manager (no FIX round)
1. Bar buttons could call the existing registry commands so their tooltips show assigned shortcuts (`MonitorBar.tsx:103-105,127`).
2. "Set up…" could scroll or focus the Monitoring section of Tools.
3. Bass mono: needs a monitor-section switch in main before it can be drawn.
4. LUFS · TP at the right end of the bar: master-loudness slice.
5. When NO-APP-HARNESS is lifted: Mixing and Recording shots at 1366×768 and 1920×1080 in every theme (check wrapping), and a help image of the bar.

## Product code
None changed. No fix file written (PASS).
