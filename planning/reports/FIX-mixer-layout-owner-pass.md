# FIX-mixer-layout-owner-pass

Agent: Claude
Result: done (broken-things pass; Mixer V3 redesign follows separately)

## What changed
Touched: `MasteringPanel.tsx` (assistant block removed), `Strip.tsx` (Pan caption), `InsertStrip.tsx` ("+" empty slot), `mixer.css`, `styles.css` (Mix page strips, strip number font), `planning/design/DESIGN-DECISIONS.md`, harness `planning/app/checks/mixer-owner-pass.mjs`.

| # | Owner item | Result |
|---|---|---|
| 1 | Dead space / isolated Master | Strips no longer stretch the row; Master + LUFS follow the last strip (metrics: strips right 673, Master left 681) |
| 2 | Tools clipped / two-way scroll / floating headings / empty boxes | Tools body is a grid of whole panels; headings left-aligned; vertical scroll only; docked cap 32vh/300px; <820px-high windows keep a 340px strip board and the page scrolls |
| 3 | Unfinished Master assistant | Removed from the UI (no test referenced it) |
| 4 | WIDTH truncated | Label column 28 -> 38px; harness: labels not clipped. Values stay "—" until the engine reports width/phase (unchanged, documented in the InfoTip) |
| 5 | Empty insert rows | "+" instead of "–" |
| 6 | Lone ring | "Pan" caption beside the knob |
| 7 | dB font | UI font + tabular figures for strip values, mixer readouts and edit fields |
| 8 | "FX returns" wrapping | one line (tab strip height 50 -> 32 px) |
| 9 | Group/return strips | colour bars visible in shots (Group 1 blue, Return 1/2 orange/yellow); each strip shows "Master" output label in the undocked view |

## Tests (actual output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: tests 113, pass 113, fail 0.
- Full `npm test`: tests 7259, pass 7247, fail 0, skipped 12. `npm run build` ok.

## In-app checks (hw.ps1 check planning/app/checks/mixer-owner-pass.mjs, 1920x1080 and 1366x768)
Metrics: Master directly after strips, WIDTH/PHASE labels not clipped, tabs 32 px, assistant absent.
Shots (planning/app/shots/): `mixer-owner-docked-{mirage,light,hc}-{1920x1080,1366x768}.png`, `mixer-owner-undocked-mirage-{1920x1080,1366x768}.png`. I read the Mirage 1920/1366 docked, Mirage 1920 undocked, Light 1366 and HC 1920 shots; I did not read every crop or put MixerV2.png side by side (left to the UIREVIEW).

## Known remaining differences (not fixed here)
- Tools still show the Recorder block as a narrow left column, then Monitoring; Mastering sits further down (scroll). Mixer V3 will reorganise.
- At 1366x768 the docked Tools need a scroll of the Mix page.
- Only 4 audio tracks + group + 2 returns were shot (not 6 tracks).
- Light/HC at 1366 docked not individually inspected beyond Light 1366.
- Per-track WIDTH/PHASE values remain "—" (engine has no data).

## Follow-up
Queued `planning/queue-b/1600t9b-UIREVIEW-mixer-owner-pass.md`.
