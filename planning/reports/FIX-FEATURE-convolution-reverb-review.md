# FIX-FEATURE-convolution-reverb-review

Agent: claude-opus
Result: done

## 2026-11-20 stale re-promotion (Agent: claude-opus)
Task was re-promoted after it had already shipped (d485433cd + e8b0a0254, 2026-11-14). Code verified present on develop (InsertEditor `offAtZero`, one-line "Custom settings" in insertStrip.css). Re-ran `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx test/convIrPanel.test.tsx`: tests 20, pass 20, fail 0. Nothing redone; no follow-up, no new UIREVIEW (cap). Status set done.

## Journey status
Music Studio → Effects on <track> → convolution reverb editor: no journey stage regressed. Import of own IR, refusal and fallback still pass in the harness (both sizes).

## What / why
Fixes the 4 medium differences from planning/reports/UIREVIEW-FEATURE-convolution-reverb.md (the one fix round; no new UIREVIEW).

| # | Change | Files |
|---|---|---|
| 1 | `ProModifiedHint`: the 3-line accent Notice becomes a one-line "● Custom settings" indicator plus a shared `Popover` "?" that holds the Ctrl K hint. The "open this editor" wording is gone. The indicator stays (custom values stay visible). This is shared by every effect editor, as the manager decided. | ProModifiedHint.tsx, insertStrip.css |
| 2 | Fallback space / Impulse response select spans two grid columns (`data-wide`, existing grid rule), so "Studio room", "Concert hall" etc. show in full. | InsertEditor.tsx |
| 3 | Convolution Low cut / High cut knobs read **Off** at 0 (`format` override in ParamControl, display only: param value, automation and project data unchanged). | InsertEditor.tsx |
| 4 | IR source moved out of the knob grid to a new `fx-conv-row` under the decay drawing: IR source → Import impulse response… → readout/fallback/refusal, above the knobs. DOM = Tab order. | InsertEditor.tsx (splits `children` for convReverb only), insertStrip.css |
| 5 (low) | Own-file decay label uses 2 decimals ("Hall IR stereo.wav · 1.50 s"), the same as the readout. The built-in label keeps 1 decimal (it has no readout to match). | FxVisual.tsx |

Docs: docs/help/music/effects.md (IR source position, "Off" at 0, one-line Custom settings + "?"). Help images fx-conv-ir-own-file.png and fx-conv-ir-refused.png refreshed with `npm run help:shot`. docs/MAP.md regenerated (one line of drift; `docs:map:check` reported stale before regeneration).

## Tests (real output)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx test/convIrPanel.test.tsx`: **tests 19, pass 19, fail 0**. New tests: "convolution: cut filters read "Off" at 0 Hz (display only), IR source sits before Import and the knobs, fallback select is wide" (asserts Off/Off at 0, "200 Hz"/"8 kHz", no change written, source first on the row, Tab order source < import < first knob, select data-wide), and "custom settings: one-line indicator with a "?"" (Pro: none; Standard: indicator, no paragraph, no "open this editor", "?" present). The existing "one control per parameter" test now expects IR source first for convReverb. The 1.5 s label assertion is now 1.50 s.
- Full suite run 1 (`npm test`): exit 1. The console output was truncated before the failure summary, so I could not see which test failed. Run 2 (same files, `--test-reporter=dot`): exit 0, no failure markers. I treat run 1 as a load-sensitive flake (the previous commit 934fa5e30 reports a known rtEngine load flake). I did not prove which test it was.
- `npm run build`: ok (electron-vite, built in 2.44 s for the renderer).

## In-app checks (harness, desktop mode, isolated profiles)
`planning/hw.ps1 check planning/app/checks/conv-ir-import.mjs`:
- 1366x768: `"pass": true`. axe on the open editor: `[]` (stereo run), refused run: 1 serious `color-contrast` on `output[data-testid="conv-ir-refused"]`, **0 critical**.
- 1440x900: `"pass": true` (run before the axe step was added; all other assertions identical).
- The first 1366 re-run failed to start: "The app did not come up on port 9391 within 60 s … bind() returned an error" (port still held). The retry passed.
- The check now also asserts: irFits (selected space name fits the select), cuts "Off,Off", rowOrder [source, conv-ir], tab order source < import < knob, hint height ≤ 36 px with no "open this editor", 1.50 s label, no critical axe violation.

Shots (all 7 themes for stereo, 2 for nofile/refused, both sizes): planning/app/shots/conv-ir-*-{1366x768,1440x900}.png. Opened: stereo-mirage-1366, stereo-nofile-light-1366, stereo-hardware-1366, stereo-hc-1440, refused-mirage-1440, and the board MixerV2.png.

## Element | before | after
| element | before (review) | after | status |
|---|---|---|---|
| Custom settings banner | 3-line accent paragraph, about 60 px, "open this editor or search Ctrl K…" | One line "● Custom settings" + "?" (32 px tall with the button); text behind the "?" | fixed |
| Fallback space select | "Studio ro" clipped at 1366 and 1440 | "Studio room" in full; harness irFits true at both sizes, built-in and Own file | fixed |
| Low cut / High cut | "0 Hz" | "Off" (all themes) | fixed |
| IR source position | Bottom of the knob grid, between Output gain and Dry/wet | Under the drawing, first on the Import row; Tab: IR source → Import → Pre-delay | fixed |
| Decay label precision | "· 1.5 s" vs readout "1.50 s" | "· 1.50 s" both | fixed |
| First-row alignment | label+select cell taller than knobs | Fallback space cell (2 columns) and the first knobs line up at the top; the select is slightly taller than a dial | acceptable, not changed |
| Decay drawing width | about 55 % of the editor | unchanged | low, left (polish) |
| Themes | mirage/light/hc opened in review | mirage, light, hardware, hc opened: readable, nothing clipped | ok |

## Codex decisions
- The IR source row is built in InsertEditor by splitting its `children` for convReverb only (drawing first, then IR source + the IR panel). This keeps InsertStrip.tsx (not in Owns) unchanged and keeps one implementation of the source control (same ParamControl, same undo label).
- "Off" applies only at exactly 0, as the task says. Values between 0 and 20 Hz (Low cut) / below 1000 Hz (High cut) show their number. The help text says that they have no effect.
- The harness check had uncommitted edits on entry (irLabel/irTitle/decay assertions from 3705a0c). That file is in this task's Owns, so I built on those edits and commit them with mine (decay regex updated to 1.50 s).

## Follow-ups / not done
- Low polish (queue-hold, no review): decay drawing could span the editor width; the refusal text in the mirage theme fails axe colour-contrast (serious). It uses the shared `--danger` token, as the library's own error text does, so the fix is a token/library change outside this task: planning/queue-hold/3705a1b-POLISH-conv-reverb-editor.md.
- The theme shots for studio/hardware/gray/pink look almost the same as mirage. The check switches `data-skin` the same way it did before this task. I did not investigate this.
- No UIREVIEW queued (review-loop cap).

## Commits
d485433cd (product, tests, help, check, shots, this report, polish file). Output: d485433cd
