# MIX-v3-sends-inserts

Agent: claude-opus
Result: done
Release: mixer-v3

Journey status: Music mix journey unchanged in reach; sends and inserts are now quicker to read and change on the strip. No journey stage regressed (full npm test green).

## What / why

Mixer V3.2 Top-30 items **11, 12** (boards MixerV3.png, MixerV3-inspector.png): send destination + numeric level + Pre/Post on the strip; insert bypass + reorder on the strip.

- **Strip sends** (new `src/renderer/src/components/music/mixerSends.tsx`, wired in `Mixer.tsx` `SendArea`): on standard-width (wide) Mix strips each send has two lines: destination name + level in dB (`-18.0`, tabular numbers), then a **Post** / **Pre** toggle beside the level bar. The toggle is the same `setSend` the effects dialog sends (one undo step), disabled with the lock reason on a locked strip; Pre uses the warn colour. The name/level opens that send's level slider in **Effects on <track>** (one send-level editor). More than two sends: second row is **+n more**. Narrow and docked strips keep the plain bars. All wide strips reserve the same send height (70 px) so faders still line up.
- **Insert chips** (`InsertStrip.tsx` `StripChips`, built-in effects only): **⋮** grip — drag a chip onto another chip of the same strip to move it there; **Alt+Up / Alt+Down** on the focused chip; a small **BYP** toggle (always shown when bypassed, otherwise on hover/focus). Each is ONE `setInserts` command built by the existing pure helpers (`moveInsert`, `changeInsert`), labels "Move insert" / "Bypass insert" / "Enable insert"; refusals go to the strip's reason line. Plugin chips unchanged (own dialog/model).
- **Inspector**: the board's "Channel · Vox" column is not built (no channel inspector yet). Its Effects list (bypass ●, ↑ ↓, remove) and Sends list (level, Pre/Post, remove) already exist in **Effects on <track>**, which the chips and send rows open.
- **Commands** (Tools category → held from automation, no shortcut): `music.fxMoveEarlier`, `music.fxMoveLater` (open effect editor, else first built-in effect of the selected track; one undo step). Registered with the existing effect commands while a strip shows; reachable in Ctrl K.

Touched modules: `src/renderer/src/components/music/` (Mixer.tsx `SendArea`, InsertStrip.tsx `StripChips` + `FX_COMMANDS`, new mixerSends.tsx, mixer.css), `src/shared/commands.ts` (2 new ids), tests (new test/mixerV3SendsInserts.test.tsx, studioNav list, shortcut snapshot + UI inventory fixtures), docs/help/music/basics.md (Inserts + Sends bullets), docs/spec/2026-11-03-ui-command-map.md, docs/MAP.md (regenerated), planning/reports/UI-FEATURE-INVENTORY.md (regenerated), planning/design/DESIGN-DECISIONS.md. No audio/engine/model change; no exposed-commands change.

## Fidelity vs boards (judged from code + board PNGs; harness paused)

| Element | Board | App | Status |
|---|---|---|---|
| Send destination | "Reverb" on each send | destination name, ellipsis | fixed |
| Send numeric level | "-18.0" mono | dB number, tabular figures | fixed |
| Pre/Post line | "Post-fader · → Reverb" | Post / Pre toggle beside the bar (one undo) | fixed; "→ name" echo dropped (name is on the line above, 92 px strip) |
| Send level bar | bar under each send | bar beside Pre/Post | fixed |
| Highlighted send (bus selected) | HL send box | — | MISSING-with-reason: routing highlight is MIX-v3.1-routing |
| Sends on compact strips | collapsed | narrow/docked keep plain bars; section caps collapse as before | fixed |
| Insert grip ⋮ | "⋮ EQ" | ⋮ grip, drag to reorder + Alt+Up/Down | fixed |
| BYP on bypassed insert | "De-ess BYP" struck through | BYP badge (warn) + strike-through; BYP on hover/focus for active ones | fixed |
| Inspector Effects list (1 · De-esser BYP, reorder) | inspector column | Effects on <track> dialog (bypass, ↑ ↓, remove) | partial: no inspector column yet (Inspector button not built) |
| Inspector slot search / Favorites / chain preset | inspector | — | MISSING-with-reason: MIX-v3.1-inserts scope |
| Inspector Sends list (Reverb (Plate) -8.0 / Post-fader) | inspector | Effects on <track> Sends: slider + Pre/Post + Remove | fixed (dialog) |
| Clip content (thumbnails/waveforms) | — | untouched (mixer only) | n/a |

## Tests (real output)

- `npm run typecheck`: clean (no output).
- `node --import ./test/ts-hooks.mjs --test test/mixerV3SendsInserts.test.tsx`: tests 5, pass 5, fail 0 (first run).
- Related: `test/mixerV3SendsInserts.test.tsx test/stripSlots.test.tsx test/stripSummary.test.ts test/studioNav.test.ts test/mixerV3Clipboard.test.tsx`: tests 34, pass 34, fail 0.
- AGENT-PROMPT UI gate (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`): first run 1 fail — "shortcut + menu path snapshot matches the committed fixture: command id set changed" (+ music.fxMoveEarlier, music.fxMoveLater); fixture updated; rerun 113 pass, 0 fail.
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (commands 561).
- `npm run docs:map`: Generated docs/MAP.md (3243 inventoried files).
- `npm test` (full): tests 7532, pass 7520, fail 0, cancelled 0, skipped 12.
- `npm run build`: ok (renderer built in 1.47 s).

In-app: **harness paused** (planning/NO-APP-HARNESS) — no app shots; the checkpoint "shot" items are left to UIREVIEW / a later harness run. Component tests cover the behaviour (rows show dest/dB/Pre-Post, toggle = one undo + Ctrl Z restores, locked disabled, row opens the dialog's send, narrow keeps bars, BYP / Alt+arrows / drag = one undo each, held commands).

## Decisions (Codex decision)

See planning/design/DESIGN-DECISIONS.md "Mixer V3 strip sends … + insert BYP / reorder". Key: Pre/Post on the strip, level stays in the one dialog slider; built-in chips only (no plugin or cross-strip drag); commands in Tools (held by category); not added to Edit › Mixer menu (src/shared/menuModel.ts outside Owns).

## Follow-ups

- UIREVIEW: planning/queue/2160a08a-UIREVIEW-MIX-v3-sends-inserts.md (already queued by the manager).
- Later (not this slice): channel inspector column, send highlight on bus select (MIX-v3.1-routing), slot search / favourites / chain presets and cross-strip effect drag (MIX-v3.1-inserts), Edit › Mixer menu entries for the two move commands (menuModel owner).

## Entry dirt (not committed)

docs/HEALTH.md, src/renderer/src/styles.css, src/renderer/src/components/nodecomp/nodeEdit.ts, test/ui/baselines/*.png, docs/FLAKY.md.add, docs/journeys/results/*, planning/app/* and other planning files were already modified on entry; left unstaged.
