# MIX-v3-customize-clipboard

Agent: claude-opus
Result: done
Release: mixer-v3

## What / why

Mixer V3.2 Top-30 items **10, 22** (owner items 100, 322-323): the Customize mixer panel and the strip settings clipboard with Paste special (boards MixerV3-inspector.png right column, MixerV3.png header More ▾).

- **More ▾** in the Mix page header (after the snapshot pills; main window only, not docked / pop-out): **Customize…**, **Copy settings**, **Paste settings**, **Paste special…**. Copy is clickable only with exactly one selected strip; Paste / Paste special only with something copied and at least one other selected strip (disabled with the reason in the tooltip otherwise). A status line beside More says what was copied / pasted / skipped.
- **Customize mixer** panel (280 px card at the right of the strip board): Layout (Wide / Narrow strips; Inputs & inserts, Mini EQ, Sends section checkboxes; Channel list), Meter type (Peak / RMS / Peak + RMS), Console workspace (Mixing … Vocal + disabled Production / Drum / Video Audio), Colours & density (follows app theme and UI scale). Every control writes an EXISTING per-profile store (`mixerView`, `mm.mixerStripSections`, channel list, meter bridge, `mm.mixerConsole`), so the choice is remembered exactly as before; no project change, no undo step. **LUFS / true peak on strips** and **Spectrum** are disabled checkboxes ("not built yet").
- **Clipboard** (`mixerClipboardModel.ts`, pure): copy = volume, pan, input trim + polarity, built-in effects, sends, output, colour + icon (never the note). Paste = ONE `batch` music command (one undo step). Each part is pre-checked against the real model per target; a refused part (strip lock, loop, type) is skipped for that strip only and listed. Effects get fresh ids; sends replace the target's sends (a return never sends to itself). Clipboard is session memory only (never localStorage/disk).
- **Paste special** dialog (shared `Dialog` + `Checkbox`): tick parts; **Plug-ins** and **Automation** are disabled rows with "not built yet" tooltips.
- Four held commands (Tools category, no shortcut, not exposed): `music.mixerCustomize`, `music.mixerCopySettings`, `music.mixerPasteSettings`, `music.mixerPasteSpecial`.

Touched modules: `src/renderer/src/components/music/` (Mixer.tsx wiring, mixer.css, stripSections.tsx `setStripSection`, new mixerCustomize.tsx, new mixerClipboardModel.ts), `src/shared/commands.ts` (4 new ids), tests (new test/mixerV3Clipboard.test.tsx, studioNav list, shortcut snapshot + UI inventory fixtures), docs/help/music/mixer-views.md (Customize mixer + Copy and paste strip settings), docs/spec/2026-11-03-ui-command-map.md, docs/MAP.md (regenerated), planning/reports/UI-FEATURE-INVENTORY.md, planning/design/DESIGN-DECISIONS.md.

## Fidelity vs boards (judged from code + board PNGs; harness paused)

| Element | Board | App | Status |
|---|---|---|---|
| Header More ▾ | More ▾ right of Inspector | More ▾ after snapshot pills | fixed (Inspector button not built — no channel inspector yet, not this slice) |
| Customize / Paste special under More | NOTES: Customize, Paste special, Width, Colour in More | Customize…, Copy, Paste, Paste special… | fixed; Width stays a header button too (existing) |
| "Customize mixer" panel + ✕ | right column, 280 px | 280 px card right of Master/loudness, ✕ closes | fixed (card beside the board, no separate inspector column) |
| #100 Layout: Standard strips / Compact / Wide | 3 widths | Wide strips / Narrow strips | MISSING-with-reason: product has 2 widths; third width not built |
| ☑ Inserts / Mini EQ / Sends | checkboxes | checkboxes (whole console, per profile) | fixed |
| ☐ Advanced meters (RMS/LUFS on strip) | checkbox | disabled "LUFS / true peak on strips" with reason | fixed (honest) |
| ☐ Spectrum | checkbox | disabled with reason | fixed (honest) |
| ☐ Channel nav sidebar | checkbox | Channel list checkbox | fixed |
| Meter modes Peak / RMS / LUFS / TP | 4 pills | Peak / RMS / Peak + RMS; VU/K in Tools › Meters | partial: per-strip LUFS/TP not built (not drawn as live buttons) |
| Console workspace pills | Mixing / Recording / Mastering / Live / Vocal / Drum / Video | same 5 real + Production / Drum / Video Audio disabled | fixed |
| Save as template… | button | pointer to Views ▾ (saved mixer views) | MISSING-with-reason: existing Views ▾ saves layouts; no duplicate control |
| Colours / density: Accent · Mirage pink | field | "Follows the app theme and UI scale" | MISSING-with-reason: NOTES #84 NR (brand); no accent control |
| Paste special (what to paste) | More menu + inspector | dialog with 7 parts + 2 disabled (Plug-ins, Automation) | fixed |
| Settings clipboard | inspector + More | More › Copy / Paste settings + Ctrl K | fixed |
| Clip content (thumbnails/waveforms) | — | untouched (mixer only) | n/a |

## Tests (real output)

- `npm run typecheck`: clean (no output).
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Clipboard.test.tsx`: 5 tests, 5 pass (first run: 2 fails — locked-strip expectation corrected to the model's lock rules; commands moved to Tools so they are held by category).
- AGENT-PROMPT UI gate + related (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/studioNav.test.ts test/mixerV3Workspaces.test.tsx test/mixerV3Clipboard.test.tsx`): 137 pass, 0 fail (first run failed only on the shortcut-snapshot fixture; fixture updated with the 4 new ids).
- Other mixer tests (mixerV3Strip/Sections/MonitorBar/Nav/Snapshots, musicMixer, mixerTools, mixerStripSections, mixerFaderLayout, mixerViewPresets): 73 pass, 0 fail.
- `npm test` (full): tests 7527, pass 7515, fail 0, cancelled 0, skipped 12.
- `npm run build`: ok (electron-vite, renderer built in 2.62 s).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (commands 559).
- `npm run docs:map`: Generated docs/MAP.md (3241 inventoried files).

In-app: **harness paused** (planning/NO-APP-HARNESS) — no app shots; checkpoint 1's "inspector shot" and checkpoint 2's harness check are left to the UIREVIEW / a later harness run. Unit/component tests cover the same behaviour (open from More, prefs remembered, one undo, Ctrl Z, disabled unfinished targets).

## Decisions (Codex decision)

See planning/design/DESIGN-DECISIONS.md "Mixer V3 Customize panel + strip settings clipboard". Key: Customize reuses existing view stores (no new pref format); clipboard in memory only and never copies the note; per-part validation against the model (model's lock lets effects and colour/icon through, level/pan/trim/sends/output stay); Tools category so commands are held by category (commandMeta HELD list outside Owns).

## Follow-ups

- UIREVIEW: planning/queue/2160a07a-UIREVIEW-MIX-v3-customize-clipboard.md (already queued by the manager).
- Later (not this slice): third strip width, per-strip LUFS/TP meters, spectrum overlay, plug-in state + automation paste, channel inspector column (board's "Channel · Vox").

## Entry dirt (not committed)

docs/HEALTH.md, src/renderer/src/styles.css, src/renderer/src/components/nodecomp/nodeEdit.ts, test/ui/baselines/*.png, docs/FLAKY.md.add, docs/journeys/results/*, planning/app/* and other planning files were already modified on entry; left unstaged.
