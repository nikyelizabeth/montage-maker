# FIX-DAW-E6b-review — Plugins dialog hosting wording + "Hosting" alignment

Agent: claude-opus
Date: 2026-11-12
Result: done

## Journey status
Music Studio > Tools > Plugins > choose how plugins run / isolate a crashing plugin: still works end to end (harness 17/17, review check 10/10 at 150 %). No regression.

## What / why
UI text and layout only. Hosting behaviour, storage and `src/shared/plugins/hostGroups.ts` are unchanged (manager decision: the switch stays the user's explicit choice, stored in `alone`).
Touched module: renderer Plugins dialog (`src/renderer/src/components/music/PluginBrowser.tsx`, the DAW-E6b block in `styles.css`); help page; its test and in-app checks.

1. **Medium (cp1): switch vs note no longer contradict each other.**
   - Switch caption "Run alone" -> **"Always run alone"** (the user's choice).
   - Selected-plugin note "Runs alone after 1 crash" -> **"Isolated automatically after 1 crash"**; `historyText` now reads "1 crash" / "2 crashes" / "a hang" / "quarantine" (joined with commas). Forget and its tooltip unchanged.
   - List note `ALONE_TEXT.history` "Runs alone after a crash" -> **"Isolated after a crash"**. "Runs alone (your choice)" and "(was quarantined)" unchanged.
   - The "i" tip now says "set to Always run alone".
   - Help `docs/help/music/plugins.md`: image alt text and the "Always alone" list use the new wording. They also explain that automatic isolation leaves the switch off.
2. **Low (cp2): the "Hosting" dt is centred on its row.** The dt gets the class `mu-plugins-hosting-dt` (`display:flex; align-items:center`, no new sizes), so its text centre matches the switch label's text centre.
3. **Optional (cp3): skipped.** The harness shows that after a shared-host crash the blamed slot's event reports `shared:false` (it now runs alone). The slot dialog therefore can't tell a shared-host crash from an Each-alone crash without changing main/native code, and the task says to skip it in that case. The bell notice still carries the context.

## Tests (verbatim)
- `npm run typecheck`: `tsc --noEmit` — no errors.
- `node --import ./test/ts-hooks.mjs --test test/pluginHostingPanel.test.tsx`: `tests 1 / pass 1 / fail 0`. The test now asserts "Isolated after a crash", `^Isolated automatically after 2 crashes$`, the "Always run alone" caption, and that "Runs alone after" no longer appears.
- `npm run build`: ok.
- Full `npm test` (CSS changed): `tests 4113 / pass 4110 / fail 0 / cancelled 0 / skipped 3`.

## In-app checks
`npm run harness:hosting` -> `daw-e6b-hosting: 17/17 passed`, new lines:
```
PASS list: stub marked "Isolated after a crash" "· Isolated after a crash"
PASS selected stub: "Isolated automatically after 1 crash", Forget and an "Always run alone" switch (off) shown {"history":"Isolated automatically after 1 crash","forget":true,"alone":"Always run alone","on":"false"}
PASS "Hosting" text centred on the "Always run alone" label (<= 1 px) {"dt":550.7,"label":550.7,"dpr":1}
```
`node planning/app/checks/uireview-daw-e6b.mjs --size=1366x768 --dpr=1.5` -> `uireview-daw-e6b 1366x768-150: 10/10 passed`, including:
```
PASS "Hosting" text centred on the "Always run alone" label (<= 1 px) {"dt":547.4,"label":547.4,"text":"Always run alone","dpr":1.5}
PASS axe: no serious/critical violations in the Plugins dialog []
```
Shots (re-shot): `planning/app/shots/daw-e6b-hosting-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `daw-e6b-shared-ready-1366x768.png`, `daw-e6b-crash-isolated-1366x768.png`, `uireview-daw-e6b-{alone,focus-mode,focus-switch}-1366x768-150.png`. Help images refreshed via `npm run help:shot`: `docs/help/music/images/plugins-hosting.png`, `plugins-hosting-crash.png`.

## Before / after (images Read)
Previous = the old `docs/help/music/images/plugins-hosting.png` (copy of the previous daw-e6b-hosting-mirage shot, Read before the refresh). For the previous 150 % alone shot, I used the numbers in UIREVIEW-DAW-E6b.md (dt text ~4 px high).

| Element | Before | After | Status |
|---|---|---|---|
| List note | "· Runs alone after a crash" | "· Isolated after a crash" | fixed |
| Switch caption | "Run alone" (off) | "Always run alone" (off) | fixed |
| History note | "Runs alone after 1 crash" | "Isolated automatically after 1 crash" | fixed |
| "Hosting" dt | text ~4 px above the switch row | same line as the switch label (0.0 px at 100 % and 150 %) | fixed |
| Themes (mirage, light, hc Read; all 7 shot) | readable | readable, no clipping, the row fits on one line | ok |
| 150 % shot, switch on | — | "Hosting [on] Always run alone", list "Runs alone (your choice)", aligned | ok |

## Not done / follow-ups
- Optional item 3 (slot dialog "Will run alone"): skipped, reason above. No follow-up is queued (review-loop cap; it stays a low item).
- `planning/reports/UI-FEATURE-INVENTORY.md` row 149 still describes the old wording ("Run alone switch", "Runs alone …"). That file is outside this task's Owns; the next task that touches the inventory should update it.
- Review items 3 and 5 (11px caption from the shared component; the pre-existing empty list band) are out of scope per the manager decisions.
