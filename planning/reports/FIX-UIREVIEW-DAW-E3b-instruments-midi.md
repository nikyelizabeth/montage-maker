# FIX-UIREVIEW-DAW-E3b-instruments-midi: honest instrument picker texts + two groups (3530c1a)

Agent: claude-opus
Result: done

## Journey status
Music Studio "instrument track -> choose a hosted plugin instrument -> hear it" is still NOT complete in the app: the plugin host does not start in-app (`launch-failed`, pre-existing, queue/3530ca-DAW-E3d-sandboxed-slot-staging.md). No passing journey stage regressed (built-in synth path unchanged; effect dialog on audio tracks/master keeps the E3a2 layout). The dialog now tells the truth about that state.

## What / why (touched modules: renderer music component, shared plugins texts, shared commands text, help)
- **M1** `src/shared/plugins/slotPlan.ts` new pure `instrumentPickerLabel(name, bypass, rt)`: the Instrument select value follows the RUNTIME slot state: `Current: <name>` only when the slot is ready/restarted and not (forced) bypassed; otherwise `<name> (not running)`, `(starting)` or `(bypassed)`; no instrument = `Built-in synth (choose a plugin)`. "Playing" is gone. `PluginSlotsDialog.tsx` uses it (was `current.status === 'ok'`, the scan status).
- **M2** `slotPlan.ts` `slotReasonText(reason)` maps every `PLUGIN_SLOT_REASONS` code to a short sentence (launch-failed -> "The plugin host could not start."); `slotStateText` refused text is now `<name> could not start. <sentence> <The track is silent.|Audio passes through.>`. Unknown code (incl. `__proto__`) -> "The plugin host reported a problem."
- **M3** On an instrument track the dialog has two shared `Section` groups: **Instrument** (instrument slot + "Instrument" select) and **Effects** (effect slots + "Add effect" select, "No effects on this track yet." when empty). "Insert plugin..." select renamed **Add effect** everywhere (no ellipsis on a select). Audio tracks / master: same list as before, only the select label changed.
- **L1** Instrument Level slider wrapped in `data-testid="plugin-slot-level"`; when the slot is not processing it is dimmed with the token `--state-disabled-opacity` (still operable, value kept) and has a tooltip "The instrument is not running; the level applies when it runs.".
- **L2** help `docs/help/music/plugins.md`: Level vs Dry/wet paragraph, picker value texts, plain-words refusal, "Add effect"/groups wording.
- **L3** "Instrument" tag is the shared `Badge` (tone accent).
- **L4** `music.insertPlugin` description: "Open the plugins of the selected music track to add a scanned effect, choose a plugin instrument (instrument tracks), bypass a plugin or change its dry/wet or level" (label unchanged, inventory fixture unaffected).

## Commits
- see CODEX-LOG line / task Output (one commit: code + tests + help + harness + report + review queue file).

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/pluginSlotTexts.test.ts test/pluginSlotRelay.test.ts`: `tests 8, pass 8, fail 0` (new: "instrument picker label follows the runtime state, never "Playing"" over every PLUGIN_SLOT_STATE x forcedBypass x bypass; "refusal texts never show the raw reason code" over every reason x refused/crashed/unavailable).
- Full `npm test`: `tests 3972, pass 3969, fail 0, cancelled 0` (3 skipped).
- `npm run build`: ok. `npm run docs:map` regenerated (was stale: new test file + slotPlan exports).

## In-app check (`npm run harness:instrument`, 1366x768, isolated temp MM_DATA): 12/18
New checks, all PASS (dialog state at that point: slot `refused`):
- PASS picker value never says "Playing"; "Current:" only while the slot is ready (value `MirageStubInstrument (not running)`, state refused)
- PASS no raw reason code in the dialog text ("MirageStubInstrument could not start. The plugin host could not start. The track is silent.")
- PASS two labelled groups (Instrument, Effects) and "Add effect"
- PASS Level slider dimmed exactly when the instrument is not processing (level `no`, state refused)
Pre-existing FAILs, unchanged cause (host does not start in-app, 3530ca): instrument slot ready while playing; slot shows latency; stub plays the clip; crash notice + Re-enable; crash toast; "harness completed" (Re-enable button absent -> null.click).
Shots: planning/app/shots/daw-e3b-fix-dialog-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png.

## Difference table vs the review (images Read myself: mirage, light, hc, pink)
| # | Element | Review | Now (app shot) | Status |
|---|---|---|---|---|
| M1 | Instrument select value | "Playing: X (choose to replace)" while refused | "MirageStubInstrument (not running)" under the refusal note | fixed |
| M2 | Refusal note | "could not start (launch-failed)" | "could not start. The plugin host could not start. The track is silent." | fixed (raw code in a tooltip: MISSING - the reason is not sent to the renderer and src/main was Must-not-touch; user text has no code) |
| M3 | Look-alike selects | Two identical selects, "Insert plugin..." | "Instrument" group (slot + Instrument select) and "Effects" group ("No effects on this track yet.", "Add effect"), separated by the Section rule | fixed |
| M4 | All-themes evidence | Mirage only | 7 theme shots; mirage, light, hc, pink read: text readable, badge/border visible, focus ring visible, dialog inside 1366x768 | fixed for the refused state; crash + Re-enable state of an instrument slot: untested (3530ca not done) |
| L1 | Level on a non-running slot | full brightness | dimmed (token opacity), value 100 % kept, operable | fixed |
| L2 | Level vs Dry/wet | help silent | help paragraph added | fixed |
| L3 | "Instrument" tag | 11 px grey text | shared Badge, accent outline | fixed |
| L4 | Ctrl K description | effects only | mentions choosing a plugin instrument and level | fixed |
| new | Initial focus | Close | Dialog's first focusable is now the "Instrument" group toggle (pink ring) | note for the reviewer (shared Dialog focus rule, focus visible; not changed) |
| new | Light theme | - | dimmed Level label is light grey on white (intentional not-processing style, readable) | note |

## Deviations
- New test file `test/pluginSlotTexts.test.ts` (Tests line of the task; test/ not listed in Owns). `docs/MAP.md` regenerated (rule: MAP after source changes).
- `slotPlan.ts` gained two small pure helpers (text functions) beyond pure text edits; no engine/protocol change.
- Untracked `test/j2kProbe.scratch.test.ts` was present on entry (not mine, not committed).

## Follow-ups
- planning/queue/3530c1b-UIREVIEW-FIX-DAW-E3b-instruments-midi.md (review; loop cap: no further fix round).
- Crash/Re-enable shot of an instrument slot after 3530ca lands (the harness already shoots it).
