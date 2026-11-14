# MX5c-strip-insert-send-slots-ui — report

Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A

## Journey status
Music Studio mix journey: a creator can now add, bypass, reorder, remove and edit built-in effects from the mixer strip, and set send levels. Before this, the effects chain (DAW-C8 `InsertStrip`) existed but was not reachable anywhere in the app. No passing journey stage regressed (full test suite green, harness check green).

## What and why
- **Chips are buttons** (`InsertStrip.tsx` `StripChips`, used by the track and master strips in `Mixer.tsx`). A built-in chip opens **Effects on <track>** with that insert's editor open. The first empty row (–) and "+n" open the dialog so you can add an effect. A plugin chip shows that plugin's own editor window through the DAW-E5 broker (`store/plugins` `showEditor`). A crashed, missing or not-running plugin opens **Plugins on <track>** with the reason instead (`chipAction`).
- **Effects dialog** (`StripSlotsDialog`): shared `Dialog` (M) in a portal (the same surface the strip already uses for plugins). It has two Sections: **Inserts** (the existing `InsertStrip`, with the clicked insert open; new `initialOpen` prop) and **Sends** (`SendList`).
- **Sends** (`SendList`/`SendRow`): a shared `Slider` per send. The value follows the slider while it moves and is committed once at pointer up, key up, blur or double-click reset, so one move is one `setSend` undo step. The row also has Pre/Post, Remove and **Add send**. The send rows moved out of the ⋯ routing popover, which now has one **Sends…** button that opens this dialog. Its old range input wrote one undo step per input event, and keeping both would have been a duplicate control.
- **Send bars** (`Mixer.tsx` TrackStrip) are buttons. A bar opens the dialog at that send's level (focused), "+n" opens the list, and the "Sends" caption opens it on strips that can send. A 4 px bar gets a larger hit area from a pseudo-element, so the layout does not change.
- **Command**: `music.editEffects` "Effects and sends…" (commands.ts, commandOrganisation tier S + access point, command map doc, UI inventory fixture, shortcut snapshot row, studioNav working-DAW list). The Mixer registers it, and it opens the selected track's dialog (same target rule as Insert plugin…).
- Gallery `SlotList` (Strip.tsx): dropped the stale "arrives with the audio engine" text.
- Test infra: `test/ts-hooks.mjs` loads `.css` imports as empty modules. `InsertStrip.tsx` imports its stylesheet, and no test had imported it before.

Touched modules: renderer UI (components/music: Mixer, InsertStrip, Strip, insertStrip.css), shared/commands + commandOrganisation (registry entries only), docs (help, command map, MAP), tests. No model, native or IPC change. Model rules (C8 chain rules, locks) stay the authority, and refusals are shown.

