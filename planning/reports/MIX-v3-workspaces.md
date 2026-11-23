# MIX-v3-workspaces

Agent: claude-opus
Result: done
Release: mixer-v3

## What / why

Mixer V3.2 Top-30 items **9, 24, 25**: console workspaces on the Mix page (boards MixerV3.png, -recording, -mastering, -live, -vocal). Layout only: switching never changes the project, a level, a route or the sound, and adds no undo step.

- **CONSOLE switcher** in the Mix header row (after Filter channels): Mixing · Recording · Mastering · Live · More ▾ (Vocal; Production / Drum / Video Audio as disabled labels with "not built yet" tooltips). Per-profile view state `mm.mixerConsole`; previous workspace kept for Esc.
- **Recording**: panel with Punch / Punch in / Punch out / Record source… / Recorder & inputs… (opens Tools) / Talkback — all existing commands. Cue 1–4 stay on the monitoring bar.
- **Mastering**: master chain list (order, bypassed marked), Effects on Master… (inserts dialog), Mix / Reference (`music.masteringReferenceAB`, tooltip says reference playback is unfinished), Mastering tools….
- **Live**: large M/S/R (`.mx-big`, 32 px targets), channel list on, **mix focus** banner (Add row + overview step aside; Esc / Exit focus returns to the previous workspace), **scenes** = saved mix snapshots (recall = one undo; "+ Scene" = `music.mixSnapshotSave`), **banks** of 8 jump to strips, **Control surface** disabled (Phase 3, LAN opt-in).
- **Vocal**: channel list on, jump buttons for vocal channels (by name), Vocal chain… (inserts of the selected / first vocal channel), Save effect preset….
- Five held commands (Tools category, no shortcut, not exposed): `music.consoleMixing|Recording|Mastering|Live|Vocal`.
- Docked mixer and pop-out mixer stay Mixing (no switcher).

Touched modules: `src/renderer/src/components/music/` (Mixer.tsx, mixer.css, new mixerConsole.tsx, mixerConsoleModel.ts), `src/shared/commands.ts` (5 new ids), tests, docs/help/music/mixer-views.md (Console workspaces section), docs/spec/2026-11-03-ui-command-map.md, docs/MAP.md (regenerated), UI inventory fixtures, planning/design/DESIGN-DECISIONS.md.

## Fidelity vs boards (judged from code; harness paused)

| Element | Board | App | Status |
|---|---|---|---|
| CONSOLE label + pills | Recording · Production · Mixing · Mastering · Live · More ▾ | CONSOLE · Mixing · Recording · Mastering · Live · More ▾ | fixed; order starts at default per task text; Production under More (disabled) |
| Selected workspace | accent pill | shared selected button state (`aria-pressed`) | fixed |
| More ▾ menu | Vocal / Drum / Video Audio | Vocal (real) + Production / Drum / Video Audio disabled with reason | fixed (honest UI) |
| Recording dock "Recording console" | Input monitor, Auto on record, Rec armed ×3, Punch, Loop takes, Countdown | Punch, Punch in/out, Record source…, Recorder & inputs…, Talkback | MISSING-with-reason: input monitor / auto / loop takes / countdown live in Tools › recorder; no duplicate controls; "Rec armed ×N" readout not built |
| Recording "Headphone mixes · Talkback" | Cue 1–4, Talkback, Dim speakers, TB mic | Talkback button; Cue 1–4 on monitoring bar | partial: cues are already on the always-on bar (MIX-v3-monitor-cues) |
| Mastering dock: master chain | 1 · Limiter, 2 · EQ, Effects on Master…, A/B/C | chain list + Effects on Master… | fixed; A/B/C = mix snapshots (header pills) |
| Mastering: loudness history | sparkline + I / S / TP | loudness card beside Master (existing) | existing; not duplicated |
| Mastering: reference comparison | Ref A · stream, Match LUFS, Width, Tone | Mix / Reference only | MISSING-with-reason: no match/width/tone features exist |
| Live: mix focus banner | "Mix focus · Unrelated chrome hidden · Esc exits" + Fullscreen mixer | banner + Exit focus, Esc | fixed; Fullscreen not built (window fullscreen outside Owns / taskbar rule) |
| Live: large M/S/R | bigger buttons | 32 px M/S/R | fixed |
| Live: channel sidebar + bookmarks/history | shown | existing channel list opened | fixed |
| Live: scenes | Scene · Verse A, Chorus B, Drop, + Scene | scenes from saved mixes + "+ Scene" | fixed |
| Live: banks | Bank 1–8, Bank 9–16 | Bank n–m per 8 visible strips | fixed |
| Live: MCU · opt-in LAN only | pill | disabled "Control surface" with reason | fixed (honest) |
| Live: Controller dock tab active | tab | no tabbed dock in product | MISSING-with-reason: dock IA slice |
| Vocal: nav sidebar | shown | shown | fixed |
| Vocal: chain presets | (header "Drum" field / notes) | Vocal chain… + Save effect preset… | partial: no insert-chain preset store yet |
| Dock tabs per workspace | Monitoring / Mastering / Controller active | workspace panel under strips | MISSING-with-reason: product Tools is one panel; recorded in DESIGN-DECISIONS |
| Clip content (thumbnails/waveforms) | — | untouched (mixer only) | n/a |

## Tests (real output)

- `npm run typecheck`: clean (no output).
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Workspaces.test.tsx`: tests 6, pass 6, fail 0.
- AGENT-PROMPT UI gate + related (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/studioNav.test.ts test/mixerV3Nav/Snapshots/Sections/Strip/Workspaces`): 159 pass, 0 fail (first run failed only on the shortcut-snapshot fixture; fixture updated with the 5 new ids).
- `npm test` (full): tests 7522, pass 7510, fail 0, cancelled 0.
- `npm run build`: ok.
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (commands 555).
- `npm run docs:map`: Generated docs/MAP.md.

In-app: **harness paused** (planning/NO-APP-HARNESS) — no app shots; checkpoint 1's "5 board shots" and checkpoints 2–3 shots are left to the UIREVIEW / a later harness run.

## Decisions (Codex decision)

See planning/design/DESIGN-DECISIONS.md "Mixer V3 console workspaces". Key: view state not project state; panel under strips instead of a tabbed dock; Tools category so commands are held by category (commandMeta HELD list outside Owns); Live scenes = saved mixes; banks jump only, never re-map faders.

## Follow-ups

- UIREVIEW: planning/queue/2160a06a-UIREVIEW-MIX-v3-workspaces.md (already queued by the manager).
- Later (not this slice): tabbed dock IA (Monitoring / Mastering / Controller tabs per workspace), Rec-armed count readout, reference match LUFS/width/tone, insert-chain presets, fullscreen mixer.

## Entry dirt (not committed)

docs/HEALTH.md, src/renderer/src/styles.css, src/renderer/src/components/nodecomp/nodeEdit.ts, test/ui/baselines/*.png, planning/app/* and other planning files were already modified on entry; left unstaged.
