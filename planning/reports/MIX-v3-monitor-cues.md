# MIX-v3-monitor-cues

Agent: claude-opus
Result: done
Release: mixer-v3 (Lane A)
Commits: see git log (`MIX-v3-monitor-cues: …`)

## Journey status
Music Studio › Mix page: while mixing or recording, the creator now has the everyday monitoring controls (speakers A/B, Dim,
Mono, Mute, the open output, Cue 1–4 level, Talkback) on one always-visible row instead of scrolling to Tools › Monitoring.
No passing journey stage changed; Tools › Monitoring, the docked mixer and the pop-out mixer are unchanged.

## What / why (Top-30 items 6, 7)
- **MonitorBar** (`components/music/MonitorBar.tsx`, testid `mixer-monitor-bar`): between the Mix sub-bar and the overview
  navigator (board row order). "MONITOR" cap · A · Main / B · Alt (shared SegmentedControl) · Dim · Mono · Mute (warn tone) ·
  "Out" + device chip · Cue 1–4 pills + level slider for the selected cue · Talkback (· ON) · Set up….
- Every control patches the **existing** monitor section in main (`store/musicMonitor.ts` → `audio.monitor.set/talkback`);
  replies broadcast `MONITOR_CHANGED_EVENT`, so the bar and Tools › Monitoring stay in step. No track graph, project or export
  change; no new IPC.
- **Device chip**: only the `audio:state` broadcast (module-level subscription, same pattern as `useOpenDevice`): ASIO driver
  name or the driver type (WASAPI ids are opaque, never shown), output pair, rate; "No device open" / "Device lost" (danger
  colour). Mounting the bar never starts the audio service. Click runs existing `music.deviceSetup`.
- **Talkback**: click toggle through existing `toggleTalkback`; disabled until a talkback mic is chosen, reason on the wrapper
  tooltip; a momentary (non-latched) talkback is released on window blur / hidden (same rule as the panel). Real talkback HW not
  tested: needs OWNER-PRESENT (task: not required to click-pass).
- **Visibility**: main-window Mix page only, only when monitoring is available (musicStudio flag, same `rec.available` gate as
  Tools › Monitoring); otherwise nothing is drawn.
- **Command (held, no shortcut, not in exposed-commands.json)**: `music.monitorSpeakers` "Speakers A/B (Main/Alt)", registered
  by the bar while shown.