## Checkpoints
| # | Done when | Status |
|---|---|---|
| 1 | Editor opens from a chip; add/bypass/move/remove = one `musicCommand` undo step each; render test | done: test/stripSlots.test.tsx test 1 (and 3 for plugin chips) |
| 2 | Send level edit = one undo step; sends to returns as today | done: test 2 (3 input events + pointerup = 1 step; Pre/Post 1 step; return unchanged); musicMixer routing tests unchanged and green |
| 3 | Strip keeps width/rows at 1280x800 and 1366x768; shots committed; fidelity table | done: harness mx5c-strip-slots.mjs, width 60 px and fader row 143 px before = after at both sizes |
| 4 | Shared components/tokens; command registered; Ctrl K | done: Dialog, Section, Slider, Select, Button; `music.editEffects` reachable from Ctrl K (uiReachability "every entry is reachable from Ctrl K by its label" passes) |
| 5 | Plugin slot opens its editor through the DAW-E5 broker | done: DAW-E5a broker is on develop; test 3 shows a stub `window.api.plugins.editorOpen` called once with the slot's key, and no effects dialog opens |
| 6 | Help page | done: docs/help/music/basics.md step 5 (Inserts, Sends, Ctrl K) + 2 real harness shots (images/mixer-effects-dialog.png, mixer-send-level.png) |

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/stripSlots.test.tsx test/commands.test.ts test/uiReachability.test.ts test/commandSearch.test.ts test/menuItems.test.ts test/musicMixer.test.ts` → `tests 52 · pass 52 · fail 0`.
- `test/shortcutSnapshot.test.ts test/studioNav.test.ts test/ui/qaUi.test.ts test/stripSlots.test.tsx` → 30 tests, 29 pass, 1 fail on the first run (`Mixer.tsx: 29 raw controls, allowed 28`). I fixed it by folding the two "Sends" caption buttons into one element (and the two chip buttons in InsertStrip.tsx). The allowlist was not raised.
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-reporter=dot --test-timeout=60000 --test-concurrency=8 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, the same file set as `npm test`): exit 0, no `X` (failure) in the dot report. The dot reporter prints no pass/skip totals, so I give no count. The first full run had 3 failures from this change (shortcut snapshot row, studioNav DAW list, raw-control count); all three were fixed before this run.
- `npm run typecheck` ok; `npm run build` ok (final build after the last code change); `npm run docs:map` regenerated (2035 files).

## In-app check (harness, desktop mode)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5c-strip-slots.mjs` on the final build: every pass flag is true at 1280x800 and 1366x768 (dialogFromEmptyRow, insertAddedWithEditor, sendAdded, chipShown, sendBarShown, sameWidth, sameFaderRow, sendBarOpensLevel).
Shots: planning/app/shots/mx5c-strip-before-{1280x800,1366x768}.png, mx5c-strip-after-*.png, mx5c-dialog-insert-*.png, mx5c-dialog-send-*.png. Side-by-side: planning/reports/fidelity/MX5c-mixer-strip.png (MixerV2 vs app).

## Fidelity table (MixerV2.png vs mx5c-strip-after / dialog shots)
| element | board | app | status |
|---|---|---|---|
| Insert chips | strip-tinted chips, "EQ", "Comp", "–" for empty | same chips ("Comp", "–"), same height/tint; now clickable with hover tint + focus ring | matches |
| Empty insert rows | "–" | "–" (first one is the add button) | matches |
| Send bars | thin bar per send under a SENDS caption | one bar per send (accent fill by level), "Sends" row label in docked view | matches |
| Strip width / fader position | fixed | 60 px, fader row 143 px from the strip top, identical before and after adding an insert + send (both sizes) | matches |
| Insert editor surface | not on the board (board has no editor) | modal "Effects on <track>" dialog | deviation, Flexible, recorded in DESIGN-DECISIONS 2026-11-13 MX5c |
| Send level control | not on the board | slider + dB readout, Post/Pre, Remove in the dialog | deviation, Flexible (same entry) |
| GR / WIDTH / PHASE rows | on the board | not built | MISSING by scope: MX5a / MX5b (task Manager decisions) |
| Send row button sizes | — | first shot: Post (small toggle) misaligned with Remove; fixed (same Button size, centred row) and re-shot | fixed |

Themes: shots taken in the default theme only. The all-themes screenshot review is listed for the MX5c1 UIREVIEW. Only shared tokens are used (`--strip-color`, `--accent`, `--focus`, `--border`, `--panel`, `--muted`, `--space-*`).

## Deviations / decisions (Codex decision)
- `src/shared/commands.ts`, `src/shared/commandOrganisation.ts`, docs/help, the command-map doc, test fixtures and `test/ts-hooks.mjs` are outside the Owns line. Checkpoints 4 and 6 name the registry and docs/help explicitly; the fixtures and test hooks are the mechanical consequence (one new command row; CSS import under node).
- Send rows were moved (not copied) from the ⋯ routing popover into the dialog. Output, polarity and the routing popover itself are unchanged. This is the safest way to keep a single editor per control.
- Locked strips: the model already refuses send changes on a locked strip, and the dialog shows the refusal. Inserts on a locked strip stay editable, as before (the model's lock list has no `setInserts`; unchanged).
- Dead CSS: `.mx-chips[data-plugins]` rules in styles.css (not owned) no longer match anything. Harmless; left for a styles cleanup.

## Follow-ups
- planning/queue/MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md (queued, Opus).
- Tasks parked on MX5c (UI-builtin-fx-editors-cp3, UI-builtin-fx-editors-dynamics-time-cp4, queue/3499uhb, 3499uib) can be re-queued by the manager: InsertStrip is now mounted.
