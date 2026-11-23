# MIX-v3-stereo-focus — report

Agent: claude-opus
Result: done
Journey status: Music mix journey — no regression. The Mix page gains a read-only master stereo-field readout on the monitoring bar, an honest (disabled) Bass mono control, and a fullscreen mixer that keeps the menu row and stays inside the work area.

## What / why
Mixer V3.2 Top-30 items 20 (stereo field + bass mono; owner 281/291/294) and 21 (mix focus / fullscreen mixer; owner 311/312).

| Checkpoint | Result |
|---|---|
| 1 Stereo field + bass mono visible | **Field** chip (master correlation + balance from engine `loudness.scopes`, "Field —" without a reading, opens Tools) at the right end of the mon-bar; **Bass mono** after Mono, disabled with reason (no engine DSP). Nothing changes the project, so no undo step (by design). Shots: harness paused. |
| 2 Mix focus / fullscreen within workArea | Focus banner gets **Fullscreen mixer** / **Exit fullscreen** (board right end). Fullscreen = mixer `position: fixed` below `.header-row1` (menus stay), never OS fullscreen → window remains in the work area. Esc: fullscreen first, then focus. Leaving the Mix page ends it. Shots: harness paused. |
| 3 Shared components, commands, Ctrl K | Only `Button` from `../../ui`, tokens (`--bg`, `--muted`, `--danger`, `--warn`). Held command `music.mixerFullscreen` (Tools, no shortcut, not exposed to automation). UI gate tests pass. |
| 4 Report + fidelity table | This file. |

Touched modules: `src/renderer/src/components/music/` (new `stereoFocusModel.ts`, `mixerStereoFocus.tsx`; `MonitorBar.tsx`, `mixerConsole.tsx`, `Mixer.tsx`, `mixer.css`), `src/shared/commands.ts` (one held command), tests, help `docs/help/music/mixer-views.md`, `docs/spec/2026-11-03-ui-command-map.md`, generated offline help, ui inventory + shortcut snapshot fixtures, MAP.

## Fidelity vs boards (judged from code; harness paused)
| Element | Board | App | Status |
|---|---|---|---|
| Bass mono on mon-bar | MixerV3.png: "Bass mono" after Mono | Same place, disabled, reason on hover | fixed (disabled honestly: no DSP) |
| Stereo-field readout | mon-bar right end (dot + LUFS/TP readout) | "Field +0.92 · C" chip at mon-bar right end | fixed; LUFS/TP not duplicated (LUFS card already shows it) — Flexible |
| Mix focus banner text | "Unrelated chrome hidden · Esc exits · audio unchanged" | "Add row hidden · Esc exits · audio unchanged" (names what is really hidden) | deliberate (truthful) |
| Fullscreen mixer button | banner right end | banner right end, "Fullscreen mixer" / "Exit fullscreen" | fixed |
| Fullscreen look | not drawn on boards | mixer fills window under menu row | n/a |
| Menu row in fullscreen | menu row on every screen (rule) | kept | fixed |

## Tests (real output)
- `npm run typecheck`: clean (no output from tsc).
- `test/mixerV3StereoFocus.test.tsx`: 5/5 pass.
- UI gate set (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`) + studioNav + mixerV3Workspaces + MonitorBar: 139/140 first run — the one failure was `mixerV3Workspaces` asserting the old banner text; updated to the new wording, rerun 14/14.
- Full suite (first run): 7555 tests, 7537 pass, 6 fail — 5 × `mixerV3MonitorBar` (`window.api.audio.onMeters is not a function` in its partial preload stub → chip now tolerates a missing meter bridge) and `uxLabelsShortlabel` (shortLabel equal to label → removed). Targeted rerun 19/19.
- Full suite (final): `ℹ tests 7555`, `ℹ pass 7543`, `ℹ fail 0`, `ℹ cancelled 0`.
- `npm run build`: ok. `npm run docs:map`: regenerated. `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".
- In-app: harness paused (planning/NO-APP-HARNESS) — no app screenshots.

## Deviations / notes
- Working tree had many unrelated dirty files at start (test/ui/baselines/*.png, styles.css, nodecomp/nodeEdit.ts, docs/HEALTH.md, planning/app/*); not touched and not committed.
- Not undoable: nothing in this slice changes the project; recorded in DESIGN-DECISIONS.

## Follow-ups
- UIREVIEW already queued: planning/queue/2160a12a-UIREVIEW-MIX-v3-stereo-focus.md.
- Real Bass mono DSP (crossover + low-band mid/side sum in native engine + parity test) = Phase 2 / engine task, not queued here (needs native Owns).