- **Help**: docs/help/music/monitoring.md gets a "Monitoring bar (Mix page)" section (the mixer monitoring page; named here
  because the previous slice's review failed for a missing help page).

## Files (touched modules)
- New: `src/renderer/src/components/music/MonitorBar.tsx`, `src/renderer/src/components/music/monitorBarModel.ts` (pure),
  `test/mixerV3MonitorBar.test.tsx`.
- Changed: `components/music/Mixer.tsx` (import + one mount line), `components/music/mixer.css` (`.mx-monbar*`),
  `src/shared/commands.ts` (1 def), `src/shared/automation/commandMeta.ts` (id added to HELD regex — deviation outside Owns, same
  as the three previous MIX-v3 slices), `test/studioNav.test.ts` (working-command list), `test/fixtures/shortcut-snapshot.json`
  (1 row, no key/menu), `docs/spec/2026-11-03-ui-command-map.md` (1 row), `test/fixtures/ui-feature-inventory.json` +
  `planning/reports/UI-FEATURE-INVENTORY.md` (regenerated), `docs/MAP.md` (regenerated), `docs/help/music/monitoring.md`,
  `planning/design/DESIGN-DECISIONS.md`.

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/mixerV3MonitorBar.test.tsx`: first run 5/7 (mock returned the same mutated
  state object, so React did not re-render; real IPC replies are fresh objects → mock now clones); rerun `ℹ tests 7 / ℹ pass 7 /
  ℹ fail 0`.
- UI gate set (AGENT-PROMPT 8: qaUi, shortcutSnapshot, automation*, uiSecurity*) + studioNav + commands + mixerV3Nav +
  mixerV3Strip: `ℹ tests 169 / ℹ pass 169 / ℹ fail 0`.
- Full `npm test`: `ℹ tests 7510 / ℹ pass 7498 / ℹ fail 0`.
- `npm run build`: `✓ built` for main, preload and renderer.
- `npm run ui:inventory`: `inventory complete: no missing menu items or shortcuts`.
- `npm run docs:map`: `Generated docs/MAP.md (3233 inventoried files).`

## In-app checks
Harness paused (planning/NO-APP-HARNESS): no app screenshots, no new shots to `git add -f`. Behaviour proven by jsdom tests
(hidden without monitoring; speakers/dim/mono/mute patches; 4 cue pills + level edits the selected cue; talkback disabled with
reason, toggles to "Talkback · ON"; device text follows the broadcast incl. lost; held command switches A/B).

## Fidelity table (boards: MixerV3.png, MixerV3-recording.png) — judged from code, no app shot

| Element | Board | App | Status |
|---|---|---|---|
| Bar position | own row under sub-bar, above overview | same | fixed |
| MONITOR cap | "MONITOR" small caps | `.mx-cap` "Monitor" (uppercase via cap style) | fixed |
| Speaker sets | A · Studio / B · Alt | A · Main / B · Alt | fixed (names follow the app's Main/Alt sets; DESIGN-DECISIONS) |
| Dim / Mono / Mute | toggle buttons | toggle Buttons (aria-pressed; Mute warn tone) | fixed |
| Bass mono | button | not drawn | MISSING-with-reason: no bass-mono switch in the monitor section; no fake control |
| Out + device | "Out Scarlett Solo 3rd gen · 1–2" | "Out" + driver name (ASIO) or driver type · pair · rate; click = device setup | fixed (WASAPI ids opaque → type shown) |
| Cue 1–4 | four pills + level slider | four pills (selected = edited) + slider with dB readout | fixed |
| Talkback | "Talkback" / pink "Talkback · ON" (Recording) | same text, selected accent when on; disabled + reason without a mic | fixed |
| LUFS / TP readout right of bar | -14.6 LUFS · TP -1.2 | not on the bar | out of scope (master-loud slice #11) |
| Recording workspace pill + dock "Headphone mixes · Talkback" box | CONSOLE › Recording | no workspaces in the app | MISSING-with-reason: console workspaces = Top-30 item 9; Cue 1–4 + Talkback chrome shown on the always-on bar (both boards draw it there) |
| Recording console (Input monitor, Punch, Countdown) | Recording dock | not in this slice | out of scope (Phase 1 rec polish) |
| Set up… | not on board | ghost button opening Tools › Monitoring | added (keeps setup controls in one place, no duplicates) |

## Codex decisions
- No workspaces yet → Recording chrome (Cue 1–4 + Talkback) lives on the always-on bar; the Recording dock box waits for item 9.
- Bar draws nothing without monitoring (safest/honest); device text from the passive broadcast only (never starts the engine).
- Talkback from the bar is a click toggle (Ctrl K semantics); hold-to-talk stays in Tools › Monitoring.
- Help section added to the existing monitoring page (Owns "mixer pages only when named": this is the mixer monitoring page;
  avoids the previous slice's review failure).

## Not done / follow-ups
- App screenshots (Mixing + Recording) when NO-APP-HARNESS is lifted: UIREVIEW `planning/queue/2160a04a-UIREVIEW-MIX-v3-monitor-cues.md`
  (already queued) can shoot them, plus the help image for the bar.
- Real talkback / cue output on hardware: OWNER-PRESENT run.
- Recording workspace dock box: with console workspaces (item 9).

## Deviations
- `src/shared/automation/commandMeta.ts` edited outside Owns (HELD regex only), as in previous MIX-v3 slices.
- Entry dirt (not committed, not mine): docs/HEALTH.md, planning/AGENT-PROMPT.md, planning/CODEX-TASK.md (runner promotion),
  planning/app/checks/*.mjs, planning/app/shots/*.png, planning/ALERT-A-stray-renderer-music-folder.md (deleted) and other
  planning/ files listed by `git status` at start.
