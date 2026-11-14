# FIX-DAW-G2-review — Outputs section + linked mixer channel (fix round for UIREVIEW-DAW-G2)

Agent: claude-opus
Result: done
Follow-up: planning/queue/35791b-UIREVIEW-DAW-G2-fix.md (independent review; review-loop cap reached after it)

## Journey status
Music Studio multi-output instrument journey: works end to end in the in-app check (21/21), now including finding the new channel ("Show in mixer"). No journey regressed (full npm test 0 fail).

## What changed and why
Touched modules: renderer music components (PluginSlotsDialog, InstrumentOutputs, Mixer), renderer store (mixerSelection), shared UI library (Checkbox in ui/Toggle.tsx + ui.css). No main/native/project-format change.

1. **#1 Show in mixer (medium)** — `InstrumentOutputs.tsx`: each ticked output's hint row gets a shared `Button kind="ghost"` "Show in mixer" (the library has no link variant; ghost is its text-only button). It calls new `revealStrip(id)` in `store/mixerSelection.ts`: selects exactly that strip (same selection look as clicking its name; never toggles it off) and `scrollIntoView({block:'nearest', inline:'nearest'})` on the strip (`Mixer.tsx` strips now carry `data-track-id`). Opens nothing; if the strip is not on screen (mixer closed, strip hidden/filtered) the dialog shows a one-line status instead. Keyboard reachable (native button, tabIndex 0). No new command registered (no existing mixer command for it; it is a contextual action inside the dialog, not a global command).
2. **#2 Instrument name readable (medium)** — `PluginSlotsDialog.tsx`: the "10.0 ms · 480 samples" latency moved out of the slot header onto the stats line (leads CPU / peak / MB / underruns; the line also shows when only latency is known). The header now holds power, name, badge, Editor, ···, Remove; the name ellipsizes only when the name itself is too long (title already carries the full name). No new CSS colours/sizes.
3. **#5 Silent notice honest (low)** — new pure helper `components/music/outputsNotice.ts` (`silentOutputsNotice`, `nextOutputsWait`): the notice shows only when the slot is ready/restarted and the host's report belongs to the current request. Changing the highest ticked output (the only change that makes main restart the instrument) enters a wait that ends on ready after a pending/starting state, or on a new bus count. No timer (manager decision).
4. **#4 Output 1 tick readable in Light (low)** — shared `Checkbox` gets `locked` (aria-disabled, click/Space ignored, native box not disabled so the accent tick is drawn normally; label muted via `--muted`). Chromium paints a natively disabled checked box pale grey regardless of `accent-color`, and the token set has no disabled-checked colour, so "locked" was the token-only way to keep the tick visible. CSS uses existing tokens only.
5. **#3 Bus names (low)** — **skipped**: the host protocol and scan records report bus counts only (`outputBuses`, `outputs`, scan `outputs: number[]` channel counts); no names exist without a native/protocol change (out of scope by manager decision). Labels stay "Output N".
6. Evidence — harness extended (see below); help page updated with step 5 and a second real image.

Codex decision: "Show in mixer" uses the ghost Button (no link variant exists; adding one would be a new shared pattern for one use).

## Tests (real output)
- `npm run typecheck`: ok (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/outputsNotice.test.ts test/pdcDisplay.test.tsx test/instrumentOutputs.test.ts`: tests 16, pass 16, fail 0. New `outputsNotice.test.ts` 2/2 (hidden for pending/starting/sent/restarting, shown for a real ready stale state; wait ends after restart). `pdcDisplay` asserts latency is on the stats line and not in the header.
- `npm test` (full): tests 4255, pass 4252, fail 0, cancelled 0, skipped 3.
- `npm run build`: ok (electron-vite, built before the harness run; later edits were harness/docs only).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts". `npm run docs:map`: Generated docs/MAP.md (1870 inventoried files).

## In-app check — `npm run harness:outputs` → `daw-g2-outputs: 21/21 passed`
New checks (verbatim):
- PASS Output 1 stays ticked and fixed (locked, click ignored) {"checked":true,"aria":"true","native":false}
- PASS slot header shows the full instrument name next to the badge (not cut), latency not in the header {"text":"MirageStubMultiOut","cut":false,"latInHead":false,"buttons":["●","Editor","⋯","Remove"]}
- PASS "Show in mixer" link next to the Output 2 hint (a keyboard-reachable button) {"text":"Show in mixer","tag":"BUTTON","tab":0}
- PASS Show in mixer: "Lead Output 2" strip is selected and inside the mixer viewport {"ok":true,"strip":[1206,1266],"view":[1014,1266],"selected":"true","id":"traf212d07-3"}
- PASS Show in mixer opens no other panel or dialog
- PASS Output 2 checkbox takes keyboard focus with a visible focus ring {"focused":true,"visible":true,"outline":"solid 2px"}
- PASS 1440x900 shot taken at a 1440x900 viewport {"file":"daw-g2-outputs-mirage-1440x900.png","viewport":[1440,900]}
(First run was 20/21: the viewport assertion matched the strip by textContent inside a poll that hid its details; switched to the strip's aria-label and printed measurements. The shot of that first run already showed the strip selected and in view.)

Focus note: the focus shot uses programmatic `focus({focusVisible:true})` (the harness has no real key-press API); it proves the ring renders, not the Tab order.

Shots (planning/app/shots/):
- daw-g2-outputs-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (dialog)
- daw-g2-outputs-mixer-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (mixer after Show in mixer)
- daw-g2-outputs-focus-mirage-1366x768.png, daw-g2-outputs-mirage-1440x900.png
- help: docs/help/music/images/multi-output-instruments.png (refreshed), multi-output-instruments-mixer.png (new)

## Difference table (images Read: dialog mirage, light, hc; mixer mirage, light; focus; 1440x900)
| # | Element | Review | App now | Status |
|---|---|---|---|---|
| 1 | Linked channel discoverable | "Lead Output 2" off-screen, hint plain text | "Show in mixer" beside the hint; mixer scrolls to Audio 3/Audio 4/Lead/**Lead Output 2** (selected outline)/Master in every theme | fixed |
| 2 | Slot header name | "Mira…" truncated | "MirageStubMultiOut" in full beside the Instrument badge; Editor/···/Remove on the row; latency leads the stats line | fixed |
| 3 | Output bus names | numbers only | numbers only | MISSING — host reports no names; needs a protocol change (not allowed in this task) |
| 4 | Output 1 tick in Light | pale grey | accent box + white tick, label muted (Light and HC Read) | fixed |
| 5 | Transient silent notice | could flash stale | hidden unless ready and report is current (unit test) | fixed |
| 6 | Focus ring on Output checkbox | untested | 2px focus outline visible (focus shot) | verified |
| 7 | 1440x900 | no shot | dialog centred, all sections visible, no clipping | verified |

Not re-shot: an E3b-style single-output dialog (only the latency span moved; the E3b layout has no latency in these stubs, and pdcDisplay covers the moved span). Not done: 150 % scale shot (not requested by this task).

## Deviations / follow-ups
- #3 bus names left for a future protocol change (would need host to report bus names; native + protocol task).
- Commit excludes pre-existing dirty files not from this task (planning/reports/fidelity/music-arrange-*.png, test/j2kProbe.scratch.test.ts, runner planning files).
